// 初めてログインしたときの同意画面（ログイン画面のパネルの中身）。同意するまでユーザーは作らない。
// 同意したら GitHub でログインし直して登録する。同意しなければログイン画面に戻る（LoginPage.tsx）
import { LoaderCircle } from "lucide-react";

export function SignUpConsent({
  pending,
  onAgree,
  onDecline,
}: {
  pending: boolean;
  onAgree: () => void;
  onDecline: () => void;
}) {
  return (
    <section className="consent" aria-labelledby="consent-title">
      <h2 id="consent-title">はじめる前に</h2>
      <ul>
        <li>
          ログインで保存するのは、
          <ul>
            <li>
              メールアドレス（ユーザーを見分けるためだけに使い、こちらからメールを送ることはありません）
            </li>
            <li>
              ログインに使うサービス（GitHub・Google など）のアカウント ID
            </li>
          </ul>
          です（名前やアイコンは保存しません）。
        </li>
        <li>
          データは他の人に見られないようにしていますが、個人情報や機密情報は入力しないでください。個人情報や機密情報を入力・保存したことによるトラブルについて、制作者は一切の責任を負いません。
        </li>
        <li>
          同意しない場合は、アカウントを作らず、受け取ったメールアドレスも保存せずに破棄して、ログイン画面に戻ります。
        </li>
      </ul>
      <div className="consent-actions">
        <button
          type="button"
          className="btn"
          onClick={onDecline}
          disabled={pending}
        >
          同意しない
        </button>
        <button
          type="button"
          className="btn primary"
          onClick={onAgree}
          disabled={pending}
          aria-busy={pending}
        >
          {pending && <LoaderCircle className="spin" />}
          同意してはじめる
        </button>
      </div>
    </section>
  );
}
