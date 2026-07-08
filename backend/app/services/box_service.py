import sqlite3
from datetime import datetime, timezone

from app.core.errors import BoxNotFoundError
from app.core.labels import normalize_deteriorations
from app.repositories import box_repo, image_repo
from app.schemas.box import BoxCreate, BoxUpdate


def _to_box_read(conn: sqlite3.Connection, box: dict) -> dict:
    return {**box, "deteriorations": box_repo.list_deteriorations(conn, box["id"])}


def _mark_image_in_progress(conn: sqlite3.Connection, image_id: int, now: str) -> None:
    # BBox を編集したら未着手・完了済みの画像は作業中に戻す（done は再確認が必要になるため）。
    image = image_repo.get_image(conn, image_id)
    if image is not None and image["status"] in ("unannotated", "done"):
        image_repo.update_image_status(conn, image_id, "in_progress", now)


def create_box(conn: sqlite3.Connection, image_id: int, payload: BoxCreate) -> dict:
    now = datetime.now(timezone.utc).isoformat()

    box_id = box_repo.insert_box(conn, image_id, payload.x, payload.y, payload.w, payload.h, payload.block_type, now)
    box_repo.set_deteriorations(conn, box_id, normalize_deteriorations(payload.deteriorations))
    _mark_image_in_progress(conn, image_id, now)

    conn.commit()
    return _to_box_read(conn, box_repo.get_box(conn, box_id))


def update_box(conn: sqlite3.Connection, box_id: int, payload: BoxUpdate) -> dict:
    box = box_repo.get_box(conn, box_id)
    if box is None:
        raise BoxNotFoundError(box_id)

    fields = {key: value for key, value in payload.model_dump(exclude_unset=True).items() if value is not None}
    now = datetime.now(timezone.utc).isoformat()
    box_repo.update_box(conn, box_id, fields, now)
    _mark_image_in_progress(conn, box["image_id"], now)
    conn.commit()
    return _to_box_read(conn, box_repo.get_box(conn, box_id))


def delete_box(conn: sqlite3.Connection, box_id: int) -> None:
    box = box_repo.get_box(conn, box_id)
    if box is None:
        raise BoxNotFoundError(box_id)
    box_repo.delete_box(conn, box_id)
    _mark_image_in_progress(conn, box["image_id"], datetime.now(timezone.utc).isoformat())
    conn.commit()


def set_deteriorations(conn: sqlite3.Connection, box_id: int, labels: list[str]) -> dict:
    box = box_repo.get_box(conn, box_id)
    if box is None:
        raise BoxNotFoundError(box_id)

    box_repo.set_deteriorations(conn, box_id, normalize_deteriorations(labels))
    now = datetime.now(timezone.utc).isoformat()
    conn.execute("UPDATE boxes SET updated_at = ? WHERE id = ?", (now, box_id))
    _mark_image_in_progress(conn, box["image_id"], now)
    conn.commit()
    return _to_box_read(conn, box_repo.get_box(conn, box_id))


def list_boxes(conn: sqlite3.Connection, image_id: int) -> list[dict]:
    return [_to_box_read(conn, box) for box in box_repo.list_boxes_by_image(conn, image_id)]
