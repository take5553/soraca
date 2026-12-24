-- Custom SQL migration file, put your code below! ---- 暗記済みだったカードは、状態（ADR 0023）でも暗記済みにする。苦手はまだ誰も付けていない
UPDATE `cards` SET `status` = 'learned' WHERE `learned` = 1;
