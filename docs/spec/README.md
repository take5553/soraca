# 仕様（目次）

現在の実装の振る舞いを機能ごとにまとめたもの。必要な機能のファイルだけ読めばよいように分けている。実装を変えたら該当ファイルも直す。

| ファイル | 内容 | 主な実装 |
| --- | --- | --- |
| [decks.md](decks.md) | デッキ一覧・作成・名前変更・削除 | `src/web/DeckList.tsx`, `src/server/decks.ts` |
| [cards.md](cards.md) | カードの追加・編集（モーダル）・削除・一覧 | `src/web/DeckPage.tsx`, `src/web/CardDialog.tsx`, `src/server/cards.ts` |
| [study.md](study.md) | 出題設定・学習セッション・キー操作 | `src/web/StudyDialog.tsx`, `src/web/StudyPage.tsx`, `src/web/study.ts` |
| [data.md](data.md) | ログイン・保存先・API・バックアップ／復元 | `src/server/`, `src/shared/schema.ts`, `src/web/backup.ts` |
| [settings.md](settings.md) | 設定画面（メールアドレス・テーマ・キー操作・アカウントの削除） | `src/web/SettingsPage.tsx` |
| [legal.md](legal.md) | 利用規約・プライバシーポリシー | `src/web/TermsPage.tsx`, `src/web/PrivacyPage.tsx` |
| [admin.md](admin.md) | 管理画面（別の Worker。ユーザーの一覧・削除の通知・削除） | `admin/` |

## 画面とルーティング

URL のパスで画面を切り替える（React Router。`src/web/App.tsx`）。

| パス | 画面 | 仕様 |
| --- | --- | --- |
| `/` | トップページ（LP） | 下記 |
| `/login` | ログイン | [data.md](data.md) |
| `/signup` | 初めてのログインの同意画面 | [data.md](data.md) |
| `/guest` | ゲストを始めて `/decks` へ | [data.md](data.md) |
| `/decks` | デッキ一覧 | [decks.md](decks.md) |
| `/decks/<id>` | カード管理 | [cards.md](cards.md) |
| `/decks/<id>/study` | 学習 | [study.md](study.md) |
| `/settings` | 設定 | [settings.md](settings.md) |
| `/terms` | 利用規約 | [legal.md](legal.md) |
| `/privacy` | プライバシーポリシー | [legal.md](legal.md) |

- `/terms`・`/privacy` はログインしていてもいなくても開ける。`/`・`/login`・`/guest` はログインなしで開ける（`/login`・`/guest` はログイン済みなら `/decks` へ移す）。`/signup` はログインして同意する前だけ開け、その間はほかのパスも `/signup` へ移す。それ以外のパスはログインもゲスト（[data.md](data.md) の「ゲスト」）もしていなければ `/login` へ移す。
- 不明なパスや存在しない（自分のものでない）デッキ ID は `/decks` に戻す。
- トップページ（`src/web/LandingPage.tsx`・`LandingPage.css`）の構成：ヘッダー（ページ内リンク「特長」「使いみち」「使い方」はスマホでは隠す）・ファーストビュー（学習画面の見本。PC は画面とスマホを重ね、幅 960px 以下はスマホだけ）・特長・使いみち・使い方・最後の呼びかけ・フッター（アプリ名・「利用規約」「プライバシーポリシー」へのリンク・© 2026 HAI Technology（運営者：take5553）。運営者名は `LegalPage.tsx` の `OPERATOR`）。「はじめる」は `/decks` へ（ログインしていなければそこから `/login` へ）。ファーストビューに「ゲストで試す」（`/guest` へ）。ログインの状態は確かめないので、すぐに出る。
- URL を LINE・Slack・Notion などに貼ったときのプレビュー（OGP）は `index.html` の meta タグで出す。画像は `public/og.png`（1200×630。左にアイコンと「Soraca」、「カードだけを、静かにめくる。」、「シンプルな暗記カードの Web アプリ」。右に学習画面のスマホの見本）。SPA なので、どのパスの URL でも同じプレビューになる。

## 見た目

デザインシステムは `docs/design/20261129-flashcard-design-system-v2.md`、デッキ一覧・デッキ詳細・モーダルのデザインは `docs/design/20261129-deck-screens-spec.md`。色・文字・余白・角丸などのトークンは `src/web/style.css` の先頭に CSS 変数で置く。アイコンは lucide-react（既定で 18px・線幅 2.5。`src/web/main.tsx`）。

デッキ一覧・デッキ詳細・設定は共通の枠（`src/web/App.tsx` の `PageLayout`）で、上部にヘッダー（左にアイコンとアプリ名（押すと `/decks` へ）、右に未送信の件数（あれば。[data.md](data.md) の「未送信」）と「…」メニュー：設定（[settings.md](settings.md)）・バックアップ（モーダルを開く。[data.md](data.md)）｜ログアウト。｜は区切り線）。ゲストのときは、アプリ名の横に「ゲスト（タブを閉じると消えます）」（狭い画面では「ゲスト」だけ）を出し、メニューは「設定」｜「ゲストを終了」だけにする。学習画面はヘッダーなしの全画面。

- テーマ（ライト／ダーク）は設定画面で選ぶ（[settings.md](settings.md)）。全画面に効く。保存したテーマは描く前に反映する（`index.html`。切り替えは `src/web/theme.ts`）。
- 読み込み中は「読み込み中…」と行の形の仮の枠を 3 つ出す。読み込めなければ理由と「再読み込み」ボタンを出す。
- 削除の確認（アカウントの削除も）・デッキ名の入力・カードの入力・学習の設定は `<dialog>` のモーダル（`src/web/Modal.tsx`）。Ctrl/⌘ + Enter で確定できるモーダルには、PC だけ左下に案内を出す。閉じたら、開く前にフォーカスのあった要素にフォーカスを戻す（その要素が残っていれば）。
