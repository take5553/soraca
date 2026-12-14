# 利用規約・プライバシーポリシー

[ADR 0022](../adr/0022-terms-and-privacy.md)。`src/web/TermsPage.tsx`（`/terms`）・`src/web/PrivacyPage.tsx`（`/privacy`）・共通の枠 `src/web/LegalPage.tsx`。

- ログインしていてもいなくても開ける。上にアプリ名（押すと `/`）のバー、本文（幅 720px まで）、いちばん下に 2 つのページへのリンク。
- 運営者（`OPERATOR`。「HAI Technology（運営者：take5553）」。HAI Technology は法人や屋号ではなくブランド名なので、個人のハンドルネームを添える）と問い合わせ先（`CONTACT_FORM_URL`。Google フォーム）は `LegalPage.tsx` に 1 か所だけ書き、両方のページに出す。
- 本文は実際の振る舞いと合わせる。保存するもの（D1 の列・Cookie・localStorage・sessionStorage）、運営者がアカウントを消す条件（`docs/guarantees.md` の P2・同意画面）、使う外部サービスを変えたら、ここも直す。変えたらページの日付に「最終改定日」を足し、重要な変更は登録のメールアドレスに知らせる（規約に書いたとおり）。
- リンクを置く場所: トップページのフッター・ログイン画面のパネルの下・同意画面（別のタブで開く）・設定画面の下。Google の OAuth 同意画面（ブランディング）にも 2 つの URL を登録する。
