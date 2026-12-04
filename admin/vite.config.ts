import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// 管理画面（make dev-admin・make deploy-admin）。成果物は admin/dist に出る
export default defineConfig({
  root: import.meta.dirname,
  server: { port: 5174 },
  plugins: [
    react(),
    // ローカルの D1 は本体（ルートの .wrangler/state）と共有する
    cloudflare({ persistState: { path: "../.wrangler/state" } }),
  ],
});
