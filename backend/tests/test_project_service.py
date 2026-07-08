from pathlib import Path

import pytest
from PIL import Image

from app.core.errors import (
    ProjectImagesDirectoryNotFoundError,
    ProjectNotFoundError,
    StoragePathNotFoundError,
)
from app.db import get_connection, init_db
from app.schemas.box import BoxCreate
from app.schemas.project import ProjectUpdate
from app.services import box_service, project_service


def _make_project_folder(tmp_path: Path, filenames: list[str], dir_name: str = "my-project") -> Path:
    project_dir = tmp_path / dir_name
    images_dir = project_dir / "images"
    images_dir.mkdir(parents=True)
    for filename in filenames:
        if filename.rsplit(".", 1)[-1].lower() in {"jpg", "jpeg", "png"}:
            Image.new("RGB", (10, 20)).save(images_dir / filename)
        else:
            (images_dir / filename).write_text("not an image")
    return project_dir


def test_create_project_registers_images(tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path, ["a.jpg", "b.png", "notes.txt"])
    conn = init_db(tmp_path / "db" / "annotations.db")

    result = project_service.create_project(conn, "My Project", None, [str(project_dir)])

    assert result["name"] == "My Project"
    assert result["image_count"] == 2

    rows = conn.execute("SELECT filename, relative_path, width, height FROM images ORDER BY filename").fetchall()
    conn.close()

    assert [dict(row) for row in rows] == [
        {"filename": "a.jpg", "relative_path": "images/a.jpg", "width": 10, "height": 20},
        {"filename": "b.png", "relative_path": "images/b.png", "width": 10, "height": 20},
    ]


def test_create_project_without_folder_paths(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")

    result = project_service.create_project(conn, "No Storage Yet", None, [])
    detail = project_service.get_project_detail(conn, result["id"])
    conn.close()

    assert result["image_count"] == 0
    assert detail["storage_paths"] == []


def test_create_project_registers_multiple_storage_paths(tmp_path: Path) -> None:
    dir_a = _make_project_folder(tmp_path, ["a.jpg"], dir_name="dir-a")
    dir_b = _make_project_folder(tmp_path, ["b.jpg"], dir_name="dir-b")
    conn = init_db(tmp_path / "db" / "annotations.db")

    result = project_service.create_project(conn, "Multi", None, [str(dir_a), str(dir_b)])
    detail = project_service.get_project_detail(conn, result["id"])
    conn.close()

    assert result["image_count"] == 2
    assert len(detail["storage_paths"]) == 2
    assert sorted(img["filename"] for img in detail["images"]) == ["a.jpg", "b.jpg"]


def test_create_project_without_images_dir_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")

    with pytest.raises(ProjectImagesDirectoryNotFoundError):
        project_service.create_project(conn, "No Images", None, [str(tmp_path / "missing-project")])

    conn.close()


def test_create_project_rolls_back_when_one_path_is_invalid(tmp_path: Path) -> None:
    dir_a = _make_project_folder(tmp_path, ["a.jpg"], dir_name="dir-a")
    db_path = tmp_path / "db" / "annotations.db"
    conn = init_db(db_path)

    with pytest.raises(ProjectImagesDirectoryNotFoundError):
        project_service.create_project(conn, "Partial", None, [str(dir_a), str(tmp_path / "missing")])

    # 実運用ではリクエストごとに新しい接続を開くため，コミット前にクローズしたことで
    # ロールバックされることを別接続で確認する。
    conn.close()
    verify_conn = get_connection(db_path)
    remaining_projects = verify_conn.execute("SELECT COUNT(*) FROM projects").fetchone()[0]
    verify_conn.close()

    assert remaining_projects == 0


def test_list_projects_returns_image_count(tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path, ["a.jpg"])
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_service.create_project(conn, "Project A", None, [str(project_dir)])

    projects = project_service.list_projects(conn)
    conn.close()

    assert len(projects) == 1
    assert projects[0]["name"] == "Project A"
    assert projects[0]["image_count"] == 1


def test_list_projects_returns_status_counts(tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path, ["a.jpg", "b.jpg", "c.jpg"])
    conn = init_db(tmp_path / "db" / "annotations.db")
    created = project_service.create_project(conn, "Project A", None, [str(project_dir)])
    images = project_service.get_project_detail(conn, created["id"])["images"]
    conn.execute("UPDATE images SET status = 'done' WHERE id = ?", (images[0]["id"],))
    conn.execute("UPDATE images SET status = 'in_progress' WHERE id = ?", (images[1]["id"],))
    conn.commit()

    projects = project_service.list_projects(conn)
    conn.close()

    assert projects[0]["done_count"] == 1
    assert projects[0]["in_progress_count"] == 1
    assert projects[0]["unannotated_count"] == 1


def test_list_projects_status_counts_zero_when_no_images(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_service.create_project(conn, "Empty", None, [])

    projects = project_service.list_projects(conn)
    conn.close()

    assert projects[0]["image_count"] == 0
    assert projects[0]["done_count"] == 0
    assert projects[0]["unannotated_count"] == 0
    assert projects[0]["in_progress_count"] == 0


def test_get_project_detail_includes_images(tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path, ["a.jpg", "b.png"])
    conn = init_db(tmp_path / "db" / "annotations.db")
    created = project_service.create_project(conn, "Project A", "説明文", [str(project_dir)])

    detail = project_service.get_project_detail(conn, created["id"])
    conn.close()

    assert detail["name"] == "Project A"
    assert detail["description"] == "説明文"
    assert [image["filename"] for image in detail["images"]] == ["a.jpg", "b.png"]
    assert all(image["status"] == "unannotated" for image in detail["images"])


def test_get_project_detail_includes_box_stats(tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path, ["a.jpg", "b.jpg"])
    conn = init_db(tmp_path / "db" / "annotations.db")
    created = project_service.create_project(conn, "Project A", None, [str(project_dir)])
    images = project_service.get_project_detail(conn, created["id"])["images"]
    a_image = next(img for img in images if img["filename"] == "a.jpg")
    b_image = next(img for img in images if img["filename"] == "b.jpg")

    box_service.create_box(
        conn, a_image["id"], BoxCreate(x=0, y=0, w=1, h=1, block_type="guiding", deteriorations=["normal"])
    )
    box_service.create_box(
        conn,
        b_image["id"],
        BoxCreate(x=0, y=0, w=1, h=1, block_type="warning", deteriorations=["cracked", "dirty"]),
    )

    detail = project_service.get_project_detail(conn, created["id"])
    conn.close()

    assert detail["box_stats"]["total"] == 2
    assert detail["box_stats"]["by_block_type"] == {"guiding": 1, "warning": 1}
    assert detail["box_stats"]["by_deterioration"] == {
        "cracked": 1,
        "dirty": 1,
        "faded": 0,
        "melting": 0,
        "normal": 1,
        "worn-out": 0,
    }


def test_get_project_detail_box_stats_zero_when_no_boxes(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    created = project_service.create_project(conn, "Empty", None, [])

    detail = project_service.get_project_detail(conn, created["id"])
    conn.close()

    assert detail["box_stats"] == {
        "total": 0,
        "by_block_type": {"guiding": 0, "warning": 0},
        "by_deterioration": {
            "cracked": 0,
            "dirty": 0,
            "faded": 0,
            "melting": 0,
            "normal": 0,
            "worn-out": 0,
        },
    }


def test_get_project_detail_missing_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")

    with pytest.raises(ProjectNotFoundError):
        project_service.get_project_detail(conn, 999)

    conn.close()


def test_update_project_renames_and_updates_description(tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path, ["a.jpg"])
    conn = init_db(tmp_path / "db" / "annotations.db")
    created = project_service.create_project(conn, "Old Name", None, [str(project_dir)])

    updated = project_service.update_project(
        conn, created["id"], ProjectUpdate(name="New Name", description="new desc")
    )
    conn.close()

    assert updated["name"] == "New Name"
    assert updated["description"] == "new desc"
    assert updated["image_count"] == 1


def test_update_project_missing_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")

    with pytest.raises(ProjectNotFoundError):
        project_service.update_project(conn, 999, ProjectUpdate(name="x"))

    conn.close()


def test_add_storage_path_registers_images(tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path, ["a.jpg"])
    conn = init_db(tmp_path / "db" / "annotations.db")
    created = project_service.create_project(conn, "Project A", None, [str(project_dir)])

    new_dir = _make_project_folder(tmp_path, ["b.jpg"], dir_name="dir-b")
    storage_path = project_service.add_storage_path(conn, created["id"], str(new_dir))
    detail = project_service.get_project_detail(conn, created["id"])
    conn.close()

    assert storage_path["path"] == str(new_dir)
    assert len(detail["storage_paths"]) == 2
    assert sorted(img["filename"] for img in detail["images"]) == ["a.jpg", "b.jpg"]


def test_add_storage_path_missing_project_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")

    with pytest.raises(ProjectNotFoundError):
        project_service.add_storage_path(conn, 999, str(tmp_path))

    conn.close()


def test_add_storage_path_without_images_dir_raises(tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path, ["a.jpg"])
    conn = init_db(tmp_path / "db" / "annotations.db")
    created = project_service.create_project(conn, "Project A", None, [str(project_dir)])

    with pytest.raises(ProjectImagesDirectoryNotFoundError):
        project_service.add_storage_path(conn, created["id"], str(tmp_path / "missing"))

    conn.close()


def test_preview_rescan_reports_diff_without_persisting(tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path, ["a.jpg", "b.jpg"])
    conn = init_db(tmp_path / "db" / "annotations.db")
    created = project_service.create_project(conn, "Project A", None, [str(project_dir)])
    storage_path_id = project_service.get_project_detail(conn, created["id"])["storage_paths"][0]["id"]

    (project_dir / "images" / "b.jpg").unlink()
    Image.new("RGB", (10, 20)).save(project_dir / "images" / "c.jpg")

    preview = project_service.preview_rescan(conn, storage_path_id)
    detail_after_preview = project_service.get_project_detail(conn, created["id"])
    conn.close()

    assert preview["added"] == ["images/c.jpg"]
    assert preview["removed"] == ["images/b.jpg"]
    # プレビューはDBに反映されない
    assert sorted(img["filename"] for img in detail_after_preview["images"]) == ["a.jpg", "b.jpg"]


def test_apply_rescan_persists_diff_and_cascades_boxes(tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path, ["a.jpg", "b.jpg"])
    conn = init_db(tmp_path / "db" / "annotations.db")
    created = project_service.create_project(conn, "Project A", None, [str(project_dir)])
    storage_path_id = project_service.get_project_detail(conn, created["id"])["storage_paths"][0]["id"]

    images = project_service.get_project_detail(conn, created["id"])["images"]
    b_image = next(img for img in images if img["filename"] == "b.jpg")
    box_service.create_box(
        conn, b_image["id"], BoxCreate(x=0, y=0, w=1, h=1, block_type="guiding", deteriorations=["normal"])
    )

    (project_dir / "images" / "b.jpg").unlink()
    Image.new("RGB", (10, 20)).save(project_dir / "images" / "c.jpg")

    result = project_service.apply_rescan(conn, storage_path_id)
    detail = project_service.get_project_detail(conn, created["id"])
    remaining_boxes = conn.execute("SELECT COUNT(*) FROM boxes").fetchone()[0]
    conn.close()

    assert result["added"] == ["images/c.jpg"]
    assert result["removed"] == ["images/b.jpg"]
    assert sorted(img["filename"] for img in detail["images"]) == ["a.jpg", "c.jpg"]
    assert remaining_boxes == 0


def test_rescan_missing_storage_path_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")

    with pytest.raises(StoragePathNotFoundError):
        project_service.preview_rescan(conn, 999)
    with pytest.raises(StoragePathNotFoundError):
        project_service.apply_rescan(conn, 999)

    conn.close()


def test_delete_storage_path_removes_its_images_and_boxes(tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path, ["a.jpg"])
    conn = init_db(tmp_path / "db" / "annotations.db")
    created = project_service.create_project(conn, "Project A", None, [str(project_dir)])
    storage_path_id = project_service.get_project_detail(conn, created["id"])["storage_paths"][0]["id"]

    images = project_service.get_project_detail(conn, created["id"])["images"]
    box_service.create_box(
        conn, images[0]["id"], BoxCreate(x=0, y=0, w=1, h=1, block_type="guiding", deteriorations=["normal"])
    )

    project_service.delete_storage_path(conn, storage_path_id)
    detail = project_service.get_project_detail(conn, created["id"])
    remaining_boxes = conn.execute("SELECT COUNT(*) FROM boxes").fetchone()[0]
    conn.close()

    assert detail["storage_paths"] == []
    assert detail["images"] == []
    assert remaining_boxes == 0


def test_delete_storage_path_missing_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")

    with pytest.raises(StoragePathNotFoundError):
        project_service.delete_storage_path(conn, 999)

    conn.close()


def test_delete_project_removes_everything(tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path, ["a.jpg"])
    conn = init_db(tmp_path / "db" / "annotations.db")
    created = project_service.create_project(conn, "Project A", None, [str(project_dir)])
    images = project_service.get_project_detail(conn, created["id"])["images"]
    box_service.create_box(
        conn, images[0]["id"], BoxCreate(x=0, y=0, w=1, h=1, block_type="guiding", deteriorations=["normal"])
    )

    project_service.delete_project(conn, created["id"])

    remaining_projects = conn.execute("SELECT COUNT(*) FROM projects").fetchone()[0]
    remaining_storage_paths = conn.execute("SELECT COUNT(*) FROM storage_paths").fetchone()[0]
    remaining_images = conn.execute("SELECT COUNT(*) FROM images").fetchone()[0]
    remaining_boxes = conn.execute("SELECT COUNT(*) FROM boxes").fetchone()[0]
    remaining_deteriorations = conn.execute("SELECT COUNT(*) FROM box_deteriorations").fetchone()[0]
    conn.close()

    assert remaining_projects == 0
    assert remaining_storage_paths == 0
    assert remaining_images == 0
    assert remaining_boxes == 0
    assert remaining_deteriorations == 0


def test_delete_project_missing_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")

    with pytest.raises(ProjectNotFoundError):
        project_service.delete_project(conn, 999)

    conn.close()


def test_bulk_delete_images_removes_selected_images_and_boxes(tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path, ["a.jpg", "b.jpg"])
    conn = init_db(tmp_path / "db" / "annotations.db")
    created = project_service.create_project(conn, "Project A", None, [str(project_dir)])
    images = project_service.get_project_detail(conn, created["id"])["images"]
    a_image = next(img for img in images if img["filename"] == "a.jpg")
    b_image = next(img for img in images if img["filename"] == "b.jpg")
    box_service.create_box(
        conn, a_image["id"], BoxCreate(x=0, y=0, w=1, h=1, block_type="guiding", deteriorations=["normal"])
    )

    deleted_ids = project_service.bulk_delete_images(conn, created["id"], [a_image["id"]])
    detail = project_service.get_project_detail(conn, created["id"])
    remaining_boxes = conn.execute("SELECT COUNT(*) FROM boxes").fetchone()[0]
    conn.close()

    assert deleted_ids == [a_image["id"]]
    assert [img["filename"] for img in detail["images"]] == ["b.jpg"]
    assert remaining_boxes == 0
    assert b_image["id"] not in deleted_ids


def test_bulk_delete_images_ignores_ids_from_other_projects(tmp_path: Path) -> None:
    dir_a = _make_project_folder(tmp_path, ["a.jpg"], dir_name="dir-a")
    dir_b = _make_project_folder(tmp_path, ["b.jpg"], dir_name="dir-b")
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_a = project_service.create_project(conn, "Project A", None, [str(dir_a)])
    project_b = project_service.create_project(conn, "Project B", None, [str(dir_b)])
    image_b = project_service.get_project_detail(conn, project_b["id"])["images"][0]

    deleted_ids = project_service.bulk_delete_images(conn, project_a["id"], [image_b["id"]])
    detail_b = project_service.get_project_detail(conn, project_b["id"])
    conn.close()

    assert deleted_ids == []
    assert len(detail_b["images"]) == 1


def test_bulk_delete_images_missing_project_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")

    with pytest.raises(ProjectNotFoundError):
        project_service.bulk_delete_images(conn, 999, [1])

    conn.close()
