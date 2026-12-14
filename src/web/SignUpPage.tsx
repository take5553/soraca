// 初めてログインしたときの同意画面（/signup）。ログインして同意する前はここに閉じ込める（App.tsx）。
// 同意したら日時を入れてデッキ一覧へ、同意しなければユーザーを消してログイン画面へ（src/server/consent.ts）
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { call, client } from "./api";
import { authClient } from "./auth";
import { LoginPanel } from "./LoginPanel";

export function SignUpPage() {
  const { refetch } = authClient.useSession();
  const [pending, setPending] = useState<"agree" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 終わったらセッションを読み直す。同意したらデッキ一覧へ、ユーザーを消したらログイン画面へ移る（App.tsx）
  async function answer(agree: boolean) {
    setPending(agree ? "agree" : "decline");
    setError(null);
    try {
      await call(
        agree ? client.consent.$post() : client.consent.decline.$post(),
      );
      await refetch();
    } catch (e) {
      setError(
        `${agree ? "同意" : "削除"}できませんでした（${(e as Error).message}）。`,
      );
    }
    setPending(null);
  }

  return (
    <LoginPanel wide>
      <section className="consent" aria-labelledby="consent-title">
        <h2 id="consent-title">はじめる前に</h2>
        <ul>
          <li>
            ログインで保存するのは、
            <ul>
              <li>
                メールアドレス（ユーザーを見分けるのに使います。メールを送るのは、アカウントの削除のお知らせなど、必要なときだけです）
              </li>
              <li>
                ログインに使うサービス（GitHub・Google など）のアカウント ID
              </li>
            </ul>
            です（名前やアイコンは保存しません）。
          </li>
          <li>
            Soraca
            は、一般的な知識を覚えるためのアプリです。個人情報や機密情報、消えると困る情報（ほかに控えのないメモなど）は入力しないでください。データは他の人に見られないようにしていますが、これらを入力・保存したことによるトラブルについて、制作者の故意または重大な過失による場合を除き、制作者は責任を負いません。
          </li>
          <li>
            Soraca
            は現在ベータ版（開発中）です。正式リリースまでは、開発中の変更や不具合によって、デッキやカードが予告なく消えることがあります。消えないよう極力努めますが、データが消えたことによるトラブルについて、制作者の故意または重大な過失による場合を除き、制作者は責任を負いません。残したいデータは、「…」メニューの「バックアップ」でときどき保存してください。
          </li>
          <li>
            しばらく使っていないなど、運営が削除する必要があると判断した場合は、アカウントを削除させていただくことがあります。その場合は、このメールアドレスにお知らせし、ご本人の了承を得るか、お知らせから
            1
            週間たってもお返事がなければ削除します。削除したアカウントのデータ（デッキ・カード）は残しません。
          </li>
          {/* 長く使われていないアカウントの削除（ADR 0017）は、正式リリースのときに約束する。それまでは出さない
          <li>
            最後に使ってから 1
            年以上たったアカウントは、保存領域が足りなくなったときに削除することがあります（期間で一律には消しません）。削除の
            30
            日前までにメールでお知らせし、その後に一度ログインすれば削除しません。削除したアカウントのデータ（デッキ・カード）は残しません。
          </li>
          */}
          <li>
            同意しない場合は、このアカウントを削除し（メールアドレスなども残しません）、ログイン画面に戻ります。
          </li>
        </ul>
        <p className="consent-terms">
          「同意してはじめる」を押すと、上のことを含む
          <Link to="/terms" target="_blank" rel="noreferrer">
            利用規約
          </Link>
          と
          <Link to="/privacy" target="_blank" rel="noreferrer">
            プライバシーポリシー
          </Link>
          に同意したものとします。
        </p>
        <div className="consent-actions">
          <button
            type="button"
            className="btn"
            onClick={() => answer(false)}
            disabled={!!pending}
            aria-busy={pending === "decline"}
          >
            {pending === "decline" && <LoaderCircle className="spin" />}
            同意しない
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => answer(true)}
            disabled={!!pending}
            aria-busy={pending === "agree"}
          >
            {pending === "agree" && <LoaderCircle className="spin" />}
            同意してはじめる
          </button>
        </div>
      </section>
      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}
    </LoginPanel>
  );
}
