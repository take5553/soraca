import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { testClient } from "hono/testing";
import { describe, expect, it } from "vitest";
import {
  backupSchemaPath,
  cardStatuses,
  cardTextMax,
  deckNameMax,
} from "../shared/schema";
import { api as appApi, type DataEnv, dataApi } from "./app";
import { user } from "./db/auth-schema";

const db = drizzle(env.DB);

// ユーザーを作り、そのユーザーでログインしている状態の API クライアントを返す
async function login() {
  const id = crypto.randomUUID();
  await db.insert(user).values({ id, name: id, email: `${id}@example.com` });
  const app = new Hono<DataEnv>()
    .use(async (c, next) => {
      c.set("db", db);
      c.set("userId", id);
      await next();
    })
    .route("/", dataApi);
  return testClient(app);
}

async function createDeck(
  api: Awaited<ReturnType<typeof login>>,
  name: string,
) {
  const res = await api.decks.$post({ json: { name } });
  return (await res.json()) as { id: string };
}

describe("デッキとカード", () => {
  it("作成・一覧（枚数）・名前変更・削除（カードも消える）", async () => {
    const api = await login();
    const deck = await createDeck(api, "  英単語 ");
    const param = { id: deck.id };
    await api.decks[":id"].cards.$post({
      param,
      json: { front: "a", back: "あ" },
    });
    const res = await api.decks[":id"].cards.$post({
      param,
      json: { front: "b", back: "い" },
    });
    const card = (await res.json()) as { id: string };
    await api.cards[":id"].$patch({ param: card, json: { status: "learned" } });

    expect(await (await api.decks.$get()).json()).toMatchObject([
      { id: deck.id, name: "英単語", total: 2, learned: 1 },
    ]);

    await api.decks[":id"].$patch({ param, json: { name: "単語" } });
    const detail = await (await api.decks[":id"].$get({ param })).json();
    expect(detail).toMatchObject({
      name: "単語",
      cards: [
        { front: "a", status: "unlearned" },
        { front: "b", status: "learned" },
      ],
    });

    expect((await api.decks[":id"].$delete({ param })).status).toBe(204);
    expect(await (await api.decks.$get()).json()).toEqual([]);
    expect((await api.cards[":id"].$delete({ param: card })).status).toBe(404);
  });

  it("空の名前・表裏は 400", async () => {
    const api = await login();
    expect((await api.decks.$post({ json: { name: "  " } })).status).toBe(400);
    const deck = await createDeck(api, "d");
    const res = await api.decks[":id"].cards.$post({
      param: deck,
      json: { front: "a", back: " " },
    });
    expect(res.status).toBe(400);
  });

  it("上限を超える名前・表裏は 400（上限ちょうどは保存できる）", async () => {
    const api = await login();
    const name = (n: number) => ({ json: { name: "あ".repeat(n) } });
    expect((await api.decks.$post(name(deckNameMax + 1))).status).toBe(400);
    const deck = await createDeck(api, "あ".repeat(deckNameMax));
    expect(
      (await api.decks[":id"].$patch({ param: deck, ...name(deckNameMax + 1) }))
        .status,
    ).toBe(400);

    const long = "あ".repeat(cardTextMax + 1);
    const ok = "あ".repeat(cardTextMax);
    const add = (front: string, back: string) =>
      api.decks[":id"].cards.$post({ param: deck, json: { front, back } });
    expect((await add(long, "b")).status).toBe(400);
    expect((await add("a", long)).status).toBe(400);
    const card = (await (await add(ok, ok)).json()) as { id: string };
    expect(
      (await api.cards[":id"].$patch({ param: card, json: { back: long } }))
        .status,
    ).toBe(400);
    expect(
      (
        await api.backup.$put({
          json: {
            version: 3,
            decks: [{ id: "d", name: "d", createdAt: 0 }],
            cards: [
              {
                deckId: "d",
                front: long,
                back: "b",
                createdAt: 0,
                status: "unlearned",
              },
            ],
          },
        })
      ).status,
    ).toBe(400);
  });

  it("P1-1 他のユーザーのデッキ・カードは読めず、変えられない", async () => {
    const owner = await login();
    const other = await login();
    const deck = await createDeck(owner, "mine");
    const res = await owner.decks[":id"].cards.$post({
      param: deck,
      json: { front: "a", back: "b" },
    });
    const card = (await res.json()) as { id: string };

    expect(await (await other.decks.$get()).json()).toEqual([]);
    for (const res of [
      await other.decks[":id"].$get({ param: deck }),
      await other.decks[":id"].$patch({ param: deck, json: { name: "x" } }),
      await other.decks[":id"].$delete({ param: deck }),
      await other.decks[":id"].cards.$post({
        param: deck,
        json: { front: "x", back: "x" },
      }),
      await other.cards[":id"].$patch({ param: card, json: { front: "x" } }),
      await other.cards[":id"].$delete({ param: card }),
    ])
      expect(res.status).toBe(404);

    // 本文に他人のデッキ ID を混ぜても、他人のデッキには入らない（受け付けるかどうかは問わない）
    const own = await createDeck(other, "theirs");
    const added = await other.decks[":id"].cards.$post({
      param: own,
      json: { front: "x", back: "x", deckId: deck.id } as {
        front: string;
        back: string;
      },
    });
    const ownCard = (await added.json()) as { id: string };
    await other.cards[":id"].$patch({
      param: ownCard,
      json: { front: "y", deckId: deck.id } as { front: string },
    });

    expect(
      await (await owner.decks[":id"].$get({ param: deck })).json(),
    ).toMatchObject({ name: "mine", cards: [{ front: "a", back: "b" }] });
  });
});

describe("バックアップ", () => {
  // D1 の 1 文あたりの値の上限を超える枚数でも入ること
  const backup = {
    version: 3 as const,
    decks: [
      { id: "d1", name: "一つ目", createdAt: 1 },
      { id: "d2", name: "二つ目", createdAt: 2 },
    ],
    cards: Array.from({ length: 40 }, (_, i) => ({
      deckId: i % 2 ? "d2" : "d1",
      front: `表${i}`,
      back: `裏${i}`,
      createdAt: 100,
      status: cardStatuses[i % 3],
    })),
  };

  it("P4-3 読み込むと今のデータを置き換え、書き出すと同じ内容に戻る", async () => {
    const api = await login();
    await createDeck(api, "消える");
    const res = await api.backup.$put({ json: backup });
    expect(await res.json()).toEqual({ decks: 2, cards: 40 });

    const exported = await (await api.backup.$get()).json();
    expect(exported.$schema).toBe(`http://localhost${backupSchemaPath}`);
    expect(exported.decks.map((d) => d.name)).toEqual(["一つ目", "二つ目"]);
    // ID は振り直すので、デッキの対応と中身・順番で比べる
    const deckName = (id: string, decks: { id: string; name: string }[]) =>
      decks.find((d) => d.id === id)?.name;
    const simplify = (b: typeof exported) =>
      b.cards.map(({ deckId, ...c }) => ({
        ...c,
        deck: deckName(deckId, b.decks),
      }));
    expect(simplify(exported)).toEqual(simplify(backup));
  });

  it("他のユーザーのデータは書き出しに入らず、読み込みでも消えない。他のユーザーのバックアップも読み込める", async () => {
    const a = await login();
    await a.backup.$put({ json: backup });
    const exportedA = await (await a.backup.$get()).json();

    const b = await login();
    await createDeck(b, "b のデッキ");
    expect(await (await b.backup.$get()).json()).toMatchObject({
      decks: [{ name: "b のデッキ" }],
      cards: [],
    });

    // a のデッキと同じ ID を含むバックアップでも、b の新しいデータとして入る
    const res = await b.backup.$put({ json: exportedA });
    expect(await res.json()).toEqual({ decks: 2, cards: 40 });
    const exportedB = await (await b.backup.$get()).json();
    expect(exportedB.decks.map((d) => d.name)).toEqual(["一つ目", "二つ目"]);
    const idsA = exportedA.decks.map((d) => d.id);
    expect(exportedB.decks.some((d) => idsA.includes(d.id))).toBe(false);

    expect(await (await a.backup.$get()).json()).toEqual(exportedA);
  });

  it("形式の仕様（JSON Schema）はログインなしで読める", async () => {
    const res = await appApi.request(backupSchemaPath);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      title: "Soraca のバックアップ",
      required: ["version", "decks", "cards"],
    });
  });

  it("P2-3 不正なバックアップは 400 で、今のデータは変えない", async () => {
    const api = await login();
    await createDeck(api, "残る");
    const res = await api.backup.$put({
      json: { ...backup, cards: [{ ...backup.cards[0], deckId: "none" }] },
    });
    expect(res.status).toBe(400);
    expect(await (await api.decks.$get()).json()).toMatchObject([
      { name: "残る" },
    ]);
  });
});
