// 長く使われていないアカウントを削除する前に送る、通知メールの下書き（ADR 0017）。
// 管理者が Gmail の作成画面で開いて送る（mailto: はブラウザや OS の設定がないと開かないため）。削除できるのは記録から 30 日後なので、
// 書いた日から 30 日後を「この日以降」として書く（記録が遅れても、書いた日より早くは消えない）
import { NOTICE_DAYS } from "../shared/notice";

const date = (d: Date) =>
  d.toLocaleDateString("ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

export function noticeGmailUrl(
  email: string,
  appUrl: string,
  now = new Date(),
) {
  const from = new Date(now);
  from.setDate(from.getDate() + NOTICE_DAYS);
  const subject = "【Soraca】アカウントの削除のお知らせ";
  const body = `Soraca をお使いいただき、ありがとうございます。

このメールアドレスの Soraca のアカウントは、最後にお使いになってから 1 年以上たっています。保存領域を空けるため、${date(from)}以降に、アカウントを削除することがあります。削除すると、デッキとカードもすべて消え、元に戻せません。

使い続ける場合は、それまでに一度 Soraca にログインしてください。ログインすれば削除しません。

${new URL("/login", appUrl)}

データを手元に残したいときは、ログインして右上の「…」メニューの「バックアップを保存（JSON）」で保存できます。
`;
  const q = (v: string) => encodeURIComponent(v);
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${q(email)}&su=${q(subject)}&body=${q(body)}`;
}
