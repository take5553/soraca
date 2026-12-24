// P1-1 本体の API は、他人のデッキやカードには 404 を返し、中身を返さない（docs/guarantees.md）。
// 何人かのユーザーがでたらめな順に API を呼び、どの応答にも他人の書いた文字列が出ないことを確かめる
import { env } from "cloudflare:workers";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import fc from "fast-check";
import { Hono } from "hono";
import { expect, it } from "vitest";
import { cardStatuses } from "../shared/schema";
import { type DataEnv, dataApi } from "./app";
import { user } from "./db/auth-schema";
import { cards, decks } from "./db/schema";

const db = drizzle(env.DB);
const USERS = 2;

// target は実行するときに、それまでにできたデッキ（カードの操作ならカード）の ID から選ぶ。
// 消えたもの・他人のもの・存在しないものも含む。smuggle は本文に紛れ込ませるデッキ ID
const text = fc.string({ maxLength: 8 });
const target = fc.nat();
const op = fc.oneof(
  fc.record({ kind: fc.constant("listDecks") }),
  fc.record({ kind: fc.constant("createDeck"), name: text }),
  fc.record({ kind: fc.constant("getDeck"), target }),
  fc.record({ kind: fc.constant("renameDeck"), target, name: text }),
  fc.record({ kind: fc.constant("deleteDeck"), target }),
  fc.record({
    kind: fc.constant("addCard"),
    target,
    front: text,
    back: text,
    smuggle: target,
  }),
  fc.record({
    kind: fc.constant("patchCard"),
    target,
    front: text,
    status: fc.constantFrom(...cardStatuses),
    smuggle: target,
  }),
  fc.record({ kind: fc.constant("deleteCard"), target }),
  fc.record({ kind: fc.constant("exportBackup") }),
  fc.record({
    kind: fc.constant("importBackup"),
    decks: fc.array(target, { maxLength: 3 }),
    cards: fc.array(fc.record({ deck: fc.nat(), front: text, back: text }), {
      maxLength: 5,
    }),
  }),
);
const steps = fc.array(fc.record({ user: fc.nat(USERS - 1), op }), {
  maxLength: 30,
});

const deckOwner = async (id: string) =>
  (
    await db
      .select({ userId: decks.userId })
      .from(decks)
      .where(eq(decks.id, id))
      .get()
  )?.userId;

const cardOwner = async (id: string) =>
  (
    await db
      .select({ userId: decks.userId })
      .from(cards)
      .innerJoin(decks, eq(decks.id, cards.deckId))
      .where(eq(cards.id, id))
      .get()
  )?.userId;

async function run(list: Step[]) {
  const users = Array.from({ length: USERS }, () => crypto.randomUUID());
  await db
    .insert(user)
    .values(users.map((id) => ({ id, name: id, email: `${id}@example.com` })));
  // ユーザーが書く文字列には、そのユーザーの印を付ける。他人への応答に印が出たら漏れている
  const marks = users.map((_, i) => `<user${i}:${crypto.randomUUID()}>`);
  const apps = users.map((id) =>
    new Hono<DataEnv>()
      .use(async (c, next) => {
        c.set("db", db);
        c.set("userId", id);
        await next();
      })
      .route("/", dataApi),
  );
  const deckIds = [crypto.randomUUID()];
  const cardIds = [crypto.randomUUID()];

  // u として呼び、応答に他人の印がないことを確かめる。target を渡したら、その持ち主が u なら成功、
  // ほかの人か存在しないなら 404 であることも確かめる
  async function call(
    u: number,
    method: string,
    path: string,
    body?: unknown,
    target?: { owner?: string },
  ) {
    const res = await apps[u].request(path, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    for (const [i, mark] of marks.entries())
      if (i !== u) expect(text).not.toContain(mark);
    if (target) {
      if (target.owner === users[u]) expect(res.ok).toBe(true);
      else expect(res.status).toBe(404);
    }
  }

  for (const { user: u, op } of list) {
    const own = (s: string) => marks[u] + s;
    const pick = (n: number) => deckIds[n % deckIds.length];
    const pickCard = (n: number) => cardIds[n % cardIds.length];
    switch (op.kind) {
      case "listDecks":
        await call(u, "GET", "/decks");
        break;
      case "createDeck":
        await call(u, "POST", "/decks", { name: own(op.name) });
        break;
      case "getDeck": {
        const id = pick(op.target);
        await call(u, "GET", `/decks/${id}`, undefined, {
          owner: await deckOwner(id),
        });
        break;
      }
      case "renameDeck": {
        const id = pick(op.target);
        const body = { name: own(op.name) };
        await call(u, "PATCH", `/decks/${id}`, body, {
          owner: await deckOwner(id),
        });
        break;
      }
      case "deleteDeck": {
        const id = pick(op.target);
        await call(u, "DELETE", `/decks/${id}`, undefined, {
          owner: await deckOwner(id),
        });
        break;
      }
      case "addCard": {
        const id = pick(op.target);
        const body = {
          front: own(op.front),
          back: own(op.back),
          deckId: pick(op.smuggle),
        };
        await call(u, "POST", `/decks/${id}/cards`, body, {
          owner: await deckOwner(id),
        });
        break;
      }
      case "patchCard": {
        const id = pickCard(op.target);
        const body = {
          front: own(op.front),
          status: op.status,
          deckId: pick(op.smuggle),
        };
        await call(u, "PATCH", `/cards/${id}`, body, {
          owner: await cardOwner(id),
        });
        break;
      }
      case "deleteCard": {
        const id = pickCard(op.target);
        await call(u, "DELETE", `/cards/${id}`, undefined, {
          owner: await cardOwner(id),
        });
        break;
      }
      case "exportBackup":
        await call(u, "GET", "/backup");
        break;
      // デッキの ID には他人のデッキの ID も使う（読み込むと振り直される）
      case "importBackup": {
        const ids = [...new Set(op.decks.map(pick))];
        await call(u, "PUT", "/backup", {
          version: 3,
          decks: ids.map((id, i) => ({ id, name: own(""), createdAt: i })),
          cards: ids.length
            ? op.cards.map((c, i) => ({
                deckId: ids[c.deck % ids.length],
                front: own(c.front),
                back: own(c.back),
                createdAt: i,
                status: "unlearned",
              }))
            : [],
        });
        break;
      }
    }
    const rows = await db
      .select({ deck: decks.id, card: cards.id })
      .from(decks)
      .leftJoin(cards, eq(cards.deckId, decks.id))
      .where(inArray(decks.userId, users));
    for (const { deck, card } of rows) {
      if (!deckIds.includes(deck)) deckIds.push(deck);
      if (card && !cardIds.includes(card)) cardIds.push(card);
    }
  }

  // 最後に、全員がすべてのデッキ ID を開き、一覧とバックアップを書き出す
  for (const u of users.keys()) {
    await call(u, "GET", "/decks");
    await call(u, "GET", "/backup");
    for (const id of deckIds)
      await call(u, "GET", `/decks/${id}`, undefined, {
        owner: await deckOwner(id),
      });
  }
}

type Step = typeof steps extends fc.Arbitrary<(infer T)[]> ? T : never;

it("P1-1 どの順に API を呼んでも、他人のデッキ・カードには 404 で、応答に他人の文字列が出ない", async () => {
  await fc.assert(fc.asyncProperty(steps, run), { numRuns: 100 });
}, 60_000);
