-- Custom SQL migration file, put your code below! --
-- 招待制（ADR 0013）の前からいるユーザーは同意済みとする。前の仕組みでは同意画面で同意してから
-- ユーザーを作っていた。ログイン方法（account）のないユーザーは管理画面の招待で、まだ同意していない
UPDATE `user` SET `consented_at` = `created_at`
WHERE `consented_at` IS NULL
  AND EXISTS (SELECT 1 FROM `account` WHERE `account`.`user_id` = `user`.`id`);
