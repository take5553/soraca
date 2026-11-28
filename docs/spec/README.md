# 仕様（目次）

現在の実装の振る舞いを機能ごとにまとめたもの。必要な機能のファイルだけ読めばよいように分けている。実装を変えたら該当ファイルも直す。

| ファイル | 内容 | 主な実装 |
| --- | --- | --- |
| [decks.md](decks.md) | デッキ一覧・作成・名前変更・削除 | `src/app.js`, `src/store.js` |
| [cards.md](cards.md) | カードの追加・まとめて追加・編集・削除・一覧 | `src/app.js`, `src/store.js` |
| [study.md](study.md) | 学習セッション（出題順・評価・キー操作） | `src/app.js`, `src/store.js` |
| [srs.md](srs.md) | 復習間隔の計算 | `src/srs.js` |
| [data.md](data.md) | 保存形式・バックアップ／復元・互換性 | `src/store.js`, `src/app.js` |

## 画面とルーティング

URL の `#` ハッシュで画面を切り替える。

| ハッシュ | 画面 | 仕様 |
| --- | --- | --- |
| `#/` | デッキ一覧 | [decks.md](decks.md) |
| `#/deck/<id>` | カード管理 | [cards.md](cards.md) |
| `#/study/<id>` | 学習 | [study.md](study.md) |

- 存在しないデッキ ID や不明なハッシュは `#/` に戻す。
- ハッシュが変わるとカードの編集状態は解除される。
