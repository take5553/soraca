# 仕様（目次）

現在の実装の振る舞いを機能ごとにまとめたもの。必要な機能のファイルだけ読めばよいように分けている。実装を変えたら該当ファイルも直す。

| ファイル | 内容 | 主な実装 |
| --- | --- | --- |
| [decks.md](decks.md) | デッキ一覧・作成・名前変更・削除 | `src/web/DeckList.tsx`, `src/server/decks.ts` |
| [cards.md](cards.md) | カードの追加・編集（モーダル）・削除・一覧 | `src/web/DeckPage.tsx`, `src/web/CardDialog.tsx`, `src/server/cards.ts` |
| [study.md](study.md) | 出題設定・学習セッション・キー操作 | `src/web/StudyDialog.tsx`, `src/web/StudyPage.tsx`, `src/web/study.ts` |
| [data.md](data.md) | ログイン・保存先・API・バックアップ／復元 | `src/server/`, `src/shared/schema.ts`, `src/web/backup.ts` |

## 画面とルーティング

URL のパスで画面を切り替える（React Router。`src/web/App.tsx`）。

| パス | 画面 | 仕様 |
| --- | --- | --- |
| `/` | トップページ（LP） | 下記 |
| `/login` | ログイン | [data.md](data.md) |
| `/guest` | ゲストを始めて `/decks` へ | [data.md](data.md) |
| `/decks` | デッキ一覧 | [decks.md](decks.md) |
| `/decks/<id>` | カード管理 | [cards.md](cards.md) |
| `/decks/<id>/study` | 学習 | [study.md](study.md) |

- `/`・`/login`・`/guest` はログインなしで開ける。それ以外のパスはログインもゲスト（[data.md](data.md) の「ゲスト」）もしていなければ `/login` へ移す。
- 不明なパスや存在しない（自分のものでない）デッキ ID は `/decks` に戻す。
- トップページ（`src/web/LandingPage.tsx`・`LandingPage.css`）の構成：ヘッダー（ページ内リンク「特長」「使いみち」「使い方」はスマホでは隠す）・ファーストビュー（学習画面の見本。PC は画面とスマホを重ね、幅 960px 以下はスマホだけ）・特長・使いみち・使い方・最後の呼びかけ・フッター（© 2026 HAI Technology）。「はじめる」は `/decks` へ（ログインしていなければそこから `/login` へ）。ファーストビューに「ゲストで試す」（`/guest` へ）。ログインの状態は確かめないので、すぐに出る。

## 見た目

デザインシステムは `docs/design/20261129-flashcard-design-system-v2.md`、デッキ一覧・デッキ詳細・モーダルのデザインは `docs/design/20261129-deck-screens-spec.md`。色・文字・余白・角丸などのトークンは `src/web/style.css` の先頭に CSS 変数で置く。アイコンは lucide-react（既定で 18px・線幅 2.5。`src/web/main.tsx`）。

デッキ一覧・デッキ詳細は共通の枠（`src/web/App.tsx` の `PageLayout`）で、上部にヘッダー（左にアイコンとアプリ名（押すと `/decks` へ）、右に未送信の件数（あれば。[data.md](data.md) の「未送信」）と「…」メニュー：バックアップを保存（JSON）・バックアップから元に戻す・テーマ・キー操作（[study.md](study.md)）・ログアウト・アカウントを削除（[data.md](data.md)））。ゲストのときは、アプリ名の横に「ゲスト（タブを閉じると消えます）」（狭い画面では「ゲスト」だけ）を出し、メニューはテーマ・キー操作・「ゲストを終了」だけにする。学習画面はヘッダーなしの全画面。

- テーマ（ライト／ダーク）は「…」メニューの「テーマ」で「システムに合わせる」（初期値）・「ライト」・「ダーク」から選ぶ（選んでいるものに ✓）。全画面に効く。端末ごとに localStorage の `soraca:theme` に保存する（[data.md](data.md)）。保存したテーマは描く前に反映する（`index.html`。切り替えは `src/web/theme.ts`）。
- 読み込み中は「読み込み中…」と行の形の仮の枠を 3 つ出す。読み込めなければ理由と「再読み込み」ボタンを出す。
- 削除の確認（アカウントの削除も）・デッキ名の入力・カードの入力・学習の設定・キー操作は `<dialog>` のモーダル（`src/web/Modal.tsx`）。Ctrl/⌘ + Enter で確定できるモーダルには、PC だけ左下に案内を出す。閉じたら、開く前にフォーカスのあった要素にフォーカスを戻す（その要素が残っていれば）。
