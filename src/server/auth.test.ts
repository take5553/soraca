import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { describe, expect, it } from "vitest";
import { allowOnly, createAuth } from "./auth";
import * as schema from "./db/auth-schema";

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

describe("ログインで保存しないもの", () => {
  it("名前・アイコン・トークンは作るときも更新するときも保存しない", async () => {
    const db = drizzle(env.DB);
    const auth = createAuth(db, {
      secret: "test-secret-test-secret-test-secret",
      baseURL: "http://localhost",
      github: { clientId: "id", clientSecret: "secret" },
      allowedEmails: [],
    });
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
