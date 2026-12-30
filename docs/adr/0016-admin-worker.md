# 0016. 管理画面は本体と別の Worker にし、Cloudflare Access で守る

- 状態: 採用
- 日付: 2026-12-04

## 背景
招待制（#9）に切り替えるため、ユーザーの一覧・招待・取り消しをする自分専用の管理画面がほしい。信頼性の原則（`docs/guarantees.md`）の P1（本人のデータは、本人が認めた相手にしか渡らない。本体と管理画面の分離や、管理者でも他人として操作できないことを含む）と P2（データが変わる・消える条件）を守る必要がある。本体に管理画面の URL や「管理者」という概念を入れると、URL を隠すことや本体の権限の判定に安全を頼ることになる。

## 決定
- 管理画面は `admin/` に置き、本体とは別の Worker（`soraca-admin`）としてデプロイする。画面は React、API は Hono で、本体と同じ構成にする。依存はルートの `package.json` で共有し、npm workspaces には分けない（共有するのはスキーマだけ）。
- 型チェックは `tsconfig.admin-app.json`（画面）と `tsconfig.admin-worker.json`（Worker）に分け、ルートの `tsconfig.json` の references に入れる（本体と同じく、DOM と Workers の型を混ぜない）。Worker の型は `admin/worker-configuration.d.ts`（`npm run cf-typegen` で本体と一緒に作る）。
- 本体からは管理画面を import しない（P1-3。Biome の `noRestrictedImports`）。Vite は入口からたどれるコードだけを束ねるので、成果物は別になる（P1-4。`scripts/check-dist.mjs` でビルドの後に確かめる）。管理画面から本体へは、DB のスキーマ（`src/server/db/`）と、画面の見た目・確認のモーダル・API の呼び出し（`src/web/`）を import する。
- workers.dev の URL に Cloudflare Access を掛け、自分のメールアドレスだけを通す。URL が知られても Cloudflare の手前で止まるので、URL の名前を隠す必要がない。
- Worker の中でも Access の JWT（`Cf-Access-Jwt-Assertion` ヘッダー）の署名・発行元（チームドメイン）・AUD タグ・期限を確かめる（P1-5。`admin/src/server/access.ts`）。Access の設定を誤ったり外したりしても開かない（Cloudflare の推奨）。検証は Hono の `verifyWithJwks` を使い、公開鍵はチームドメインの `/cdn-cgi/access/certs` から取る。チームドメインと AUD タグは秘密ではないので `admin/wrangler.jsonc` の `vars` に置く。空なら（verifyWithJwks は空の値を確かめないので）すべて断る。
- 画面のファイルも含め、すべてのリクエストをまず Worker で受ける（`run_worker_first: true`）。JWT を確かめてから、API 以外は `ASSETS` から返す。
- 開発中（`make dev-admin`）は Access を通らないので JWT を確かめない。分岐は `import.meta.env.DEV` で書き、ビルドで消える（本番の Worker に確認が入っていることも `scripts/check-dist.mjs admin` で確かめる）。実行時の環境変数で切り替えると、本番で誤って外せてしまう。
- DB は本体と同じ D1 を同じ `database_id` で参照し、Drizzle で直接読み書きする。マイグレーションは本体だけが持ち、本体が当てる（スキーマを変えたら本体を先にデプロイする）。ローカルでは Cloudflare の Vite プラグインの `persistState` でルートの `.wrangler/state` を指し、本体と同じ D1 を使う。
- 他のサイトから送られた変更は Worker の入口で断る（P2-6。Hono の `csrf()`。#34）。削除の通知（`POST /api/users/:id/notice`）は本文がなく、他のサイトからプリフライトなしで送れる。Access の Cookie（`CF_Authorization`）の SameSite の設定に頼らない。`Sec-Fetch-Site` と `Origin` の確認は OWASP の CSRF のチートシートが勧める方法で、管理画面は同じオリジンからしか呼ばないのでトークンは要らない。
- 本体には「管理者」という概念を持たせない。Better Auth の admin プラグインは使わない。
- 招待は、確認済み（`email_verified = 1`）で名前の空のユーザーを小文字のメールアドレスで作る。同じメールアドレスの GitHub アカウントで初めてログインしたときに Better Auth が結び付ける（#9 で確認。Better Auth は確認済みのユーザーにしか結び付けず、メールアドレスを小文字にして探す）。
- 消せるのは、一度もログインしていない（ログイン方法がない）招待だけにする。同意もデータもないので、P2 の「データが消える条件」の外にある。ログインしたことのあるアカウントの削除は、P2-1 の通知の仕組みと一緒に別の issue で足す（ADR 0017 で、同意していないアカウントと、知らせてから 30 日たったアカウントを消せるようにした）。ログインしたかどうかの確認と削除は 1 つの SQL 文で行い、その間にログインされても消さない。
- 一覧の「最終ログイン」は、ログイン方法（account）の更新時刻の新しいもの。Better Auth は GitHub でログインするたびに account を更新する（トークンを保存しなくても、更新はする）。セッションはログアウトや期限切れで消えるので使わない（ADR 0017 で、セッションの作成と延長で入れる「最後に使った日時」に置き換えた）。
- ログアウトさせる機能、デッキ名・カードの中身を見る機能、デッキやカードを 1 つずつ消す機能、他人としてログインする機能は作らない（P1・P2）。管理画面の API の口はテストで固定する。

## 選ばなかったもの
- Better Auth の admin プラグイン: API が `/api/auth/admin/*` に固定で本体に入り、他人としてログインする機能（impersonate）も持つ。
- 本体の中に推測しにくい URL で置く: URL を隠すことに安全を頼ることになり、本体の JS に管理画面のコードや URL が入る。
- 本体のセッションで管理者を判定する: 本体に「管理者」の概念が入り、本体の不具合がそのまま管理画面の穴になる。
- npm workspaces: 共有するのがスキーマだけで、今は分ける手間に見合わない。
- `jose`: Hono に JWKS での検証（`verifyWithJwks`）があり、依存を増やさずに済む。Hono は公開鍵を毎回取りに行くが、使うのは自分だけで、回数は少ない。
- `ctx.access`（Access が通したリクエストに Workers の実行環境が付ける認証の情報）: Cloudflare は Workers ではこれで確かめるよう勧めているが、JWT を自分で確かめる方法も公式に載っている。`ctx.access` はローカルやテストで作れず、確認が働くことをテストで確かめられない。JWT の検証ならテストで鍵を作って確かめられる。
- 独自ドメイン: workers.dev にも Access を掛けられる（Worker の Settings → Domains & Routes で有効にすると、Worker ごとのポリシーが作られる）。

## 結果
- デプロイは `make deploy`（本体）と `make deploy-admin`（管理画面）を別々に実行する。片方だけ直したときに、もう片方を出し直す必要はない。DB のスキーマを変えたときは本体を先に出す。
- Cloudflare Zero Trust を有効にする必要がある（無料プランは 50 人まで）。
- ログインしたことのあるアカウントは、まだ管理画面から消せない（ADR 0017 で消せるようにした）。
