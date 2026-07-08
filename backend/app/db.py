import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from app.config import DB_PATH, MIGRATIONS_DIR


def get_connection(db_path: Path = DB_PATH) -> sqlite3.Connection:
    # FastAPI may resolve the sync dependency and run the sync endpoint body on
    # different threadpool workers, so this connection must tolerate cross-thread use.
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def apply_migrations(conn: sqlite3.Connection, migrations_dir: Path = MIGRATIONS_DIR) -> None:
    conn.execute(
        "CREATE TABLE IF NOT EXISTS schema_migrations (filename TEXT PRIMARY KEY, applied_at TEXT NOT NULL)"
    )
    applied = {row[0] for row in conn.execute("SELECT filename FROM schema_migrations")}
    for migration_file in sorted(migrations_dir.glob("*.sql")):
        if migration_file.name in applied:
            continue
        conn.executescript(migration_file.read_text())
        conn.execute(
            "INSERT INTO schema_migrations (filename, applied_at) VALUES (?, ?)",
            (migration_file.name, datetime.now(timezone.utc).isoformat()),
        )
    conn.commit()


def init_db(db_path: Path = DB_PATH) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = get_connection(db_path)
    apply_migrations(conn)
    return conn
