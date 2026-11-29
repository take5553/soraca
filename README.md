# 暗記カード（anki3）

個人用のシンプルな暗記カード Web アプリ。ビルド不要の素の HTML/CSS/JS で、データは付属の小さなサーバーが SQLite（`data/anki3.db`）に保存します。

> React ＋ Cloudflare（Workers・D1）へ作り直し中です（[ADR 0005](docs/adr/0005-react-cloudflare.md)）。同じ機能がそろうまでは下の「旧アプリ」を使います。新アプリは「[新アプリ（作り直し中）](#新アプリ作り直し中)」を参照。

## 使い方

```sh
make setup   # 初回のみ（依存パッケージと pre-commit フックを入れる）
make run     # 旧アプリ → http://localhost:8000 を開く
```

Node.js 22.13 以上が必要です（内蔵の `node:sqlite` を使うため）。

1. デッキを作る
2. デッキ名をクリックし、「＋ カードを追加」でカードを追加（「連続作成」にチェックすると続けて追加できる）
3. デッキの画面の「学習する」で出題 → カードをクリックで答えを表示 → もう一度クリックで次へ。暗記できたら右下の「暗記済み」を押す。左下の「戻る」で裏 → 表 → 前のカードの裏…と戻れる。全部見終えると「終了！」が出て、クリックでデッキの画面に戻る（途中でも「中断してデッキに戻る」で戻れる）

出題範囲（未暗記のカードだけ／全部）と出題順（追加順／シャッフル）は「学習する」を押したときのモーダルで選べます。カードの暗記済みの切り替え・編集・削除はカード右端の ⌄ メニューから、デッキの名前変更・削除はデッキ一覧の ⌄ メニューからできます。

### 学習中のキー操作

| キー | 動作 |
| --- | --- |
| Enter / → | 答えを表示 → 次へ |
| ← | 戻る |
| スペース | 暗記済みを切り替え |

### データについて（重要）

- データは `make run` したマシンの `data/anki3.db` に保存されます（場所は `DB_PATH=… make run` で変えられます）。サーバーを止めている間はアプリを使えません。
- 同じサーバーを開けば、別ブラウザ・スマホからも同じデータを使えます。同時に 2 か所で編集すると後から保存した方で上書きされます（画面に戻ったときに読み直します）。
- ときどき一覧画面の「バックアップを保存」で JSON を保存してください。「バックアップから復元」で戻せます（今のデータは置き換えられます）。旧版（ブラウザ保存）のデータも、旧版でバックアップを保存してから復元すれば移せます。
- スマホから使う場合は `HOST=0.0.0.0 make run` で起動し、同じ Wi-Fi から `http://<PCのIP>:8000` を開きます。認証はないので、同じネットワークの誰でも読み書きできる点に注意してください。

## 開発

```sh
make test   # 旧アプリのテスト（node --test）
make lint   # Biome と型チェック（tsc -b）
make fmt    # 自動整形
```

構成（旧アプリ）:

```
legacy.html         エントリ（作り直し中は新アプリの index.html と分けている）
src/app.js          画面描画とイベント（#ハッシュでルーティング）
src/store.js        デッキ・カードの操作、サーバーへの保存、インポート検証
src/style.css       スタイル（ダークモード対応）
scripts/serve.mjs   依存なしのサーバー（静的ファイル ＋ /api/data）
scripts/db.mjs      SQLite への保存（node:sqlite）
data/               DB ファイル（git 管理外）
test/               ユニットテスト
docs/spec/          機能ごとの仕様
docs/adr/           設計判断の記録
```

## 新アプリ（作り直し中）

```sh
cp .dev.vars.example .dev.vars   # 初回のみ。値の入れ方は下の「GitHub ログインの準備」
make dev      # → http://localhost:5173（Worker と D1 もローカルで動く。D1 の中身は .wrangler/ に入る）
make test     # テスト（Vitest。Workers の実行環境で動く）
make deploy   # ビルドして Cloudflare にデプロイ
```

- Node.js 22 以上が必要です。
- `wrangler.jsonc` を変えたら `npm run cf-typegen` で `worker-configuration.d.ts`（Worker の型）を作り直します。
- DB のスキーマ（`src/server/db/`）を変えたら `npm run db:generate` で `drizzle/` にマイグレーションの SQL を作ってコミットします。ローカルの D1 への適用は `make dev` が毎回行います（`npm run db:migrate` と同じ）。
- 初回デプロイの前に `npx wrangler login` でログインします。D1 は初回の `make deploy` で自動作成され、ID が `wrangler.jsonc` に書き込まれるのでコミットします。
- `node_modules` には OS ごとのバイナリが入ります。Mac と Linux（コンテナ）を行き来したら、その環境で `npm ci` し直します。

### GitHub ログインの準備（localhost 用）

OAuth App は本番用と localhost 用を分けます（ADR 0005）。localhost 用は次のとおり作ります。

1. GitHub の Settings → Developer settings → OAuth Apps → New OAuth App（https://github.com/settings/applications/new）
2. 次のように入れて Register application
   - Application name: `anki3 (localhost)` など
   - Homepage URL: `http://localhost:5173`
   - Authorization callback URL: `http://localhost:5173/api/auth/callback/github`
   - Enable Device Flow: チェックしない
3. 表示された Client ID を `.dev.vars` の `GITHUB_CLIENT_ID` に入れる
4. Generate a new client secret で作った値を `GITHUB_CLIENT_SECRET` に入れる（一度しか表示されない）
5. `BETTER_AUTH_SECRET` に `openssl rand -base64 32` の出力を入れる
6. `ALLOWED_EMAILS` に自分の GitHub の primary メールアドレスを入れる（複数はカンマ区切り。許可していない人は登録もログインもできない）

`.dev.vars` を変えたら `make dev` を起動し直します。

構成:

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
src/server/auth.ts  ログイン（Better Auth）と許可リスト
src/server/db/      DB のスキーマ（Drizzle）。schema.ts がデッキ・カード、auth-schema.ts がログイン
src/shared/         画面と API で共有する入力の検証（Zod）
src/web/            画面（React）。ルーティングは App.tsx、サーバーのデータは queries.ts
```

画面のパス: `/`（デッキ一覧）・`/decks/<id>`（カード管理）・`/decks/<id>/study`（学習）。
