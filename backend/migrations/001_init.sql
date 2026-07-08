-- プロジェクト
CREATE TABLE IF NOT EXISTS projects (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    folder_path TEXT NOT NULL,          -- 選択されたローカルフォルダの絶対パス
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);

-- 画像
CREATE TABLE IF NOT EXISTS images (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id    INTEGER NOT NULL REFERENCES projects(id),
    filename      TEXT NOT NULL,
    relative_path TEXT NOT NULL,        -- project.folder_path からの相対パス
    width         INTEGER,
    height        INTEGER,
    status        TEXT NOT NULL DEFAULT 'unannotated',  -- 'unannotated' | 'preannotated' | 'done'
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL,
    UNIQUE(project_id, relative_path)
);

-- BBox
CREATE TABLE IF NOT EXISTS boxes (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    image_id        INTEGER NOT NULL REFERENCES images(id),
    x               REAL NOT NULL,      -- 左上 x（ピクセル）
    y               REAL NOT NULL,      -- 左上 y（ピクセル）
    w               REAL NOT NULL,
    h               REAL NOT NULL,
    block_type      TEXT,               -- 'guiding' | 'warning' | NULL
    created_at      TEXT NOT NULL,
    updated_at      TEXT NOT NULL
);

-- 劣化ラベル（BBox に対する多対多。排他ルールはアプリ層で保証）
CREATE TABLE IF NOT EXISTS box_deteriorations (
    box_id      INTEGER NOT NULL REFERENCES boxes(id) ON DELETE CASCADE,
    deterioration TEXT NOT NULL,          -- 'normal' | 'cracked' | 'dirty' | 'faded' | 'melting' | 'worn-out'
    PRIMARY KEY (box_id, deterioration)
);
