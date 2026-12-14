# 管理画面

[ADR 0016](../adr/0016-admin-worker.md)・[ADR 0017](../adr/0017-inactive-account-deletion.md)・[ADR 0019](../adr/0019-alpha-account-deletion.md)・[ADR 0020](../adr/0020-open-signup.md)。本体とは別の Worker（`admin/`）で、Cloudflare Access の内側に置く自分専用の画面。守る約束は `docs/guarantees.md` の P1〜P4。

## アクセス

- URL は `https://soraca-admin.<サブドメイン>.workers.dev`。Cloudflare Access で自分のメールアドレスだけを通す。
- Worker は、画面のファイルも含めてすべてのリクエストで Access の JWT（`Cf-Access-Jwt-Assertion`）の署名・発行元・AUD・期限を確かめ、だめなら 403（`admin/src/server/access.ts`）。チームドメインと AUD タグは `admin/wrangler.jsonc` の `vars`。空なら常に 403。
- 開発中（`make dev-admin`、http://localhost:5174）は JWT を確かめない。D1 は本体のローカルの D1 を使う。

## 画面（`admin/src/web/App.tsx`）

見た目は本体のデザインシステム（`src/web/style.css`）を使う。1 画面だけ。PC でしか使わないので、ページの幅は本体より広い（最大 1200px）。

- 見出し「Soraca Admin」。左に本体と同じアイコン（`public/favicon.svg`）。favicon は、タブで本体と見分けられるよう本体のアイコンをグレーにしたもの（`admin/public/favicon.svg`）。見出しの右に小さく全体の合計「ユーザー N 人・デッキ N・カード N 枚」（ユーザーは同意していない人も数える。ユーザーの一覧から画面で足し合わせる）。
- ユーザーの表（登録順）：メールアドレス（ほかの列の残りの幅に収め、入らなければ「…」で省略。乗せると全体が出る）・登録日・最後に使った日（一度もログインしていなければ（招待制のころに作ったユーザー）「未ログイン」、同意していなければ日付の後に「（未同意）」）・削除の通知（知らせていれば、知らせた日と、その下に小さく「○/○ から削除できる」）・デッキ数・カード数。デッキ名とカードの中身は出さない。
- 右端の「…」メニュー（本体と同じ部品）に操作を出す。どれを出すかはサーバーが返す `notifiable`・`deletable` と知らせた日時で決め、出す操作がなければメニューも出さない。表は横スクロールさせない（メニューが切れるため）：
  - 消せる（同意していない、または知らせてから 1 週間たった）なら「削除する」。確認のモーダル（本体の削除の確認と同じ）で「削除する」を押すと消す。本文は、同意していなければ「同意していないアカウントです（デッキ・カードはありません）。」、同意していれば「デッキとカードもすべて消え、元に戻せません。」。
  - 同意していて、まだ知らせていないなら「削除を連絡したので記録」。管理者が登録のメールアドレスへメールで削除を知らせてから押し、知らせた日時を記録する。
  - 知らせていれば「連絡の記録を取り消す」（本人が使い続けたいと返事をしたときなど）。知らせた日時を消す。
- メニューの順は「削除を連絡したので記録」「連絡の記録を取り消す」「削除する」。
- 失敗したら表の下に「記録できませんでした: （理由）」「取り消せませんでした: （理由）」「削除できませんでした: （理由）」。

## API（`admin/src/server/`）

| メソッドとパス | 内容 |
| --- | --- |
| `GET /api/users` | `[{ id, email, createdAt, consentedAt, lastActiveAt, deletionNotifiedAt, decks, cards, notifiable, deletable }]`。時刻はミリ秒（なければ `null`）。`lastActiveAt` は最後に使った日時（ログインかセッションの延長。一度もログインしていなければ `null`）。`notifiable` は同意しているか（知らせられるか）、`deletable` は消せるか |
| `POST /api/users/:id/notice` | 削除を知らせた日時を今にする（204）。同意していなければ 409、いなければ 404。記録し直すと 1 週間を数え直す |
| `DELETE /api/users/:id/notice` | 削除を知らせた日時を消す（204）。いなければ 404 |
| `DELETE /api/users/:id` | アカウントの削除（204）。デッキ・カード・ログイン方法・セッションも cascade で消える。消せるのは、同意していないアカウントか、知らせてから 1 週間以上たったアカウントだけ。ほかは 409、いなければ 404 |

ユーザーを作る口はない（本体で GitHub か Google でログインしたときに作られる）。口はこの 4 つだけ（`admin/src/server/users.test.ts` で固定）。消せる・知らせられる条件は [ADR 0019](../adr/0019-alpha-account-deletion.md)、知らせ方は [ADR 0020](../adr/0020-open-signup.md)。
