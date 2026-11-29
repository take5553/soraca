// 依存なしの小さなサーバー。静的ファイルの配信と、データの読み書き API（/api/data → SQLite）
// 使い方: node scripts/serve.mjs
//   環境変数 PORT（既定 8000）/ HOST（既定 127.0.0.1）/ DB_PATH（既定 data/anki3.db）
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { openDb } from "./db.mjs";

const root = resolve(import.meta.dirname, "..");
const port = Number(process.env.PORT ?? 8000);
const host = process.env.HOST ?? "127.0.0.1";
const dbPath = resolve(root, process.env.DB_PATH ?? "data/anki3.db");
const db = openDb(dbPath);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};
// 公開するのは legacy.html と src/ だけ（作り直し中は新アプリの index.html と分ける）
const allowed = (p) => p === "/legacy.html" || p.startsWith("/src/");

// DNS リバインディング対策: Host が localhost か IP アドレスのときだけ API を受け付ける
const hostOk = (h = "") => {
  const name = h.replace(/:\d+$/, "");
  return (
    name === "localhost" ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(name) ||
    name.startsWith("[")
  );
};

// GET で全データを返し、PUT で全データを置き換える。
// PUT は Content-Type: application/json に限る（他サイトからの書き込みはプリフライトで止まる）
async function api(req, res) {
  const send = (status, obj) => {
    res.writeHead(status, {
      "Content-Type": types[".json"],
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(obj));
  };
  if (!hostOk(req.headers.host)) return send(403, { error: "Forbidden" });
  if (req.method === "GET") return send(200, db.load());
  if (
    req.method !== "PUT" ||
    !req.headers["content-type"]?.startsWith("application/json")
  ) {
    return send(405, { error: "Method Not Allowed" });
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try {
    db.save(JSON.parse(Buffer.concat(chunks).toString()));
    send(200, { ok: true });
  } catch (e) {
    send(400, { error: e.message });
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/data") return api(req, res);
  let path = normalize(decodeURIComponent(url.pathname));
  if (path === "/") path = "/legacy.html";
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
  console.log(`データ: ${dbPath}`);
});
