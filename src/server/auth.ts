// ログイン（Better Auth）。設定値は起動部分（src/worker.ts）から受け取る
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import type { Db } from "./app";
import * as schema from "./db/auth-schema";

export type AuthConfig = {
  secret: string;
  baseURL: string;
  github: { clientId: string; clientSecret: string };
  google: { clientId: string; clientSecret: string };
};

export function createAuth(db: Db, config: AuthConfig) {
  return betterAuth({
    secret: config.secret,
    baseURL: config.baseURL,
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    socialProviders: {
      // 誰でも登録できる（ADR 0020）。初めてログインした人はユーザーが作られ、同意するまでは
      // 同意画面に閉じ込める（下の consentedAt）
      github: config.github,
      // 同じメールアドレスのユーザーがいれば、そのユーザーにログイン方法を結び付ける（ADR 0021。
      // Better Auth の既定。両方のサービスでメールアドレスが確認済みのときだけ）。
      // select_account で、毎回どの Google アカウントで入るか選んでもらう
      google: { ...config.google, prompt: "select_account" },
    },
    // 保存するのはログインに要るものだけにする（ADR 0013）。GitHub・Google の名前とアイコン、それぞれの API を
    // 呼ぶためのトークンは使わないので、書き込む前に取り除く。列は Better Auth が起動時に
    // スキーマを確かめるので残し、空のままにする（名前は必須の列なので空文字）
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({
            data: { ...user, ...withoutProfile, name: "" },
          }),
        },
        update: {
          before: async (user) => ({ data: { ...user, ...withoutProfile } }),
        },
      },
      // 最後に使った日時（ADR 0017）。長く使われていないアカウントの削除（管理画面）は、これで決める。
      // セッションはログインで作られ、使っている間は延長（updateAge の既定で 1 日に 1 回）で更新されるので、
      // ログインし直さずに使い続けている人も記録できる
      // IP アドレスとブラウザの種類（User-Agent）は使わないので、セッションにも保存しない（プライバシーポリシー）
      session: {
        create: {
          before: async (session) => ({
            data: { ...session, ipAddress: undefined, userAgent: undefined },
          }),
          after: (session) => touch(db, session.userId),
        },
        update: { after: (session) => touch(db, session.userId) },
      },
      account: {
        create: {
          before: async (account) => ({
            data: { ...account, ...withoutTokens },
          }),
        },
        update: {
          before: async (account) => ({
            data: { ...account, ...withoutTokens },
          }),
        },
      },
    },
    user: {
      // 同意した日時（ADR 0013）。空の間は同意画面に閉じ込め、データの API は弾く（src/server/app.ts）。
      // 書くのは同意の API（src/server/consent.ts）だけで、Better Auth の登録・更新の口からは送れない（input: false）
      additionalFields: {
        consentedAt: { type: "date", required: false, input: false },
      },
      // アカウントの削除（ADR 0014）。ログインから 1 日（freshAge の既定）を過ぎたセッションでは
      // SESSION_EXPIRED で断るので、画面でログインし直してもらう。デッキとカードは
      // 外部キーの cascade で一緒に消える
      deleteUser: { enabled: true },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

async function touch(db: Db, userId: string) {
  await db
    .update(schema.user)
    .set({ lastActiveAt: new Date() })
    .where(eq(schema.user.id, userId));
}

// 書き込む値から取り除く項目（undefined にした項目は Better Auth が書かない）
const withoutProfile = { name: undefined, image: undefined };
const withoutTokens = {
  accessToken: undefined,
  refreshToken: undefined,
  idToken: undefined,
  accessTokenExpiresAt: undefined,
  refreshTokenExpiresAt: undefined,
  scope: undefined,
};
