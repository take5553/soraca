import assert from "node:assert/strict";
import { test } from "node:test";
import { openDb } from "../scripts/db.mjs";

const sample = {
  version: 2,
  decks: [
    { id: "d2", name: "後から", createdAt: 2 },
    { id: "d1", name: "<b>D</b>", createdAt: 1 },
  ],
  cards: [
    {
      id: "c2",
      deckId: "d1",
      front: "改行\nあり",
      back: "b",
      createdAt: 3,
      learned: true,
    },
    {
      id: "c1",
      deckId: "d2",
      front: "a",
      back: "",
      createdAt: 1,
      learned: false,
    },
  ],
};

test("db: 保存したデータを順番も含めてそのまま読み出せる", () => {
  const db = openDb(":memory:");
  assert.deepEqual(db.load(), { version: 2, decks: [], cards: [] });
  db.save(sample);
  assert.deepEqual(db.load(), sample);
});

test("db: 保存は全置き換え。旧形式（version 1）も validate を通して保存する", () => {
  const db = openDb(":memory:");
  db.save(sample);
  db.save({
    version: 1,
    decks: [{ id: "d1", name: "D", createdAt: 1 }],
    cards: [
      { id: "c1", deckId: "d1", front: "a", back: "b", createdAt: 1, srs: {} },
    ],
  });
  assert.deepEqual(db.load().cards, [
    {
      id: "c1",
      deckId: "d1",
      front: "a",
      back: "b",
      createdAt: 1,
      learned: false,
    },
  ]);
  assert.equal(db.load().decks.length, 1);
});

test("db: 不正なデータは保存せず、今のデータを残す", () => {
  const db = openDb(":memory:");
  db.save(sample);
  assert.throws(() => db.save({ decks: [{ id: 1 }], cards: [] }));
  assert.deepEqual(db.load(), sample);
});
