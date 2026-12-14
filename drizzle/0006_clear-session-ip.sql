-- セッションに IP アドレスと User-Agent を保存しないことにした（ADR 0022）。今までに入った値を消す
UPDATE `session` SET `ip_address` = NULL, `user_agent` = NULL;
