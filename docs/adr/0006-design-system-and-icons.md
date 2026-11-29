# 0006. デザインシステムのトークンを CSS 変数にし、アイコンは lucide-react を使う

- 状態: 採用
- 日付: 2026-11-29

## 背景
デザイナーからデザインシステム（`docs/design/20261129-flashcard-design-system-v2.md`）と、デッキ一覧・デッキ詳細・モーダルの仕様（`docs/design/20261129-deck-screens-spec.md`）を受け取った。色・文字・余白・角丸はトークンの名前で指定されている。メニューやボタンにアイコンが付き、使うアイコンが 4 つから十数個に増える。

## 決定
- トークンは `src/web/style.css` の先頭に CSS 変数として置く（名前はデザインシステムに合わせ、`--bg`・`--space-16`・`--radius-md` など）。ダークテーマは `prefers-color-scheme` で上書きする。CSS のフレームワークや CSS-in-JS は入れない。
- アイコンは手書きの SVG をやめ、lucide-react を使う。デザインシステムの「24 × 24 の線の SVG、角と線端は丸める」と同じ作りで、よくメンテナンスされている。既定の大きさ 18px・線幅 2.5 は `LucideProvider`（`src/web/main.tsx`）で一度だけ指定する。
- モーダルは引き続き `<dialog>`、メニューは自前（`role="menu"`、↑↓ で移動）。部品のライブラリは入れない。

## 結果
- 見た目の値を変えるときは CSS 変数を直せば全画面に効く。
- 依存パッケージが 1 つ増える。アイコンは使うものだけがバンドルに入る。
- lucide にはブランドのロゴがないので、GitHub のロゴだけは公式の Octicons（mark-github）の SVG をそのまま埋め込む（`src/web/LoginPage.tsx`）。
