import { describe, expect, it } from "vitest";
import { allowOnly } from "./auth";

describe("許可リスト", () => {
  const validate = allowOnly(["Me@example.com"]);

  it("許可したメールなら通す（大文字小文字は区別しない）", () => {
    expect(
      validate({ user: { email: "me@EXAMPLE.com", emailVerified: true } }),
    ).toBeUndefined();
  });

  it("許可していないメールは弾く", () => {
    expect(
      validate({ user: { email: "other@example.com", emailVerified: true } }),
    ).toMatchObject({ error: "not_allowed" });
  });

  it("確認されていないメールは許可していても弾く", () => {
    expect(
      validate({ user: { email: "me@example.com", emailVerified: false } }),
    ).toMatchObject({ error: "not_allowed" });
  });
});
