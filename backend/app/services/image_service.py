import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from app.core.errors import ImageNotFoundError
from app.repositories import image_repo, storage_path_repo


def get_image_file_path(conn: sqlite3.Connection, image_id: int) -> Path:
    image = image_repo.get_image(conn, image_id)
    if image is None:
        raise ImageNotFoundError(image_id)

    storage_path = storage_path_repo.get_storage_path(conn, image["storage_path_id"])
    if storage_path is None:
        raise ImageNotFoundError(image_id)

    file_path = Path(storage_path["path"]) / image["relative_path"]
    if not file_path.is_file():
        raise ImageNotFoundError(image_id)

    return file_path


def update_status(conn: sqlite3.Connection, image_id: int, status: str) -> dict:
    if image_repo.get_image(conn, image_id) is None:
        raise ImageNotFoundError(image_id)

    now = datetime.now(timezone.utc).isoformat()
    image_repo.update_image_status(conn, image_id, status, now)
    conn.commit()
    return image_repo.get_image(conn, image_id)
