// P1-5 Cloudflare Access の JWT を確かめる（docs/guarantees.md）。Access は通したリクエストに
// Cf-Access-Jwt-Assertion ヘッダーで署名付きの JWT を付ける。Access の設定を誤ったり外したりしても
// 開かないよう、Worker の中でも署名・発行元（チームドメイン）・AUD タグ・期限を確かめる（Cloudflare の推奨）
import { createMiddleware } from "hono/factory";
import { verifyWithJwks } from "hono/jwt";

export type AccessBindings = { ACCESS_TEAM_DOMAIN: string; ACCESS_AUD: string };

export const requireAccess = createMiddleware<{ Bindings: AccessBindings }>(
  async (c, next) => {
    const token = c.req.header("cf-access-jwt-assertion");
    const team = c.env.ACCESS_TEAM_DOMAIN;
    const aud = c.env.ACCESS_AUD;
    // 値が空だと verifyWithJwks は発行元や AUD を確かめないので、先に断る
    if (!token || !team || !aud) return c.text("Forbidden", 403);
    try {
      await verifyWithJwks(token, {
        jwks_uri: `${team}/cdn-cgi/access/certs`,
        allowedAlgorithms: ["RS256"],
        verification: { iss: team, aud },
      });
    } catch {
      return c.text("Forbidden", 403);
    }
    await next();
  },
);
