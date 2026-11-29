import { zValidator } from "@hono/zod-validator";
import type { ZodType } from "zod";

// JSON の本文を検証する。不正なら 400 と最初のエラーの文言を返す
export const json = <T extends ZodType>(schema: T) =>
  zValidator("json", schema, (result, c) => {
    if (!result.success)
      return c.json({ error: result.error.issues[0].message }, 400);
  });
