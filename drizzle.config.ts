import { defineConfig } from "drizzle-kit";

// マイグレーションの SQL を drizzle/ に作る（npm run db:generate）。
// 適用は wrangler（npm run db:migrate）が行うので、ここに DB の接続先は書かない
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/server/db",
  out: "./drizzle",
});
