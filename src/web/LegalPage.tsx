// 利用規約（/terms）とプライバシーポリシー（/privacy）の共通の枠（ADR 0022）。ログインしていてもいなくても開ける。
// 本文はそれぞれ TermsPage.tsx・PrivacyPage.tsx
import type { ReactNode } from "react";
import { Link } from "react-router";
import { AppMark } from "./AppMark";

// 運営者の名前と問い合わせ先。どちらのページにも出す。HAI Technology は法人や屋号ではなくブランド名なので、
// 個人（ハンドルネーム）が運営していると分かるよう、運営者を添える
const BRAND = "HAI Technology";
const HANDLE = "take5553";
export const OPERATOR = `${BRAND}（運営者：${HANDLE}）`;
// 本文の書き出しで「以下「運営者」」と定義するときの形（括弧を重ねない）
export const OPERATOR_DEFINED = `${BRAND}（運営者：${HANDLE}。以下「運営者」）`;
// 問い合わせの Google フォーム
export const CONTACT_FORM_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSdlFnRdxgedHfDEk2GiNPHWCcmKFNIoFIMU13zNhy1Qi_lRFQ/viewform";

export function LegalPage({
  title,
  enacted,
  children,
}: {
  title: string;
  // 制定日（改定したら「最終改定日」を足す）
  enacted: string;
  children: ReactNode;
}) {
  return (
    <div className="legal">
      <header className="legal-bar">
        <Link className="title-link" to="/">
          <AppMark size={24} />
          Soraca
        </Link>
      </header>
      <main className="page legal-body">
        <h1>{title}</h1>
        <p className="caption muted">制定日: {enacted}</p>
        {children}
        <LegalLinks />
      </main>
    </div>
  );
}

// 「利用規約」「プライバシーポリシー」へのリンク。ログイン画面・設定画面・トップページの下にも置く
export function LegalLinks() {
  return (
    <nav className="legal-links caption" aria-label="規約">
      <Link to="/terms">利用規約</Link>
      <Link to="/privacy">プライバシーポリシー</Link>
    </nav>
  );
}

export function ContactLink() {
  return (
    <a href={CONTACT_FORM_URL} target="_blank" rel="noreferrer">
      問い合わせフォーム
    </a>
  );
}
