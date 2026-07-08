-- ストレージディレクトリ（プロジェクトに対して複数登録可能）
CREATE TABLE IF NOT EXISTS storage_paths (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id  INTEGER NOT NULL REFERENCES projects(id),
    path        TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);

ALTER TABLE projects ADD COLUMN description TEXT;
ALTER TABLE images ADD COLUMN storage_path_id INTEGER REFERENCES storage_paths(id);

-- 既存プロジェクトの folder_path を storage_paths の1件目として移行
INSERT INTO storage_paths (project_id, path, created_at, updated_at)
SELECT id, folder_path, created_at, updated_at FROM projects;

UPDATE images
SET storage_path_id = (
    SELECT storage_paths.id FROM storage_paths WHERE storage_paths.project_id = images.project_id
)
WHERE storage_path_id IS NULL;

-- images を再作成し，storage_path_id を必須化・ユニーク制約を (storage_path_id, relative_path) に変更
-- （同一プロジェクト内の別ディレクトリで同名の relative_path が存在し得るため）
CREATE TABLE images_new (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id      INTEGER NOT NULL REFERENCES projects(id),
    storage_path_id INTEGER NOT NULL REFERENCES storage_paths(id),
    filename        TEXT NOT NULL,
    relative_path   TEXT NOT NULL,
    width           INTEGER,
    height          INTEGER,
    status          TEXT NOT NULL DEFAULT 'unannotated',
    created_at      TEXT NOT NULL,
    updated_at      TEXT NOT NULL,
    UNIQUE(storage_path_id, relative_path)
);

INSERT INTO images_new (
    id, project_id, storage_path_id, filename, relative_path, width, height, status, created_at, updated_at
)
SELECT id, project_id, storage_path_id, filename, relative_path, width, height, status, created_at, updated_at
FROM images;

DROP TABLE images;
ALTER TABLE images_new RENAME TO images;

ALTER TABLE projects DROP COLUMN folder_path;
