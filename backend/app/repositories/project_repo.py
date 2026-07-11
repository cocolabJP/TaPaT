import sqlite3


def insert_project(conn: sqlite3.Connection, name: str, description: str | None, now: str) -> int:
    cursor = conn.execute(
        """
        INSERT INTO projects (name, description, created_at, updated_at)
        VALUES (?, ?, ?, ?)
        """,
        (name, description, now, now),
    )
    return cursor.lastrowid


def get_project(conn: sqlite3.Connection, project_id: int) -> dict | None:
    row = conn.execute(
        "SELECT id, name, description, created_at, updated_at FROM projects WHERE id = ?",
        (project_id,),
    ).fetchone()
    return dict(row) if row else None


def update_project(conn: sqlite3.Connection, project_id: int, fields: dict, now: str) -> None:
    if not fields:
        return
    columns = ", ".join(f"{key} = ?" for key in fields)
    conn.execute(
        f"UPDATE projects SET {columns}, updated_at = ? WHERE id = ?",
        (*fields.values(), now, project_id),
    )


def delete_project(conn: sqlite3.Connection, project_id: int) -> None:
    conn.execute(
        "DELETE FROM boxes WHERE image_id IN (SELECT id FROM images WHERE project_id = ?)",
        (project_id,),
    )
    conn.execute("DELETE FROM images WHERE project_id = ?", (project_id,))
    conn.execute("DELETE FROM storage_paths WHERE project_id = ?", (project_id,))
    conn.execute("DELETE FROM annotation_jobs WHERE project_id = ?", (project_id,))
    conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))


def list_projects(conn: sqlite3.Connection) -> list[dict]:
    rows = conn.execute(
        """
        SELECT
            projects.id AS id,
            projects.name AS name,
            projects.description AS description,
            projects.created_at AS created_at,
            projects.updated_at AS updated_at,
            COUNT(images.id) AS image_count,
            COALESCE(SUM(CASE WHEN images.status = 'done' THEN 1 ELSE 0 END), 0) AS done_count,
            COALESCE(SUM(CASE WHEN images.status = 'unannotated' THEN 1 ELSE 0 END), 0) AS unannotated_count,
            COALESCE(SUM(CASE WHEN images.status = 'in_progress' THEN 1 ELSE 0 END), 0) AS in_progress_count
        FROM projects
        LEFT JOIN images ON images.project_id = projects.id
        GROUP BY projects.id
        ORDER BY projects.id
        """
    ).fetchall()
    return [dict(row) for row in rows]
