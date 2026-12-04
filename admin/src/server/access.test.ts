// P2-3 管理画面は、Cloudflare Access の JWT がなければ応答しない（docs/guarantees.md）
import { Hono } from "hono";
import { sign } from "hono/jwt";
import type { HonoJsonWebKey } from "hono/utils/jwt/jws";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type AccessBindings, requireAccess } from "./access";

const team = "https://soraca-test.cloudflareaccess.com";
const aud = "test-aud";
const env: AccessBindings = { ACCESS_TEAM_DOMAIN: team, ACCESS_AUD: aud };

const newKey = async (kid: string) => {
  const pair = (await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const jwk = async (k: CryptoKey): Promise<HonoJsonWebKey> => ({
    ...((await crypto.subtle.exportKey("jwk", k)) as HonoJsonWebKey),
    kid,
    alg: "RS256",
  });
  return {
    public: await jwk(pair.publicKey),
    private: await jwk(pair.privateKey),
  };
};
// Access の公開鍵（チームドメインの /cdn-cgi/access/certs）
const access = await newKey("access");
const other = await newKey("other");

const app = new Hono<{ Bindings: AccessBindings }>()
  .use(requireAccess)
  .get("/api/users", (c) => c.json([]));

const now = () => Math.floor(Date.now() / 1000);
const token = (
  claims: Record<string, unknown> = {},
  key: HonoJsonWebKey = access.private,
) =>
  sign(
    {
      iss: team,
      aud: [aud],
      email: "me@example.com",
      iat: now(),
      exp: now() + 60,
      ...claims,
    },
    key,
  );

const request = (jwt?: string, e: AccessBindings = env) =>
  app.request(
    "/api/users",
    { headers: jwt ? { "cf-access-jwt-assertion": jwt } : {} },
    e,
  );

describe("P2-3 Cloudflare Access の JWT", () => {
  afterEach(() => vi.restoreAllMocks());
  const certs = vi.fn();
  const serveCerts = () =>
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      certs(String(input));
      return Response.json({ keys: [access.public] });
    });

  it("正しい JWT なら通す（公開鍵はチームドメインから取る）", async () => {
    serveCerts();
    const res = await request(await token());
    expect(res.status).toBe(200);
    expect(certs).toHaveBeenCalledWith(`${team}/cdn-cgi/access/certs`);
  });

  it("JWT がなければ 403", async () => {
    serveCerts();
    expect((await request()).status).toBe(403);
  });

  it("署名・発行元・AUD・期限のどれかが違えば 403", async () => {
    serveCerts();
    const bad = [
      await token({}, { ...other.private, kid: "access" }),
      await token({}, other.private),
      await token({ iss: "https://evil.cloudflareaccess.com" }),
      await token({ aud: ["other-aud"] }),
      await token({ iat: now() - 120, exp: now() - 60 }),
      "not-a-jwt",
    ];
    for (const jwt of bad) expect((await request(jwt)).status).toBe(403);
  });

  it("チームドメインか AUD が空なら、どんな JWT でも 403", async () => {
    serveCerts();
    const jwt = await token({ iss: "", aud: [""] });
    expect(
      (await request(jwt, { ...env, ACCESS_TEAM_DOMAIN: "" })).status,
    ).toBe(403);
    expect((await request(jwt, { ...env, ACCESS_AUD: "" })).status).toBe(403);
  });

  it("公開鍵を取れなければ 403", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("", { status: 500 }),
    );
    expect((await request(await token())).status).toBe(403);
  });
});
