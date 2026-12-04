# 0009. カラーテーマを選べるようにし、色は light-dark() と color-scheme で切り替える

- 状態: 採用（選ぶ場所は [0015](0015-settings-page.md) で設定画面に変更）
- 日付: 2026-12-01

## 背景
これまでダークテーマはシステムの設定（`prefers-color-scheme`）に従うだけだった（ADR 0006）。アプリの中で「システムに合わせる」「ライト」「ダーク」を選べるようにしたい。

## 決定
- 選んだテーマは端末ごとに localStorage の `soraca:theme`（`"light"` か `"dark"`。システムに合わせるときは消す）に置く。アカウントには保存しない。ログイン前の画面やゲストにも同じテーマを効かせられ、出題設定（`soraca:prefs`）と同じ扱いになる。
- 画面には `<html data-theme="light|dark">` で伝え、CSS は `:root[data-theme]` の `color-scheme` だけを変える。色のトークンは `light-dark(ライト, ダーク)` で 1 行に書く（`prefers-color-scheme` の上書きの塊はやめる）。`color-scheme` に従うので、スクロールバーやフォーム部品の色もそろう。
- 読み込み直後にシステムのテーマで一瞬描かれるのを防ぐため、`index.html` の `<head>` にある小さなスクリプトで描く前に `data-theme` を付ける（next-themes や MDN と同じやり方）。切り替えは `src/web/theme.ts`。
- 選ぶ場所はヘッダーの「…」メニュー（`menuitemradio` の 3 択）。

## 選ばなかったもの
- `prefers-color-scheme` のメディアクエリと `[data-theme=dark]` の両方にダークの値を書く: 同じ値を 2 か所に持つことになる。
- サーバー（ユーザーの設定）に保存: 端末をまたいで同じになるが、ログイン前やゲストには効かず、最初の描画にも間に合わない。

## 結果
- `light-dark()` に対応したブラウザ（Chrome 123・Safari 17.5・Firefox 120 以降）が要る。
- テーマは端末ごと。別の端末では選び直す。
