// 同意する前と後でできること（ADR 0013）。Better Auth の本物のセッションで API を呼ぶ
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { account, session } from "./db/auth-schema";
import { db, login } from "./test-login";

describe("同意", () => {
  it("同意する前はデータの API を弾き、同意すると日時が入って使える", async () => {
    const me = await login(null);
    expect((await me.request("/api/decks")).status).toBe(403);
    expect((await me.request("/api/decks", "POST", { name: "d" })).status).toBe(
      403,
    );
    expect((await me.request("/api/backup")).status).toBe(403);

    expect((await me.request("/api/consent", "POST")).status).toBe(204);
    expect((await me.find())?.consentedAt).toBeInstanceOf(Date);
    expect((await me.request("/api/decks")).status).toBe(200);
  });

  it("同意しないと、ユーザーもログイン方法もセッションも消える", async () => {
    const me = await login(null);
    expect((await me.request("/api/consent/decline", "POST")).status).toBe(204);
    expect(await me.find()).toBeUndefined();
    expect(
      await db.select().from(account).where(eq(account.userId, me.id)),
    ).toEqual([]);
    expect(
      await db.select().from(session).where(eq(session.userId, me.id)),
    ).toEqual([]);
  });

  it("同意したユーザーは、同意しない API を呼んでも消えず、同意の日時も変わらない", async () => {
    const at = new Date(2026, 0, 1);
    const me = await login(at);
    await me.request("/api/decks", "POST", { name: "d" });
    await me.request("/api/consent/decline", "POST");
    await me.request("/api/consent", "POST");
    expect((await me.find())?.consentedAt).toEqual(at);
    expect(await (await me.request("/api/decks")).json()).toHaveLength(1);
  });

  it("同意の日時は Better Auth のユーザー更新の口から入れられない", async () => {
    const me = await login(null);
    const res = await me.request("/api/auth/update-user", "POST", {
      consentedAt: new Date().toISOString(),
    });
    expect(res.status).toBe(400);
    expect((await me.find())?.consentedAt).toBeNull();
  });
});
