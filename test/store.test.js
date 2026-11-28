import assert from "node:assert/strict";
import { test } from "node:test";
import { review } from "../src/srs.js";
import * as S from "../src/store.js";

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
  };
}

test("保存して読み直せる", () => {
  const st = memoryStorage();
  const data = S.emptyData();
  const deck = S.addDeck(data, " 英単語 ");
  S.addCard(data, deck.id, "apple", "りんご");
  S.save(data, st);
  const loaded = S.load(st);
  assert.equal(loaded.decks[0].name, "英単語");
  assert.equal(loaded.cards[0].back, "りんご");
});

test("壊れた保存データなら空で始める", () => {
  const st = memoryStorage();
  st.setItem(S.STORAGE_KEY, "{broken");
  assert.deepEqual(S.load(st), S.emptyData());
});

test("デッキ削除でカードも消える", () => {
  const data = S.emptyData();
  const a = S.addDeck(data, "A");
  const b = S.addDeck(data, "B");
  S.addCard(data, a.id, "1", "1");
  S.addCard(data, b.id, "2", "2");
  S.deleteDeck(data, a.id);
  assert.equal(data.decks.length, 1);
  assert.deepEqual(
    data.cards.map((c) => c.front),
    ["2"],
  );
});

test("parseBulk: タブ優先、なければ最初のカンマで分ける", () => {
  const items = S.parseBulk(
    "apple\tりんご, 果物\n\ndog,犬\nこれは区切りなし\n,裏だけ\nx, y, z",
  );
  assert.deepEqual(items, [
    { front: "apple", back: "りんご, 果物" },
    { front: "dog", back: "犬" },
    { front: "x", back: "y, z" },
  ]);
});

test("学習キュー: 期限切れの復習 → 新規、未来のカードは含まない", () => {
  const now = Date.now();
  const data = S.emptyData();
  const d = S.addDeck(data, "D");
  const fresh = S.addCard(data, d.id, "new", "n");
  const old = S.addCard(data, d.id, "old", "o");
  const future = S.addCard(data, d.id, "future", "f");
  old.srs = { ...review(old.srs, "good", now - 5 * 86400000) };
  future.srs = review(future.srs, "good", now);
  assert.deepEqual(S.studyQueue(data, d.id, now), [old.id, fresh.id]);
  assert.deepEqual(S.deckStats(data, d.id, now), { total: 3, due: 1, new: 1 });
});

test("validate: 形式違いを弾き、欠けた srs を補う", () => {
  assert.throws(() => S.validate({ foo: 1 }));
  const v = S.validate({
    decks: [{ id: "d1", name: "D" }],
    cards: [
      { id: "c1", deckId: "d1", front: "a", back: "b" },
      { id: "c2", deckId: "missing", front: "a", back: "b" },
    ],
  });
  assert.equal(v.cards.length, 1);
  assert.equal(v.cards[0].srs.ease, 2.5);
});
