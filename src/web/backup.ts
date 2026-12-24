// バックアップの書き出し（ダウンロード）と読み込み（今のデータをすべて置き換える）、形式の仕様のダウンロード
import { upgradeBackup } from "../shared/backup-upgrade";
import { backupSchema, backupSchemaPath } from "../shared/schema";
import { call, client } from "./api";

export async function exportBackup() {
  const backup = await call(client.backup.$get());
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `soraca-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

// 形式の仕様（JSON Schema）をダウンロードする。他のアプリとの変換を AI に頼むとき、データと一緒に渡してもらう
export function downloadBackupSchema() {
  const a = document.createElement("a");
  a.href = backupSchemaPath;
  a.download = "soraca-backup.schema.json";
  a.click();
}

// 確認でキャンセルしたら false。読めない・保存できないときは投げる。
// 古い version のファイルは今の version に変換して読み込み、そのことを確認の文に書く
export async function importBackup(file: File) {
  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch {
    throw new Error("JSON ではありません");
  }
  const upgraded = upgradeBackup(json);
  const parsed = backupSchema.safeParse(upgraded.json);
  if (!parsed.success)
    throw new Error(
      `Soraca のバックアップ形式ではありません（${parsed.error.issues[0].message}）`,
    );
  const { decks, cards, version } = parsed.data;
  const note =
    upgraded.from === null
      ? ""
      : `このファイルは古い形式（version ${upgraded.from}）なので、今の形式（version ${version}）に変換して読み込みます（ファイルは変えません）。\n`;
  if (
    !confirm(
      `${note}${decks.length}デッキ・${cards.length}枚を読み込みます。\n今のデータはすべて置き換えられます。よろしいですか？`,
    )
  )
    return false;
  await call(client.backup.$put({ json: parsed.data }));
  return true;
}
