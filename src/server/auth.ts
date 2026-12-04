// ログイン（Better Auth）。設定値は起動部分（src/worker.ts）から受け取る
import { betterAuth, createLogger } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import type { Db } from "./app";
import * as schema from "./db/auth-schema";

export type AuthConfig = {
  secret: string;
  baseURL: string;
  github: { clientId: string; clientSecret: string };
  // 登録・ログインを許すメールアドレス（ログイン方法によらず同じ人を指せるようメールで判定する）
  allowedEmails: string[];
};

export function createAuth(db: Db, config: AuthConfig) {
  const validateUserInfo = allowOnly(config.allowedEmails);
  return betterAuth({
    secret: config.secret,
    baseURL: config.baseURL,
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    logger: { log: logExceptSignUpDisabled },
    hooks: { after: toSignUpConsent },
    socialProviders: {
      github: {
        ...config.github,
        // 初めての人は登録せずに戻す（受け取った情報は保存しない）。戻り先は下の hooks で同意画面にする。
        // 画面で同意を得てから requestSignUp を付けてログインし直すと登録する
        disableImplicitSignUp: true,
        // 許可リストは下の validateUserInfo でユーザーを作るときにも確かめるが、初めての人はその前に同意画面へ
        // 回るので、GitHub から戻った直後にも確かめて、許可していない人には同意画面を出さずに弾く。
        // この時点で弾く専用の口はないが、getAccountFields は GitHub から戻るたびに（ユーザーを探す前に）呼ばれ、
        // APIError の code を ?error= に付けて戻すので、ここで確かめる。保存する項目は足さない（null）
        getAccountFields: (_tokens, userInfo) => {
          const rejected = validateUserInfo({ user: userInfo });
          if (rejected)
            throw new APIError("FORBIDDEN", {
              code: rejected.error,
              message: rejected.errorDescription,
            });
          return null;
        },
      },
    },
    // 保存するのはログインに要るものだけにする（ADR 0013）。GitHub の名前とアイコン、GitHub の API を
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
      validateUserInfo,
      // アカウントの削除（ADR 0014）。ログインから 1 日（freshAge の既定）を過ぎたセッションでは
      // SESSION_EXPIRED で断るので、画面でログインし直してもらう。デッキとカードは
      // 外部キーの cascade で一緒に消える
      deleteUser: { enabled: true },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

// 初めての人を登録せずに戻すとき、Better Auth はログインの失敗として errorCallbackURL に
// ?error=signup_disabled を付けて戻す。失敗ではないので、そのリダイレクトを同意画面（/signup）へ差し替える
const toSignUpConsent = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== "/callback/:id") return;
  const returned = ctx.context.returned;
  if (!isAPIError(returned)) return;
  const location = new Headers(returned.headers).get("location");
  if (
    location &&
    new URL(location, "http://localhost").searchParams.get("error") ===
      "signup_disabled"
  )
    throw ctx.redirect("/signup");
});

// 初めての人を登録せずに戻すのは意図した動き（disableImplicitSignUp）だが、Better Auth は
// そのたびに "signup_disabled" をエラーとして記録するので、それだけ捨てて残りは既定の出力に任せる
const defaultLogger = createLogger();
function logExceptSignUpDisabled(
  level: "debug" | "info" | "warn" | "error",
  message: string,
  ...args: unknown[]
) {
  if (level === "error" && message === "signup_disabled") return;
  defaultLogger[level](message, ...args);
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

// Better Auth の user.validateUserInfo に渡す許可リスト。登録・ログイン方法の追加・
// GitHub での再ログインのたびに呼ばれる。弾くと画面へ ?error=not_allowed 付きで戻る
export function allowOnly(emails: string[]) {
  const allowed = new Set(emails.map((e) => e.toLowerCase()));
  return ({
    user,
  }: {
    user: { email?: string | null; emailVerified?: boolean };
  }) => {
    if (
      user.emailVerified &&
      user.email &&
      allowed.has(user.email.toLowerCase())
    )
      return;
    return {
      error: "not_allowed",
      errorDescription: "このアカウントは登録が許可されていません",
    };
  };
}
