import sqlite3


def get_image(conn: sqlite3.Connection, image_id: int) -> dict | None:
    row = conn.execute(
        """
        SELECT id, project_id, storage_path_id, filename, relative_path, width, height, status,
               created_at, updated_at
        FROM images
        WHERE id = ?
        """,
        (image_id,),
    ).fetchone()
    return dict(row) if row else None


def update_image_status(conn: sqlite3.Connection, image_id: int, status: str, now: str) -> None:
    conn.execute(
        "UPDATE images SET status = ?, updated_at = ? WHERE id = ?",
        (status, now, image_id),
    )


def list_images_by_project(conn: sqlite3.Connection, project_id: int) -> list[dict]:
    rows = conn.execute(
        """
        SELECT id, storage_path_id, filename, relative_path, width, height, status, created_at, updated_at
        FROM images
        WHERE project_id = ?
        ORDER BY filename
        """,
        (project_id,),
    ).fetchall()
    return [dict(row) for row in rows]


def count_images_by_status(conn: sqlite3.Connection, project_id: int) -> dict:
    counts = {"unannotated": 0, "in_progress": 0, "done": 0}
    rows = conn.execute(
        "SELECT status, COUNT(*) AS count FROM images WHERE project_id = ? GROUP BY status",
        (project_id,),
    ).fetchall()
    for row in rows:
        counts[row["status"]] = row["count"]
    return counts


def filter_image_ids_by_project(conn: sqlite3.Connection, project_id: int, image_ids: list[int]) -> list[int]:
    if not image_ids:
        return []
    placeholders = ", ".join("?" for _ in image_ids)
    rows = conn.execute(
        f"SELECT id FROM images WHERE project_id = ? AND id IN ({placeholders})",
        (project_id, *image_ids),
    ).fetchall()
    return [row["id"] for row in rows]


def list_images_by_storage_path(conn: sqlite3.Connection, storage_path_id: int) -> list[dict]:
    rows = conn.execute(
        """
        SELECT id, filename, relative_path, width, height, status, created_at, updated_at
        FROM images
        WHERE storage_path_id = ?
        ORDER BY filename
        """,
        (storage_path_id,),
    ).fetchall()
    return [dict(row) for row in rows]


def delete_images(conn: sqlite3.Connection, image_ids: list[int]) -> None:
    if not image_ids:
        return
    placeholders = ", ".join("?" for _ in image_ids)
    conn.execute(f"DELETE FROM images WHERE id IN ({placeholders})", image_ids)


def bulk_insert_images(
    conn: sqlite3.Connection, project_id: int, storage_path_id: int, images: list[dict], now: str
) -> None:
    conn.executemany(
        """
        INSERT INTO images (
            project_id, storage_path_id, filename, relative_path, width, height, created_at, updated_at
        )
        VALUES (
            :project_id, :storage_path_id, :filename, :relative_path, :width, :height, :created_at, :updated_at
        )
        """,
        [
            {
                "project_id": project_id,
                "storage_path_id": storage_path_id,
                "filename": image["filename"],
                "relative_path": image["relative_path"],
                "width": image["width"],
                "height": image["height"],
                "created_at": now,
                "updated_at": now,
            }
            for image in images
        ],
    )
