import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent

DATA_DIR = BACKEND_DIR / "data"
# 動作確認・E2Eテスト等の検証時は必ず TAPAT_DB_PATH で本番用DBから隔離すること
# （経緯: documents/archives/13_test-db-isolation.md）。
DB_PATH = Path(os.environ["TAPAT_DB_PATH"]) if "TAPAT_DB_PATH" in os.environ else DATA_DIR / "annotations.db"
MIGRATIONS_DIR = BACKEND_DIR / "migrations"
