-- ステータス名称変更: 'preannotated' -> 'in_progress'
-- （unannotated=未着手 / in_progress=作業中（自動アノテーション済み含む） / done=ユーザー確認済み）
UPDATE images SET status = 'in_progress' WHERE status = 'preannotated';
