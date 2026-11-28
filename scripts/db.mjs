// SQLite（Node 内蔵の node:sqlite）への保存。保存は全データの置き換え。
// 配列の順番を保つため pos を主キーにし、id には一意制約をかけない（どんなバックアップも受け付けるため）
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { validate } from "../src/store.js";

export function openDb(path) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS decks (
      pos INTEGER PRIMARY KEY, id TEXT NOT NULL, name TEXT NOT NULL, created_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS cards (
      pos INTEGER PRIMARY KEY, id TEXT NOT NULL, deck_id TEXT NOT NULL,
      front TEXT NOT NULL, back TEXT NOT NULL, created_at INTEGER, learned INTEGER NOT NULL
    );
  `);
  const insDeck = db.prepare("INSERT INTO decks VALUES (?, ?, ?, ?)");
  const insCard = db.prepare("INSERT INTO cards VALUES (?, ?, ?, ?, ?, ?, ?)");
  const selDecks = db.prepare("SELECT * FROM decks ORDER BY pos");
  const selCards = db.prepare("SELECT * FROM cards ORDER BY pos");

  return {
    load() {
      return {
        version: 2,
        decks: selDecks
          .all()
          .map((r) => ({ id: r.id, name: r.name, createdAt: r.created_at })),
        cards: selCards.all().map((r) => ({
          id: r.id,
          deckId: r.deck_id,
          front: r.front,
          back: r.back,
          createdAt: r.created_at,
          learned: r.learned === 1,
        })),
      };
    },
    save(obj) {
      const data = validate(obj);
      db.exec("BEGIN");
      try {
        db.exec("DELETE FROM decks; DELETE FROM cards;");
        data.decks.forEach((d, i) => {
          insDeck.run(i, d.id, d.name, d.createdAt);
        });
        data.cards.forEach((c, i) => {
          insCard.run(
            i,
            c.id,
            c.deckId,
            c.front,
            c.back,
            c.createdAt,
            c.learned ? 1 : 0,
          );
        });
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    close: () => db.close(),
  };
}
