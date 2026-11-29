import { createAuthClient } from "better-auth/react";

// API と同じオリジンの /api/auth を使う
export const authClient = createAuthClient();
