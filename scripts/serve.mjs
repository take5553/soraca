// 依存なしの小さな静的ファイルサーバー（ES Modules は file:// では動かないため）
// 使い方: node scripts/serve.mjs   環境変数 PORT（既定 8000）/ HOST（既定 127.0.0.1）
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const port = Number(process.env.PORT ?? 8000);
const host = process.env.HOST ?? "127.0.0.1";
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};
// 公開するのは index.html と src/ だけ
const allowed = (p) => p === "/index.html" || p.startsWith("/src/");

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  let path = normalize(decodeURIComponent(url.pathname));
  if (path === "/") path = "/index.html";
  if (!allowed(path)) {
    res.writeHead(404).end("Not Found");
    return;
  }
  try {
    const body = await readFile(join(root, path));
    res.writeHead(200, {
      "Content-Type": types[extname(path)] ?? "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(body);
  } catch {
    res.writeHead(404).end("Not Found");
  }
}).listen(port, host, () => {
  console.log(
    `暗記カード: http://${host === "0.0.0.0" ? "localhost" : host}:${port}/`,
  );
});
