// 同意画面（src/web/SignUpPage.tsx）の API（ADR 0013）。同意したら日時を入れ、同意しなければユーザーを消す。
// どちらも同意していないユーザーにだけ効く（同意したユーザーのデータを、ここから消すことはない）
import { and, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import type { DataEnv } from "./app";
import { user } from "./db/auth-schema";

const unconsented = (id: string) =>
  and(eq(user.id, id), isNull(user.consentedAt));

export const consentApi = new Hono<DataEnv>()
  .post("/", async (c) => {
    await c.var.db
      .update(user)
      .set({ consentedAt: new Date() })
      .where(unconsented(c.var.userId));
    return c.body(null, 204);
  })
  // ユーザーを消すと、ログイン方法とセッションも外部キーの cascade で消える（デッキとカードはまだない）
  .post("/decline", async (c) => {
    await c.var.db.delete(user).where(unconsented(c.var.userId));
    return c.body(null, 204);
  });
