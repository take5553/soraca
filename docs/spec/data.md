# データ保存・バックアップ

**互換性を壊さないこと。** 既存の localStorage とバックアップ JSON は、今後のバージョンでも読めなければならない。学習履歴を消す変更はしない。変更したら `test/store.test.js` を足す。

## 保存先

- localStorage のキー `anki3:v1` に JSON で保存する（そのブラウザの中だけ）。
- 変更のたびにすぐ保存する。
- 読み込みに失敗したら（壊れた JSON など）コンソールにエラーを出し、空データで始める。
- 別タブで変更されたら読み直して再描画する。ただし学習中は読み直さない。

## 形式

```json
{
  "version": 1,
  "decks": [{ "id": "…", "name": "…", "createdAt": 0 }],
  "cards": [{
    "id": "…", "deckId": "…", "front": "…", "back": "…", "createdAt": 0,
    "srs": { "reps": 0, "lapses": 0, "interval": 0, "ease": 2.5, "due": 0, "lastReviewed": 0 }
  }]
}
```

- `createdAt`・`due`・`lastReviewed` はミリ秒時刻。`srs` の詳細は [srs.md](srs.md)。
- ID は「現在時刻の 36 進 + 乱数」。`crypto.randomUUID` は LAN の IP（非 HTTPS）では使えないため使わない。

## 読み込み時の検証 `validate`

localStorage からの読み込みと、バックアップからの復元の両方で通す。

- `decks` と `cards` が配列でなければエラー。
- デッキは `id`・`name` が文字列でなければエラー。
- カードは `front`・`back` が文字列でなければエラー。
- 存在しないデッキに属するカードは捨てる。
- 足りない値は補う: カード `id` → 新規発行、`createdAt` → 現在時刻、`srs` → 初期値で不足分を埋める。
- 上記以外の項目は落とす。

## バックアップを保存

- 一覧画面のボタンから、全データを整形した JSON でダウンロードする。
- ファイル名 `anki3-backup-YYYY-MM-DD.json`（日付は UTC）。

## バックアップから復元

- JSON ファイルを選ぶ → 検証 → 「N デッキ・M 枚」を示して確認 → **今のデータをすべて置き換える**（マージしない）。
- 読めなければ理由をアラートで出し、今のデータは変えない。
