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
  assert.equal(v.cards[0].srs.ease, 2.5);
});
