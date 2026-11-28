import assert from "node:assert/strict";
import { test } from "node:test";
import * as S from "../src/store.js";

test("parseBulk: タブ優先、なければ最初のカンマで分ける", () => {
  assert.deepEqual(S.parseBulk("apple\tりんご, 果物\ndog,犬\n区切りなし"), [
    { front: "apple", back: "りんご, 果物" },
    { front: "dog", back: "犬" },
  ]);
});

test("validate: バックアップを読み込み、欠けた値を補う", () => {
  assert.throws(() => S.validate({ foo: 1 }));
  const v = S.validate({
    decks: [{ id: "d1", name: "D" }],
    cards: [{ id: "c1", deckId: "d1", front: "a", back: "b" }],
  });
  assert.equal(v.cards[0].learned, false);
  assert.equal(v.version, 2);
});

test("validate: version 1 の srs は捨て、全カードを「まだ」にする", () => {
  const v = S.validate({
    version: 1,
    decks: [{ id: "d1", name: "D", createdAt: 1 }],
    cards: [
      {
        id: "c1",
        deckId: "d1",
        front: "a",
        back: "b",
        createdAt: 1,
        srs: {
          reps: 3,
          lapses: 0,
          interval: 8,
          ease: 2.5,
          due: 9,
          lastReviewed: 5,
        },
      },
    ],
  });
  assert.deepEqual(v.cards[0], {
    id: "c1",
    deckId: "d1",
    front: "a",
    back: "b",
    createdAt: 1,
    learned: false,
  });
  assert.equal(S.validate(v).cards[0].learned, false);
  v.cards[0].learned = true;
  assert.equal(S.validate(v).cards[0].learned, true);
});

test("studyQueue: 出題範囲と出題順", () => {
  const data = S.validate({
    decks: [{ id: "d1", name: "D" }],
    cards: [
      { id: "b", deckId: "d1", front: "x", back: "y", createdAt: 2 },
      {
        id: "a",
        deckId: "d1",
        front: "x",
        back: "y",
        createdAt: 1,
        learned: true,
      },
      { id: "c", deckId: "d1", front: "x", back: "y", createdAt: 3 },
    ],
  });
  const q = (scope, order) =>
    S.studyQueue(data, "d1", { scope, order }, () => 0);
  assert.deepEqual(q("unlearned", "added"), ["b", "c"]);
  assert.deepEqual(q("all", "added"), ["a", "b", "c"]);
  assert.deepEqual(q("all", "shuffle").sort(), ["a", "b", "c"]);
  assert.notDeepEqual(q("all", "shuffle"), ["a", "b", "c"]);
});

test("loadPrefs: 不正な値は初期値", () => {
  const mem = (v) => ({ getItem: () => v });
  assert.deepEqual(S.loadPrefs(mem(null)), S.DEFAULT_PREFS);
  assert.deepEqual(S.loadPrefs(mem("壊れた")), S.DEFAULT_PREFS);
  assert.deepEqual(S.loadPrefs(mem('{"scope":"all","order":"shuffle"}')), {
    scope: "all",
    order: "shuffle",
  });
});
