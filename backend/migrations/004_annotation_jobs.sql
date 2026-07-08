-- 自動アノテーション（YOLO検出）のバックグラウンドジョブ
CREATE TABLE IF NOT EXISTS annotation_jobs (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id        INTEGER NOT NULL REFERENCES projects(id),
    status            TEXT NOT NULL DEFAULT 'pending',  -- 'pending' | 'running' | 'done' | 'failed'
    total_images      INTEGER NOT NULL DEFAULT 0,
    processed_images  INTEGER NOT NULL DEFAULT 0,
    created_boxes     INTEGER NOT NULL DEFAULT 0,
    skipped_existing  INTEGER NOT NULL DEFAULT 0,
    error_message     TEXT,
    created_at        TEXT NOT NULL,
    updated_at        TEXT NOT NULL
);
