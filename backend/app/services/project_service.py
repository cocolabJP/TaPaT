import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image

from app.core.errors import (
    ProjectImagesDirectoryNotFoundError,
    ProjectNotFoundError,
    StoragePathNotFoundError,
)
from app.core.labels import BLOCK_TYPES, DETERIORATIONS
from app.repositories import box_repo, image_repo, project_repo, storage_path_repo
from app.schemas.project import ProjectUpdate

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}


def _scan_images(images_dir: Path) -> list[dict]:
    images = []
    for path in sorted(images_dir.iterdir()):
        if not path.is_file() or path.suffix.lower() not in IMAGE_EXTENSIONS:
            continue
        with Image.open(path) as img:
            width, height = img.size
        images.append(
            {
                "filename": path.name,
                "relative_path": f"images/{path.name}",
                "width": width,
                "height": height,
            }
        )
    return images


def _register_storage_path(conn: sqlite3.Connection, project_id: int, path: str, now: str) -> int:
    images_dir = Path(path) / "images"
    if not images_dir.is_dir():
        raise ProjectImagesDirectoryNotFoundError(str(images_dir))

    storage_path_id = storage_path_repo.insert_storage_path(conn, project_id, path, now)
    images = _scan_images(images_dir)
    image_repo.bulk_insert_images(conn, project_id, storage_path_id, images, now)
    return storage_path_id


def create_project(
    conn: sqlite3.Connection, name: str, description: str | None, folder_paths: list[str]
) -> dict:
    now = datetime.now(timezone.utc).isoformat()
    project_id = project_repo.insert_project(conn, name, description, now)

    for folder_path in folder_paths:
        _register_storage_path(conn, project_id, folder_path, now)

    conn.commit()

    image_count = len(image_repo.list_images_by_project(conn, project_id))
    status_counts = image_repo.count_images_by_status(conn, project_id)
    return {
        "id": project_id,
        "name": name,
        "description": description,
        "image_count": image_count,
        "done_count": status_counts["done"],
        "unannotated_count": status_counts["unannotated"],
        "in_progress_count": status_counts["in_progress"],
        "created_at": now,
        "updated_at": now,
    }


def list_projects(conn: sqlite3.Connection) -> list[dict]:
    return project_repo.list_projects(conn)


def _box_stats(conn: sqlite3.Connection, project_id: int) -> dict:
    raw = box_repo.count_boxes_by_project(conn, project_id)
    return {
        "total": raw["total"],
        "by_block_type": {bt: raw["by_block_type"].get(bt, 0) for bt in BLOCK_TYPES},
        "by_deterioration": {d: raw["by_deterioration"].get(d, 0) for d in DETERIORATIONS},
    }


def get_project_detail(conn: sqlite3.Connection, project_id: int) -> dict:
    project = project_repo.get_project(conn, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)

    images = image_repo.list_images_by_project(conn, project_id)
    storage_paths = storage_path_repo.list_storage_paths(conn, project_id)
    box_stats = _box_stats(conn, project_id)
    return {**project, "storage_paths": storage_paths, "images": images, "box_stats": box_stats}


def update_project(conn: sqlite3.Connection, project_id: int, payload: ProjectUpdate) -> dict:
    if project_repo.get_project(conn, project_id) is None:
        raise ProjectNotFoundError(project_id)

    now = datetime.now(timezone.utc).isoformat()
    fields: dict = {}

    if payload.name is not None:
        fields["name"] = payload.name
    if payload.description is not None:
        fields["description"] = payload.description

    if fields:
        project_repo.update_project(conn, project_id, fields, now)
    conn.commit()

    updated_project = project_repo.get_project(conn, project_id)
    image_count = len(image_repo.list_images_by_project(conn, project_id))
    status_counts = image_repo.count_images_by_status(conn, project_id)
    return {
        **updated_project,
        "image_count": image_count,
        "done_count": status_counts["done"],
        "unannotated_count": status_counts["unannotated"],
        "in_progress_count": status_counts["in_progress"],
    }


def delete_project(conn: sqlite3.Connection, project_id: int) -> None:
    if project_repo.get_project(conn, project_id) is None:
        raise ProjectNotFoundError(project_id)
    project_repo.delete_project(conn, project_id)
    conn.commit()


def add_storage_path(conn: sqlite3.Connection, project_id: int, path: str) -> dict:
    if project_repo.get_project(conn, project_id) is None:
        raise ProjectNotFoundError(project_id)

    now = datetime.now(timezone.utc).isoformat()
    storage_path_id = _register_storage_path(conn, project_id, path, now)
    conn.commit()

    return storage_path_repo.get_storage_path(conn, storage_path_id)


def _diff_storage_path(conn: sqlite3.Connection, storage_path_id: int) -> tuple[dict, list[dict], list[dict]]:
    storage_path = storage_path_repo.get_storage_path(conn, storage_path_id)
    if storage_path is None:
        raise StoragePathNotFoundError(storage_path_id)

    images_dir = Path(storage_path["path"]) / "images"
    if not images_dir.is_dir():
        raise ProjectImagesDirectoryNotFoundError(str(images_dir))

    scanned_by_relpath = {img["relative_path"]: img for img in _scan_images(images_dir)}
    existing_by_relpath = {
        img["relative_path"]: img for img in image_repo.list_images_by_storage_path(conn, storage_path_id)
    }

    added = [
        scanned_by_relpath[rel_path] for rel_path in scanned_by_relpath if rel_path not in existing_by_relpath
    ]
    removed = [
        existing_by_relpath[rel_path] for rel_path in existing_by_relpath if rel_path not in scanned_by_relpath
    ]
    return storage_path, added, removed


def preview_rescan(conn: sqlite3.Connection, storage_path_id: int) -> dict:
    _storage_path, added, removed = _diff_storage_path(conn, storage_path_id)
    return {
        "added": [img["relative_path"] for img in added],
        "removed": [img["relative_path"] for img in removed],
    }


def apply_rescan(conn: sqlite3.Connection, storage_path_id: int) -> dict:
    storage_path, added, removed = _diff_storage_path(conn, storage_path_id)

    removed_ids = [img["id"] for img in removed]
    if removed_ids:
        box_repo.delete_boxes_by_images(conn, removed_ids)
        image_repo.delete_images(conn, removed_ids)

    if added:
        now = datetime.now(timezone.utc).isoformat()
        image_repo.bulk_insert_images(conn, storage_path["project_id"], storage_path_id, added, now)

    conn.commit()

    return {
        "added": [img["relative_path"] for img in added],
        "removed": [img["relative_path"] for img in removed],
    }


def bulk_delete_images(conn: sqlite3.Connection, project_id: int, image_ids: list[int]) -> list[int]:
    if project_repo.get_project(conn, project_id) is None:
        raise ProjectNotFoundError(project_id)

    deleted_ids = image_repo.filter_image_ids_by_project(conn, project_id, image_ids)
    if deleted_ids:
        box_repo.delete_boxes_by_images(conn, deleted_ids)
        image_repo.delete_images(conn, deleted_ids)
    conn.commit()
    return deleted_ids


def delete_storage_path(conn: sqlite3.Connection, storage_path_id: int) -> None:
    storage_path = storage_path_repo.get_storage_path(conn, storage_path_id)
    if storage_path is None:
        raise StoragePathNotFoundError(storage_path_id)

    images = image_repo.list_images_by_storage_path(conn, storage_path_id)
    image_ids = [img["id"] for img in images]
    if image_ids:
        box_repo.delete_boxes_by_images(conn, image_ids)
        image_repo.delete_images(conn, image_ids)

    storage_path_repo.delete_storage_path(conn, storage_path_id)
    conn.commit()
