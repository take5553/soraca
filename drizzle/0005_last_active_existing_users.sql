-- Custom SQL migration file, put your code below! --
-- 既にいるユーザーの「最後に使った日時」（ADR 0017）は、ログイン方法（account）の更新時刻の新しいもので埋める。
-- Better Auth は GitHub でログインするたびに account を更新する（前の管理画面の「最終ログイン」と同じ値）
UPDATE `user` SET `last_active_at` = (
  SELECT MAX(`account`.`updated_at`) FROM `account` WHERE `account`.`user_id` = `user`.`id`
)
WHERE `last_active_at` IS NULL;
