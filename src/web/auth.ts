import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { Auth } from "../server/auth";

// API と同じオリジンの /api/auth を使う。セッションのユーザーには、サーバーで足した項目（同意した日時）も載る
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<Auth>()],
});
