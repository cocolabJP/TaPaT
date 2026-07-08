from pathlib import Path

from app.db import init_db

EXPECTED_TABLES = {"projects", "images", "boxes", "box_deteriorations"}


def test_init_db_creates_expected_tables(tmp_path: Path) -> None:
    db_path = tmp_path / "annotations.db"

    conn = init_db(db_path)
    tables = {
        row[0]
        for row in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")
    }
    conn.close()

    assert EXPECTED_TABLES <= tables


def test_init_db_is_idempotent(tmp_path: Path) -> None:
    db_path = tmp_path / "annotations.db"

    init_db(db_path).close()
    conn = init_db(db_path)
    tables = {
        row[0]
        for row in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")
    }
    conn.close()

    assert EXPECTED_TABLES <= tables
