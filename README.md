# Soraca

個人用のシンプルな暗記カード Web アプリ。React ＋ Cloudflare（Workers・D1）で動き、GitHub でログインして使います（[ADR 0005](docs/adr/0005-react-cloudflare.md)）。データはユーザーごとに D1 に保存します。

## 使い方

1. GitHub でログインする（許可リストのメールアドレスのアカウントだけ入れる）。初めてのときは、保存する情報と注意事項を読んで同意するとアカウントができる
2. 「＋ デッキを作る」でデッキを作る
3. デッキ名をクリックし、「＋ カードを追加」でカードを追加（「連続作成」をオンにすると続けて追加できる）
4. デッキの画面の「▶ 学習を始める」で出題 → カードをクリックで答えを表示 → もう一度クリックで次へ。暗記できたら右下の「暗記済み」を押す。左下の「戻る」で裏 → 表 → 前のカードの裏…と戻れる。全部見終えると「終了！」が出て、クリックでデッキの画面に戻る（途中でも左上の「中断」で戻れる）

ログインせずに試すときは、トップページかログイン画面の「ゲストで試す」から入ります。サンプルのデッキ（10 枚）から始まり、データはタブを閉じると消えます（[ADR 0008](docs/adr/0008-guest-mode.md)）。

出題範囲（未暗記のカードだけ／すべてのカード）と出題順（追加した順／シャッフル）は「学習を始める」を押したときのモーダルで選べます。カードの暗記済みの切り替え・編集・削除はカード右端の「…」メニューから、デッキの名前変更・削除はデッキ一覧の「…」メニューからできます。

### 学習中のキー操作

| キー（初期値） | 動作 |
| --- | --- |
| ⌘ + Enter（Mac 以外は Ctrl + Enter） | 答えを表示 → 次へ |
| ⌘ + Shift + Enter（Ctrl + Shift + Enter） | 戻る |
| ⌘ + Shift + Space（Ctrl + Shift + Space） | 暗記済みを切り替え |

キーは右上の「…」メニューの「設定」で変えられます（Ctrl・Shift などとの組み合わせも可。端末ごとに保存）。

### バックアップ

ときどき右上の「…」メニューの「バックアップを保存（JSON）」で JSON を保存してください。「バックアップから元に戻す」で戻せます（今のデータはすべて置き換えられます）。ログアウトも同じメニューからです。テーマ（ライト／ダーク）の切り替えとアカウントの削除は「設定」の画面にあります。

## 開発

```sh
make setup    # 初回のみ（依存パッケージと pre-commit フックを入れる）
cp .dev.vars.example .dev.vars   # 初回のみ。値の入れ方は下の「GitHub ログインの準備」
make dev      # → http://localhost:5173（Worker と D1 もローカルで動く。D1 の中身は .wrangler/ に入る）
make test     # テスト（Vitest。Workers の実行環境で動く）
make lint     # Biome と型チェック（tsc -b）
make fmt      # 自動整形
make deploy   # ビルドして Cloudflare にデプロイし、本番の D1 にマイグレーションを当てる
```

- Node.js 22 以上が必要です。
- `wrangler.jsonc` を変えたら `npm run cf-typegen` で `worker-configuration.d.ts`（Worker の型）を作り直します。
- DB のスキーマ（`src/server/db/`）を変えたら `npm run db:generate` で `drizzle/` にマイグレーションの SQL を作ってコミットします。ローカルの D1 への適用は `make dev` が毎回（`npm run db:migrate` と同じ）、本番の D1 への適用は `make deploy` が行います。
- 初回デプロイの前に `npx wrangler login` でログインします。D1 は初回の `make deploy` で自動作成され、ID が `wrangler.jsonc` に書き込まれるのでコミットします。マイグレーションは Worker のデプロイの後に当てます（初回は D1 がデプロイで作られるまで当てられないため）。新しいコードが新しいスキーマを待つ数秒は、エラーになることがあります。
- `node_modules` には OS ごとのバイナリが入ります。Mac と Linux（コンテナ）を行き来したら、その環境で `npm ci` し直します。

### GitHub ログインの準備（localhost 用）

OAuth App は本番用と localhost 用を分けます（ADR 0005）。localhost 用は次のとおり作ります。

1. GitHub の Settings → Developer settings → OAuth Apps → New OAuth App（https://github.com/settings/applications/new）
2. 次のように入れて Register application
   - Application name: `Soraca (localhost)` など
   - Homepage URL: `http://localhost:5173`
   - Authorization callback URL: `http://localhost:5173/api/auth/callback/github`
   - Enable Device Flow: チェックしない
3. 表示された Client ID を `.dev.vars` の `GITHUB_CLIENT_ID` に入れる
4. Generate a new client secret で作った値を `GITHUB_CLIENT_SECRET` に入れる（一度しか表示されない）
5. `BETTER_AUTH_SECRET` に `openssl rand -base64 32` の出力を入れる
6. `ALLOWED_EMAILS` に自分の GitHub の primary メールアドレスを入れる（複数はカンマ区切り。許可していない人は登録もログインもできない）

`.dev.vars` を変えたら `make dev` を起動し直します。

### 構成

```
index.html          エントリ
vite.config.ts      Vite（React ＋ Cloudflare プラグイン）
vitest.config.ts    テスト（Workers の実行環境で動かす）
wrangler.jsonc      Worker の設定（静的アセット配信・D1 のバインディング・必要な秘密情報）
drizzle.config.ts   マイグレーションの生成（drizzle-kit）
drizzle/            マイグレーションの SQL（生成物。手で書き換えない）
.dev.vars           ローカルの秘密情報（git 管理外。.dev.vars.example を写す）
src/worker.ts       Worker の入口。Cloudflare 専用のコードはここだけ
src/server/         API（Hono）。app.ts が入口で、decks.ts・cards.ts・backup.ts に分ける
src/server/auth.ts  ログイン（Better Auth）と許可リスト。初めての人は同意を得てから登録する
src/server/db/      DB のスキーマ（Drizzle）。schema.ts がデッキ・カード、auth-schema.ts がログイン
src/shared/         画面と API で共有する入力の検証（Zod）
src/web/            画面（React）。ルーティングは App.tsx、サーバーのデータは queries.ts、ゲストのデータは guest.ts
docs/spec/          機能ごとの仕様
docs/adr/           設計判断の記録
```

画面のパス: `/`（トップページ）・`/login`（ログイン）・`/signup`（初めてのログインの同意画面）・`/decks`（デッキ一覧）・`/decks/<id>`（カード管理）・`/decks/<id>/study`（学習）。
