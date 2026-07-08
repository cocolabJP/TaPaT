-- 自動アノテーションのジョブ種別（検出 / 種別分類）
ALTER TABLE annotation_jobs ADD COLUMN kind TEXT NOT NULL DEFAULT 'detect';
