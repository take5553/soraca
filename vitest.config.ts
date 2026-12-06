import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// API のテストは Workers の実行環境で動かす。D1 にはテストの最初にマイグレーションを当てる（src/server/test-setup.ts）。
// 画面のテストはブラウザの代わりに jsdom で動かす
export default defineConfig(async () => {
  const migrations = await readD1Migrations("./drizzle");
  return {
    test: {
      projects: [
        {
          plugins: [
            cloudflareTest({
              wrangler: { configPath: "./wrangler.jsonc" },
              miniflare: { bindings: { TEST_MIGRATIONS: migrations } },
            }),
          ],
          test: {
            name: "worker",
            include: ["src/server/**/*.test.ts", "admin/src/**/*.test.ts"],
            setupFiles: ["./src/server/test-setup.ts"],
          },
        },
        {
          test: {
            name: "web",
            include: ["src/web/**/*.test.{ts,tsx}"],
            environment: "jsdom",
          },
        },
      ],
    },
  };
});
