# 管理画面

[ADR 0016](../adr/0016-admin-worker.md)。本体とは別の Worker（`admin/`）で、Cloudflare Access の内側に置く自分専用の画面。守る約束は `docs/guarantees.md` の P1〜P4。

## アクセス

- URL は `https://soraca-admin.<サブドメイン>.workers.dev`。Cloudflare Access で自分のメールアドレスだけを通す。
- Worker は、画面のファイルも含めてすべてのリクエストで Access の JWT（`Cf-Access-Jwt-Assertion`）の署名・発行元・AUD・期限を確かめ、だめなら 403（`admin/src/server/access.ts`）。チームドメインと AUD タグは `admin/wrangler.jsonc` の `vars`。空なら常に 403。
- 開発中（`make dev-admin`、http://localhost:5174）は JWT を確かめない。D1 は本体のローカルの D1 を使う。

## 画面（`admin/src/web/App.tsx`）

見た目は本体のデザインシステム（`src/web/style.css`）を使う。1 画面だけ。

- 見出し「Soraca Admin」。左に本体と同じアイコン（`public/favicon.svg`）。favicon は、タブで本体と見分けられるよう本体のアイコンをグレーにしたもの（`admin/public/favicon.svg`）。
- 招待：メールアドレスの入力と「招待する」。成功したら入力を空にする。失敗したら下に「招待できませんでした: （理由）」。
- ユーザーの表（登録順）：メールアドレス・登録日・最終ログイン（一度もログインしていなければ「招待中」）・デッキ数・カード数。デッキ名とカードの中身は出さない。
- 「招待中」の行だけ右端に「取り消す」。確認のモーダル（本体の削除の確認と同じ）で「削除する」を押すと消す。

## API（`admin/src/server/`）

| メソッドとパス | 内容 |
| --- | --- |
| `GET /api/users` | `[{ id, email, createdAt, lastLoginAt, decks, cards }]`。時刻はミリ秒。`lastLoginAt` はログイン方法（account）の更新時刻の新しいもの（一度もログインしていなければ `null`） |
| `POST /api/users` | `{ email }` で招待。前後の空白を除いて小文字にし、確認済み・名前は空のユーザーを作る。`201 { id }`。メールアドレスの形でなければ 400、登録済みなら 409 |
| `DELETE /api/users/:id` | 招待の取り消し。一度もログインしていない人だけ消せる（204）。ログインしたことがあれば 409、いなければ 404 |

招待した人は、同じメールアドレスの GitHub アカウントで初めてログインしたときにそのユーザーに結び付く。口はこの 3 つだけ（`admin/src/server/users.test.ts` で固定）。
