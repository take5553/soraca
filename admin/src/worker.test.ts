// P2-5 本体と管理画面は、他のサイトに埋め込ませない（docs/guarantees.md）。本体は scripts/check-dist.mjs main で確かめる
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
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

describe("管理画面の Worker", () => {
  it.each([
    ["画面", "/"],
    ["API", "/api/users"],
  ])("%sの応答に X-Frame-Options: DENY が付く", async (_, path) => {
    const res = await worker.request(path, {}, bindings);
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
  });
});
