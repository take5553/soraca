// P2-5 本体と管理画面は、他のサイトに埋め込ませない（docs/guarantees.md）。本体は scripts/check-dist.mjs main で確かめる
// P2-6 管理画面は、他のサイトから送られた変更を受け付けない
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { describe, expect, it } from "vitest";
import { user } from "../../src/server/db/auth-schema";
import worker from "./worker";

// 画面のファイルを返す ASSETS の代わり
const bindings = {
  ...env,
  ASSETS: {
    fetch: async () =>
      new Response("<!doctype html>", {
        headers: { "content-type": "text/html" },
      }),
  },
} as unknown as Env;

const db = drizzle(env.DB);
const ORIGIN = "http://localhost";

// 同意済みで、削除をまだ知らせていないユーザー
async function consentedUser() {
  const id = crypto.randomUUID();
  await db.insert(user).values({
    id,
    name: "",
    email: `${id}@example.com`,
    emailVerified: true,
    consentedAt: new Date(),
  });
  return id;
}

const notifiedAt = async (id: string) =>
  (await db.select().from(user).where(eq(user.id, id)))[0].deletionNotifiedAt;

describe("管理画面の Worker", () => {
  it.each([
    ["画面", "/"],
    ["API", "/api/users"],
  ])("P2-5 %sの応答に X-Frame-Options: DENY が付く", async (_, path) => {
    const res = await worker.request(path, {}, bindings);
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
  });

  it.each<[string, Record<string, string>]>([
    ["Origin が他のサイト", { origin: "https://evil.example" }],
    ["Sec-Fetch-Site が cross-site", { "sec-fetch-site": "cross-site" }],
    ["Sec-Fetch-Site が same-site", { "sec-fetch-site": "same-site" }],
    ["Origin も Sec-Fetch-Site もない", {}],
  ])(
    "P2-6 %sの本文のない POST は 403 になり、削除の通知が記録されない",
    async (_, headers) => {
      const id = await consentedUser();
      const res = await worker.request(
        `${ORIGIN}/api/users/${id}/notice`,
        { method: "POST", headers },
        bindings,
      );
      expect(res.status).toBe(403);
      expect(await notifiedAt(id)).toBeNull();
    },
  );

  it.each<[string, Record<string, string>]>([
    ["Origin が同じ", { origin: ORIGIN }],
    ["Sec-Fetch-Site が same-origin", { "sec-fetch-site": "same-origin" }],
  ])("P2-6 %sなら削除の通知を記録できる", async (_, headers) => {
    const id = await consentedUser();
    const res = await worker.request(
      `${ORIGIN}/api/users/${id}/notice`,
      { method: "POST", headers },
      bindings,
    );
    expect(res.status).toBe(204);
    expect(await notifiedAt(id)).not.toBeNull();
  });
});
