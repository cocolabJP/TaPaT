import sqlite3


def insert_storage_path(conn: sqlite3.Connection, project_id: int, path: str, now: str) -> int:
    cursor = conn.execute(
        """
        INSERT INTO storage_paths (project_id, path, created_at, updated_at)
        VALUES (?, ?, ?, ?)
        """,
        (project_id, path, now, now),
    )
    return cursor.lastrowid


def get_storage_path(conn: sqlite3.Connection, storage_path_id: int) -> dict | None:
    row = conn.execute(
        "SELECT id, project_id, path, created_at, updated_at FROM storage_paths WHERE id = ?",
        (storage_path_id,),
    ).fetchone()
    return dict(row) if row else None


def list_storage_paths(conn: sqlite3.Connection, project_id: int) -> list[dict]:
    rows = conn.execute(
        """
        SELECT id, project_id, path, created_at, updated_at
        FROM storage_paths
        WHERE project_id = ?
        ORDER BY id
        """,
        (project_id,),
    ).fetchall()
    return [dict(row) for row in rows]


def delete_storage_path(conn: sqlite3.Connection, storage_path_id: int) -> None:
    conn.execute("DELETE FROM storage_paths WHERE id = ?", (storage_path_id,))
