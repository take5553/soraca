# データ保存・バックアップ

**互換性を壊さないこと。** 既存の DB とバックアップ JSON は、今後のバージョンでも読めなければならない。変更したら `test/store.test.js` / `test/db.test.js` を足す。

## 保存先

- サーバー（`scripts/serve.mjs`）の SQLite ファイル `data/anki3.db`（環境変数 `DB_PATH` で変更可）に保存する（[ADR 0004](../adr/0004-server-side-sqlite.md)）。実装は `scripts/db.mjs`。
- API は `/api/data` の 1 つだけ。Host が `localhost` か IP アドレスでなければ 403（DNS リバインディング対策）。
  - `GET` — 全データを下の「形式」の JSON で返す。
  - `PUT`（`Content-Type: application/json`）— 全データを置き換える。`validate` を通し、エラーなら 400 `{ "error": "…" }` を返して DB は変えない。
- テーブル `decks(pos, id, name, created_at)` / `cards(pos, id, deck_id, front, back, created_at, learned)`。`pos` は配列の順番、`learned` は 0/1。
- ブラウザは起動時に全データを読み、変更のたびにすぐ全データを送る。送信は順番どおりに 1 件ずつ行う。
- 起動時に読み込めなければ（サーバー停止など）画面にエラーを出して止まる（空データで上書きしないため）。保存に失敗したらアラートを出す。
- タブが再び表示されたら（`visibilitychange`）読み直して再描画する（別タブ・別端末の変更を拾う）。ただし学習中・モーダル表示中は読み直さない。
- 旧版の localStorage（キー `anki3:v1`）のデータは読まない。
- 出題設定（[study.md](study.md)）は端末ごとの設定として localStorage のキー `anki3:prefs` に `{ "scope": "unlearned" | "all", "order": "added" | "shuffle" }` で保存する。バックアップには含めない。読めない・値が不正なら初期値を使う。

## 形式

```json
{
  "version": 2,
  "decks": [{ "id": "…", "name": "…", "createdAt": 0 }],
  "cards": [{
    "id": "…", "deckId": "…", "front": "…", "back": "…", "createdAt": 0, "learned": false
  }]
}
```

- `createdAt` はミリ秒時刻。`learned` は暗記済みかどうか（自己判断）。
- version 1（SRS 時代）の `srs` 項目は読み込み時に捨て、`learned = false` として扱う（[ADR 0003](../adr/0003-drop-srs.md)）。
- ID は「現在時刻の 36 進 + 乱数」。`crypto.randomUUID` は LAN の IP（非 HTTPS）では使えないため使わない。

## 読み込み時の検証 `validate`

サーバーからの読み込み、サーバーでの保存、バックアップからの復元のすべてで通す。

- `decks` と `cards` が配列でなければエラー。
- デッキは `id`・`name` が文字列でなければエラー。
- カードは `front`・`back` が文字列でなければエラー。
- 存在しないデッキに属するカードは捨てる。
- 足りない値は補う: カード `id` → 新規発行、`createdAt` → 現在時刻、`learned` → 真偽値でなければ `false`。
- 上記以外の項目は落とす。

## バックアップを保存

- 一覧画面のボタンから、全データを整形した JSON でダウンロードする。
- ファイル名 `anki3-backup-YYYY-MM-DD.json`（日付は UTC）。

## バックアップから復元

- JSON ファイルを選ぶ → 検証 → 「N デッキ・M 枚」を示して確認 → **今のデータをすべて置き換える**（マージしない）。
- 読めなければ理由をアラートで出し、今のデータは変えない。
