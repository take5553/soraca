# Soraca

個人用のシンプルな暗記カード Web アプリ。React ＋ Cloudflare（Workers・D1）で動き、Google か GitHub でログインして使います（[ADR 0005](docs/adr/0005-react-cloudflare.md)・[ADR 0021](docs/adr/0021-google-login.md)）。データはユーザーごとに D1 に保存します。

## 使い方

1. Google か GitHub でログインする（誰でも登録できる。同じメールアドレスなら、どちらでログインしても同じアカウントになる）。初めてのときは、保存する情報と注意事項を読んで同意すると使いはじめられる
2. 「＋ デッキを作る」でデッキを作る
3. デッキ名をクリックし、「＋ カードを追加」でカードを追加（「連続作成」をオンにすると続けて追加できる）
4. デッキの画面の「▶ 学習を始める」で出題 → カードをクリックで答えを表示 → もう一度クリックで次へ。暗記できたら右下の「暗記済み」、覚えにくいカードには「苦手」を押す。左下の「戻る」で裏 → 表 → 前のカードの裏…と戻れる。全部見終えると「終了！」が出て、クリックでデッキの画面に戻る（途中でも左上の「中断」で戻れる）

ログインせずに試すときは、トップページかログイン画面の「ゲストで試す」から入ります。サンプルのデッキ（10 枚）から始まり、データはタブを閉じると消えます（[ADR 0008](docs/adr/0008-guest-mode.md)）。

出題範囲（未暗記（苦手を含む）／苦手だけ／すべて）・出題順（追加した順／シャッフル）・出題する面（表 → 裏／裏 → 表）・出題枚数（空欄か 0 ならすべて）は「学習を始める」を押したときのモーダルで選べます。カードの暗記済み・苦手の切り替え・編集・削除はカード右端の「…」メニューから、デッキの名前変更・削除はデッキ一覧の「…」メニューからできます。

### 学習中のキー操作

| キー（初期値） | 動作 |
| --- | --- |
| ⌘ + Enter（Mac 以外は Ctrl + Enter） | 答えを表示 → 次へ |
| ⌘ + Shift + Enter（Ctrl + Shift + Enter） | 戻る |
| ⌘ + Shift + Space（Ctrl + Shift + Space） | 暗記済みを切り替え |
| ⌘ + D（Ctrl + D） | 苦手を切り替え |

キーは右上の「…」メニューの「設定」で変えられます（Ctrl・Shift などとの組み合わせも可。端末ごとに保存）。

### バックアップ

ときどき右上の「…」メニューの「バックアップ」から JSON を保存してください。同じ画面の「元に戻す」で戻せます（今のデータはすべて置き換えられます）。他の暗記カードアプリとデータを移し合いたいときは、同じ画面の「形式」で保存できる仕様（JSON Schema）をデータと一緒に AI に渡して、変換を頼めます。ログアウトも同じメニューからです。テーマ（ライト／ダーク）の切り替えとアカウントの削除は「設定」の画面にあります。

## 開発

```sh
make setup    # 初回のみ（依存パッケージと pre-commit フックを入れる）
cp .dev.vars.example .dev.vars   # 初回のみ。値の入れ方は下の「GitHub ログインの準備」「Google ログインの準備」
make dev      # → http://localhost:5173（Worker と D1 もローカルで動く。D1 の中身は .wrangler/ に入る）
make test     # テスト（Vitest。API は Workers の実行環境、画面は jsdom で動く）
make lint     # Biome と型チェック（tsc -b）
make fmt      # 自動整形
make deploy   # ビルドして Cloudflare にデプロイし、本番の D1 にマイグレーションを当てる
make dev-admin     # 管理画面 → http://localhost:5174（ローカルの D1 は本体と共有）
make deploy-admin  # 管理画面をビルドして Cloudflare にデプロイする
```

- Node.js 22 以上が必要です。
- `wrangler.jsonc` を変えたら `npm run cf-typegen` で `worker-configuration.d.ts`（Worker の型）を作り直します。
- DB のスキーマ（`src/server/db/`）を変えたら `npm run db:generate` で `drizzle/` にマイグレーションの SQL を作ってコミットします。ローカルの D1 への適用は `make dev` が毎回（`npm run db:migrate` と同じ）、本番の D1 への適用は `make deploy` が行います。
- 初回デプロイの前に `npx wrangler login` でログインします。D1 は初回の `make deploy` で自動作成され、ID が `wrangler.jsonc` に書き込まれるのでコミットします。マイグレーションは Worker のデプロイの後に当てます（初回は D1 がデプロイで作られるまで当てられないため）。新しいコードが新しいスキーマを待つ数秒は、エラーになることがあります。
- `node_modules` には OS ごとのバイナリが入ります。Mac と Linux（コンテナ）を行き来したら、その環境で `npm ci` し直します。

### 管理画面

ユーザーの一覧・アカウントの削除の通知の記録と削除をする自分専用の画面です（[仕様](docs/spec/admin.md)・[ADR 0016](docs/adr/0016-admin-worker.md)・[ADR 0019](docs/adr/0019-alpha-account-deletion.md)・[ADR 0020](docs/adr/0020-open-signup.md)）。本体とは別の Worker（`soraca-admin`）で、Cloudflare Access の内側に置きます。

- 本体と管理画面は別々にデプロイします。DB のスキーマを変えたときは、本体（`make deploy`。マイグレーションを当てる）を先に出してから管理画面を出します。
- `make dev-admin` は Access を通らないので、JWT を確かめません。

初めてのデプロイ（Cloudflare のダッシュボードの表示は変わることがあるので、公式ドキュメントと見比べてください）:

1. `make deploy-admin` でデプロイする。この時点では `admin/wrangler.jsonc` の `ACCESS_TEAM_DOMAIN`・`ACCESS_AUD` が空なので、すべて 403 になる
2. Workers & Pages → `soraca-admin` → Settings → Domains & Routes で、workers.dev の「Enable Cloudflare Access」を押す。開いた画面に出るチームドメイン（`https://<チーム名>.cloudflareaccess.com`）と AUD タグを控える（Zero Trust のチーム名がまだなければ、ここで決めることになるはず）
3. 「Manage Cloudflare Access」で、ログインできる人を自分のメールアドレスだけにする。ポリシーは `soraca-admin - Production` という名前で作られる。「Cloudflare account」（アカウントのメンバー）の選択肢もあるが、メンバーを増やしたときに広がらないよう、メールアドレスで絞る
4. `admin/wrangler.jsonc` の `ACCESS_TEAM_DOMAIN` にチームドメイン、`ACCESS_AUD` に AUD タグを入れ、`npm run cf-typegen` してから `make deploy-admin` し直してコミットする
5. ブラウザで管理画面を開き、Access のログイン画面が出ること、ログインすると一覧が出ることを確かめる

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
`.dev.vars` を変えたら `make dev` を起動し直します。

### Google ログインの準備（localhost 用）

OAuth クライアントは本番用と localhost 用を分けます（ADR 0021）。Google Cloud のコンソールの表示は変わることがあるので、公式ドキュメントと見比べてください。

1. Google Cloud のコンソール（https://console.cloud.google.com/）でプロジェクトを作る（または選ぶ）
2. 「Google Auth Platform」を開き、初めてならブランディング（アプリ名・サポートのメールアドレス）と対象（「外部」）を設定する。「テスト」の間は、対象の画面で足したテストユーザーしかログインできないので、自分の Google アカウントを足す
3. 「クライアント」→「クライアントを作成」で、次のように入れて作成する
   - アプリケーションの種類: ウェブ アプリケーション
   - 名前: `Soraca (localhost)` など
   - 承認済みの JavaScript 生成元: `http://localhost:5173`
   - 承認済みのリダイレクト URI: `http://localhost:5173/api/auth/callback/google`
4. 表示されたクライアント ID を `.dev.vars` の `GOOGLE_CLIENT_ID` に、クライアント シークレットを `GOOGLE_CLIENT_SECRET` に入れる

本番用は同じ手順で、生成元とリダイレクト URI を本番の URL にしたクライアントを作り、`npx wrangler secret put GOOGLE_CLIENT_ID`・`npx wrangler secret put GOOGLE_CLIENT_SECRET` で入れます。ブランディングの画面に、アプリのホームページ（本番の URL）・プライバシーポリシー（`/privacy`）・利用規約（`/terms`）の URL を入れます。誰でもログインできるよう、「対象」で公開ステータスを「本番環境」にします（使うスコープは `openid`・`email`・`profile` だけなので、審査は要りません）。

### 構成

```
index.html          エントリ
vite.config.ts      Vite（React ＋ Cloudflare プラグイン）
vitest.config.ts    テスト（API は Workers の実行環境、画面は jsdom で動かす）
wrangler.jsonc      Worker の設定（静的アセット配信・D1 のバインディング・必要な秘密情報）
drizzle.config.ts   マイグレーションの生成（drizzle-kit）
drizzle/            マイグレーションの SQL（生成物。手で書き換えない）
.dev.vars           ローカルの秘密情報（git 管理外。.dev.vars.example を写す）
src/worker.ts       Worker の入口。Cloudflare 専用のコードはここだけ
src/server/         API（Hono）。app.ts が入口で、decks.ts・cards.ts・backup.ts に分ける
src/server/auth.ts  ログイン（Better Auth）。同意の API は consent.ts
src/server/db/      DB のスキーマ（Drizzle）。schema.ts がデッキ・カード、auth-schema.ts がログイン
src/shared/         画面と API で共有する入力の検証（Zod）
src/web/            画面（React）。ルーティングは App.tsx、サーバーのデータは queries.ts、ゲストのデータは guest.ts
admin/              管理画面（別の Worker）。wrangler.jsonc・vite.config.ts・index.html と src/（worker.ts が入口、server/ が API、web/ が画面）
scripts/            ビルドの後の確認（check-dist.mjs。本体と管理画面が分かれていること）
docs/guarantees.md  信頼性の原則（利用者と開発者の双方を守る約束）と、その確かめ方
docs/spec/          機能ごとの仕様
docs/adr/           設計判断の記録
```

画面のパス: `/`（トップページ）・`/login`（ログイン）・`/signup`（初めてのログインの同意画面）・`/decks`（デッキ一覧）・`/decks/<id>`（カード管理）・`/decks/<id>/study`（学習）。
