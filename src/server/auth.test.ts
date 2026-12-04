import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { describe, expect, it } from "vitest";
import { allowOnly, createAuth } from "./auth";
import * as schema from "./db/auth-schema";
import { cards, decks } from "./db/schema";

const db = drizzle(env.DB);
const auth = createAuth(db, {
  secret: "test-secret-test-secret-test-secret",
  baseURL: "http://localhost",
  github: { clientId: "id", clientSecret: "secret" },
  allowedEmails: [],
});

describe("許可リスト", () => {
  const validate = allowOnly(["Me@example.com"]);

  it("許可したメールなら通す（大文字小文字は区別しない）", () => {
    expect(
      validate({ user: { email: "me@EXAMPLE.com", emailVerified: true } }),
    ).toBeUndefined();
  });

  it("許可していないメールは弾く", () => {
    expect(
      validate({ user: { email: "other@example.com", emailVerified: true } }),
    ).toMatchObject({ error: "not_allowed" });
  });

  it("確認されていないメールは許可していても弾く", () => {
    expect(
      validate({ user: { email: "me@example.com", emailVerified: false } }),
    ).toMatchObject({ error: "not_allowed" });
  });
});

describe("GitHub から戻った直後の許可リスト", () => {
  // 初めての人に同意画面を出す前に弾けているか（ユーザーを作るときの validateUserInfo より前）
  const getAccountFields = createAuth(db, {
    secret: "test-secret-test-secret-test-secret",
    baseURL: "http://localhost",
    github: { clientId: "id", clientSecret: "secret" },
    allowedEmails: ["me@example.com"],
  }).options.socialProviders.github.getAccountFields;
  const tokens = { accessToken: "token" };

  it("許可したメールなら通す（保存する項目は足さない）", async () => {
    expect(
      await getAccountFields?.(tokens, {
        email: "me@example.com",
        emailVerified: true,
      }),
    ).toBeNull();
  });

  it("許可していないメールは not_allowed で弾く", async () => {
    await expect(async () =>
      getAccountFields?.(tokens, {
        email: "other@example.com",
        emailVerified: true,
      }),
    ).rejects.toMatchObject({ body: { code: "not_allowed" } });
  });
});

describe("ログインで保存しないもの", () => {
  it("名前・アイコン・トークンは作るときも更新するときも保存しない", async () => {
    const ctx = await auth.$context;
    const created = await ctx.internalAdapter.createOAuthUser(
      {
        name: "Me",
        email: "me@example.com",
        emailVerified: true,
        image: "https://example.com/me.png",
      },
      {
        providerId: "github",
        accountId: "123",
        accessToken: "access",
        refreshToken: "refresh",
        idToken: "id-token",
        accessTokenExpiresAt: new Date(),
        refreshTokenExpiresAt: new Date(),
        scope: "read:user,user:email",
      },
    );
    await ctx.internalAdapter.updateUser(created.user.id, {
      name: "Me2",
      image: "https://example.com/me2.png",
    });
    await ctx.internalAdapter.updateAccount(created.account.id, {
      accessToken: "access2",
      refreshToken: "refresh2",
      idToken: "id-token2",
      scope: "read:user",
    });

    const [u] = await db
      .select()
      .from(schema.user)
      .where(eq(schema.user.id, created.user.id));
    expect(u).toMatchObject({ name: "", image: null, email: "me@example.com" });
    const [a] = await db
      .select()
      .from(schema.account)
      .where(eq(schema.account.id, created.account.id));
    expect(a).toMatchObject({
      accountId: "123",
      accessToken: null,
      refreshToken: null,
      idToken: null,
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
      scope: null,
    });
  });
});

describe("アカウントの削除", () => {
  it("P4-1 ユーザーを消すと、ログイン方法・セッション・デッキ・カードも消える", async () => {
    const ctx = await auth.$context;
    const { user } = await ctx.internalAdapter.createOAuthUser(
      { name: "", email: "del@example.com", emailVerified: true },
      { providerId: "github", accountId: "456" },
    );
    await ctx.internalAdapter.createSession(user.id);
    const [deck] = await db
      .insert(decks)
      .values({ userId: user.id, name: "d" })
      .returning();
    await db.insert(cards).values({ deckId: deck.id, front: "a", back: "b" });

    await ctx.internalAdapter.deleteUser(user.id);

    const byUser = (t: typeof schema.account | typeof schema.session) =>
      db.select().from(t).where(eq(t.userId, user.id));
    expect(await byUser(schema.account)).toEqual([]);
    expect(await byUser(schema.session)).toEqual([]);
    expect(
      await db.select().from(decks).where(eq(decks.userId, user.id)),
    ).toEqual([]);
    expect(
      await db.select().from(cards).where(eq(cards.deckId, deck.id)),
    ).toEqual([]);
  });
});

it("P3-3 他人としてログインする機能（admin プラグインの impersonate など）を持たない", () => {
  const endpoints = Object.keys(auth.api);
  expect(endpoints.filter((name) => /impersonat|admin/i.test(name))).toEqual(
    [],
  );
});
