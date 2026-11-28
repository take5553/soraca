import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addDays,
  formatInterval,
  isDue,
  newSrs,
  nextInterval,
  review,
} from "../src/srs.js";

const NOW = new Date(2026, 10, 28, 21, 0).getTime(); // 2026-11-28 21:00 ローカル

test("新規カードの各評価の間隔", () => {
  const s = newSrs();
  assert.equal(nextInterval(s, "again"), 0);
  assert.equal(nextInterval(s, "hard"), 1);
  assert.equal(nextInterval(s, "good"), 1);
  assert.equal(nextInterval(s, "easy"), 4);
});

test("普通を続けると間隔が伸びる", () => {
  let s = newSrs();
  const intervals = [];
  for (let i = 0; i < 4; i++) {
    s = review(s, "good", NOW);
    intervals.push(s.interval);
  }
  assert.deepEqual(intervals, [1, 3, 8, 20]);
});

test("期限は翌日の 0:00（夜に学習しても翌朝から復習できる）", () => {
  const s = review(newSrs(), "good", NOW);
  assert.equal(s.due, new Date(2026, 10, 29).getTime());
  assert.equal(isDue(s, NOW), false);
  assert.equal(isDue(s, new Date(2026, 10, 29, 7).getTime()), true);
});

test("もう一度: すぐ期限になり、復習済みなら lapse が増え、ease は下限 1.3", () => {
  let s = review(review(newSrs(), "good", NOW), "good", NOW);
  s = { ...s, ease: 1.35 };
  const r = review(s, "again", NOW);
  assert.equal(r.reps, 0);
  assert.equal(r.lapses, 1);
  assert.equal(r.ease, 1.3);
  assert.equal(isDue(r, NOW), true);
  // 新規カードで「もう一度」は lapse に数えない
  assert.equal(review(newSrs(), "again", NOW).lapses, 0);
});

test("簡単は普通より長く、難しいは短い", () => {
  const s = { ...newSrs(), reps: 3, interval: 10, ease: 2.5 };
  const hard = nextInterval(s, "hard");
  const good = nextInterval(s, "good");
  const easy = nextInterval(s, "easy");
  assert.ok(hard < good && good < easy, `${hard} ${good} ${easy}`);
});

test("addDays は月末をまたいでも日付単位", () => {
  assert.equal(addDays(NOW, 3), new Date(2026, 11, 1).getTime());
});

test("formatInterval", () => {
  assert.equal(formatInterval(0), "今すぐ");
  assert.equal(formatInterval(3), "3日");
  assert.equal(formatInterval(60), "2ヶ月");
  assert.equal(formatInterval(730), "2.0年");
});
