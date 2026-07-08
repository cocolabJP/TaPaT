import sqlite3


def insert_box(
    conn: sqlite3.Connection,
    image_id: int,
    x: float,
    y: float,
    w: float,
    h: float,
    block_type: str | None,
    now: str,
) -> int:
    cursor = conn.execute(
        """
        INSERT INTO boxes (image_id, x, y, w, h, block_type, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (image_id, x, y, w, h, block_type, now, now),
    )
    return cursor.lastrowid


def get_box(conn: sqlite3.Connection, box_id: int) -> dict | None:
    row = conn.execute(
        "SELECT id, image_id, x, y, w, h, block_type, created_at, updated_at FROM boxes WHERE id = ?",
        (box_id,),
    ).fetchone()
    return dict(row) if row else None


def update_box(conn: sqlite3.Connection, box_id: int, fields: dict, now: str) -> None:
    if not fields:
        return
    columns = ", ".join(f"{key} = ?" for key in fields)
    conn.execute(
        f"UPDATE boxes SET {columns}, updated_at = ? WHERE id = ?",
        (*fields.values(), now, box_id),
    )


def delete_box(conn: sqlite3.Connection, box_id: int) -> None:
    conn.execute("DELETE FROM boxes WHERE id = ?", (box_id,))


def delete_boxes_by_images(conn: sqlite3.Connection, image_ids: list[int]) -> None:
    if not image_ids:
        return
    placeholders = ", ".join("?" for _ in image_ids)
    conn.execute(f"DELETE FROM boxes WHERE image_id IN ({placeholders})", image_ids)


def list_boxes_by_image(conn: sqlite3.Connection, image_id: int) -> list[dict]:
    rows = conn.execute(
        """
        SELECT id, image_id, x, y, w, h, block_type, created_at, updated_at
        FROM boxes
        WHERE image_id = ?
        ORDER BY id
        """,
        (image_id,),
    ).fetchall()
    return [dict(row) for row in rows]


def set_deteriorations(conn: sqlite3.Connection, box_id: int, labels: list[str]) -> None:
    conn.execute("DELETE FROM box_deteriorations WHERE box_id = ?", (box_id,))
    conn.executemany(
        "INSERT INTO box_deteriorations (box_id, deterioration) VALUES (?, ?)",
        [(box_id, label) for label in labels],
    )


def list_deteriorations(conn: sqlite3.Connection, box_id: int) -> list[str]:
    rows = conn.execute(
        "SELECT deterioration FROM box_deteriorations WHERE box_id = ? ORDER BY deterioration",
        (box_id,),
    ).fetchall()
    return [row[0] for row in rows]


def count_boxes_by_project(conn: sqlite3.Connection, project_id: int) -> dict:
    total = conn.execute(
        "SELECT COUNT(*) FROM boxes JOIN images ON boxes.image_id = images.id WHERE images.project_id = ?",
        (project_id,),
    ).fetchone()[0]

    type_rows = conn.execute(
        """
        SELECT block_type, COUNT(*) AS count
        FROM boxes
        JOIN images ON boxes.image_id = images.id
        WHERE images.project_id = ?
        GROUP BY block_type
        """,
        (project_id,),
    ).fetchall()

    deterioration_rows = conn.execute(
        """
        SELECT box_deteriorations.deterioration AS deterioration, COUNT(*) AS count
        FROM box_deteriorations
        JOIN boxes ON box_deteriorations.box_id = boxes.id
        JOIN images ON boxes.image_id = images.id
        WHERE images.project_id = ?
        GROUP BY box_deteriorations.deterioration
        """,
        (project_id,),
    ).fetchall()

    return {
        "total": total,
        "by_block_type": {row["block_type"]: row["count"] for row in type_rows if row["block_type"] is not None},
        "by_deterioration": {row["deterioration"]: row["count"] for row in deterioration_rows},
    }
