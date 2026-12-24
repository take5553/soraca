// ビルドの後に成果物を確かめる（docs/guarantees.md の P1・P2）。
//   node scripts/check-dist.mjs main   … 本体の dist/ に管理画面のコードが入っていない（P1-4）、
//                                        画面のファイルを他のサイトに埋め込ませない（P2-5）
//   node scripts/check-dist.mjs admin  … 管理画面の Worker に Access の JWT の確認が入っている（P1-5）
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// 管理画面のコードにしかない文字列（画面の見出しと、Access の JWT のヘッダー名）
const ADMIN_MARKERS = ["Soraca Admin", "cf-access-jwt-assertion"];

const files = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name));

const fail = (message) => {
  console.error(`check-dist: ${message}`);
  process.exit(1);
};

const target = process.argv[2];
if (target === "main") {
  for (const file of files("dist")) {
    const text = readFileSync(file, "utf8");
    const found = ADMIN_MARKERS.find((m) => text.includes(m));
    if (found)
      fail(`P1-4 本体の成果物 ${file} に管理画面のコード（"${found}"）がある`);
  }
  // _headers のすべてのパス（/*）に X-Frame-Options: DENY がある
  const headers = readFileSync("dist/client/_headers", "utf8");
  if (!/^\/\*\n(?:[ \t]+.*\n)*?[ \t]+X-Frame-Options: DENY$/m.test(headers))
    fail(
      "P2-5 本体の dist/client/_headers の /* に X-Frame-Options: DENY がない",
    );
} else if (target === "admin") {
  const worker = files("admin/dist/soraca_admin").filter((f) =>
    f.endsWith(".js"),
  );
  if (
    !worker.some((f) =>
      readFileSync(f, "utf8").includes("cf-access-jwt-assertion"),
    )
  )
    fail("P1-5 管理画面の Worker に Access の JWT の確認がない");
} else {
  fail("引数に main か admin を渡してください");
}
