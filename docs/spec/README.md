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
| `/` | デッキ一覧 | [decks.md](decks.md) |
| `/decks/<id>` | カード管理 | [cards.md](cards.md) |
| `/decks/<id>/study` | 学習 | [study.md](study.md) |

- ログインしていなければ、どのパスでもログイン画面を出す（[data.md](data.md)）。
- 不明なパスや存在しない（自分のものでない）デッキ ID は `/` に戻す。
