import sqlite3


def insert_job(conn: sqlite3.Connection, project_id: int, kind: str, total_images: int, now: str) -> int:
    cursor = conn.execute(
        """
        INSERT INTO annotation_jobs (project_id, kind, status, total_images, created_at, updated_at)
        VALUES (?, ?, 'pending', ?, ?, ?)
        """,
        (project_id, kind, total_images, now, now),
    )
    return cursor.lastrowid


def get_job(conn: sqlite3.Connection, job_id: int) -> dict | None:
    row = conn.execute(
        """
        SELECT id, project_id, kind, status, total_images, processed_images, created_boxes,
               skipped_existing, error_message, created_at, updated_at
        FROM annotation_jobs
        WHERE id = ?
        """,
        (job_id,),
    ).fetchone()
    return dict(row) if row else None


def update_job(conn: sqlite3.Connection, job_id: int, fields: dict, now: str) -> None:
    columns = ", ".join(f"{key} = ?" for key in fields)
    conn.execute(
        f"UPDATE annotation_jobs SET {columns}, updated_at = ? WHERE id = ?",
        (*fields.values(), now, job_id),
    )
