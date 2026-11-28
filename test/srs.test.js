import assert from "node:assert/strict";
import { test } from "node:test";
import { isDue, newSrs, review } from "../src/srs.js";

const NOW = new Date(2026, 10, 28, 21, 0).getTime(); // 2026-11-28 21:00

test("普通を続けると間隔が伸びる", () => {
  let s = newSrs();
  const intervals = [];
  for (let i = 0; i < 4; i++) {
    s = review(s, "good", NOW);
    intervals.push(s.interval);
  }
  assert.deepEqual(intervals, [1, 3, 8, 20]);
});

test("期限は翌日の 0:00 から", () => {
  const s = review(newSrs(), "good", NOW);
  assert.equal(isDue(s, NOW), false);
  assert.equal(isDue(s, new Date(2026, 10, 29, 7).getTime()), true);
});
