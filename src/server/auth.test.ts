import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAuth } from "./auth";
import * as schema from "./db/auth-schema";
import { cards, decks } from "./db/schema";

const db = drizzle(env.DB);
const auth = createAuth(db, {
  secret: "test-secret-test-secret-test-secret",
  baseURL: "http://localhost",
  github: { clientId: "id", clientSecret: "secret" },
  google: { clientId: "id", clientSecret: "secret" },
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
  it("セッションに IP アドレスとブラウザの種類（User-Agent）を保存しない", async () => {
    const ctx = await auth.$context;
    const { user } = await ctx.internalAdapter.createOAuthUser(
      { name: "", email: "ip@example.com", emailVerified: true },
      { providerId: "github", accountId: "321" },
    );
    const { token } = await ctx.internalAdapter.createSession(user.id, false, {
      ipAddress: "203.0.113.1",
      userAgent: "Mozilla/5.0",
    });
    const [s] = await db
      .select()
      .from(schema.session)
      .where(eq(schema.session.token, token));
    expect(s).toMatchObject({ ipAddress: null, userAgent: null });
  });
});

describe("最後に使った日時", () => {
  it("P2-1 ログイン（セッションを作る）と、使っている間のセッションの延長で入る", async () => {
    const ctx = await auth.$context;
    const { user } = await ctx.internalAdapter.createOAuthUser(
      { name: "", email: "active@example.com", emailVerified: true },
      { providerId: "github", accountId: "789" },
    );
    const lastActive = async () =>
      (
        await db
          .select({ at: schema.user.lastActiveAt })
          .from(schema.user)
          .where(eq(schema.user.id, user.id))
          .get()
      )?.at;
    const old = new Date("2020-01-01");
    const setOld = () =>
      db
        .update(schema.user)
        .set({ lastActiveAt: old })
        .where(eq(schema.user.id, user.id));

    const before = Date.now();
    const { token } = await ctx.internalAdapter.createSession(user.id);
    expect((await lastActive())?.getTime()).toBeGreaterThanOrEqual(before);

    await setOld();
    await ctx.internalAdapter.updateSession(token, {
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
    expect((await lastActive())?.getTime()).toBeGreaterThanOrEqual(before);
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

describe("ログイン方法の結び付け（ADR 0021）", () => {
  afterEach(() => vi.unstubAllGlobals());

  // Google でログインする（ログイン画面から Google へ移り、Google から戻ってくるところまで）。
  // Google のトークンの口だけ差し替え、渡した内容の ID トークンを返す
  async function loginWithGoogle(claims: Record<string, unknown>) {
    const start = await auth.handler(
      new Request("http://localhost/api/auth/sign-in/social", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider: "google", callbackURL: "/decks" }),
      }),
    );
    const { url } = (await start.json()) as { url: string };
    const state = new URL(url).searchParams.get("state");
    const cookie = start.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");

    const encode = (v: unknown) =>
      btoa(JSON.stringify(v))
        .replace(/=+$/, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
    const idToken = `${encode({ alg: "none" })}.${encode({ iss: "https://accounts.google.com", aud: "id", ...claims })}.`;
    const realFetch = fetch;
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
      String(input instanceof Request ? input.url : input).startsWith(
        "https://oauth2.googleapis.com/token",
      )
        ? Promise.resolve(
            Response.json({
              access_token: "access",
              id_token: idToken,
              token_type: "Bearer",
              expires_in: 3600,
            }),
          )
        : realFetch(input, init),
    );

    const res = await auth.handler(
      new Request(
        `http://localhost/api/auth/callback/google?code=code&state=${state}`,
        { headers: { cookie } },
      ),
    );
    return res.headers.get("location") ?? "";
  }

  async function githubUser(email: string) {
    const ctx = await auth.$context;
    const { user } = await ctx.internalAdapter.createOAuthUser(
      { name: "", email, emailVerified: true },
      { providerId: "github", accountId: crypto.randomUUID() },
    );
    return user;
  }
  const accountsOf = (userId: string) =>
    db
      .select({ providerId: schema.account.providerId })
      .from(schema.account)
      .where(eq(schema.account.userId, userId));
  const usersWith = (email: string) =>
    db.select().from(schema.user).where(eq(schema.user.email, email));

  it("P1-9 GitHub で登録した人が、確認済みの同じメールアドレスの Google でログインすると、同じユーザーになる", async () => {
    const user = await githubUser("same@example.com");

    const location = await loginWithGoogle({
      sub: "google-1",
      email: "same@example.com",
      email_verified: true,
    });

    expect(location).toBe("/decks");
    expect(await usersWith("same@example.com")).toHaveLength(1);
    expect((await accountsOf(user.id)).map((a) => a.providerId).sort()).toEqual(
      ["github", "google"],
    );
  });

  it("P1-9 Google のメールアドレスが確認済みでなければ結び付けず、ユーザーも作らない", async () => {
    const user = await githubUser("unverified@example.com");

    const location = await loginWithGoogle({
      sub: "google-2",
      email: "unverified@example.com",
      email_verified: false,
    });

    expect(location).toContain("error=account_not_linked");
    expect(await usersWith("unverified@example.com")).toHaveLength(1);
    expect(await accountsOf(user.id)).toEqual([{ providerId: "github" }]);
  });
});

it("P1-8 他人としてログインする機能（admin プラグインの impersonate など）を持たない", () => {
  const endpoints = Object.keys(auth.api);
  expect(endpoints.filter((name) => /impersonat|admin/i.test(name))).toEqual(
    [],
  );
});
