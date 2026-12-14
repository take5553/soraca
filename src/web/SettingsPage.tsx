// 設定画面（/settings）。メールアドレス（表示だけ）・テーマ・キー操作、最下部にアカウントの削除。
// テーマとキー操作は選んだらすぐ保存する（保存ボタンはない）。
// ゲストのときはアカウントの欄を出さない（テーマとキー操作は端末ごとの設定なので同じように変えられる）
import { ChevronLeft, UserX } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { authClient } from "./auth";
import { DeleteAccountDialog } from "./DeleteAccountDialog";
import { useIsGuest } from "./guest";
import { KeysSettings } from "./KeysSettings";
import { LegalLinks } from "./LegalPage";
import { RadioCards } from "./RadioCards";
import { useTheme } from "./theme";

export function SettingsPage() {
  const guest = useIsGuest();
  const email = authClient.useSession().data?.user.email;
  const [theme, setTheme] = useTheme();
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();
  // アプリの中で開いたなら、ブラウザの「戻る」と同じく開く前の画面へ戻る。
  // URL を直接開いたとき（最初の画面は key が "default"）は戻る先がないので /decks へ
  const hasPrevious = useLocation().key !== "default";

  return (
    <>
      <Link
        className="back-link"
        to="/decks"
        onClick={(e) => {
          if (!hasPrevious) return;
          e.preventDefault();
          navigate(-1);
        }}
      >
        <ChevronLeft />
        戻る
      </Link>
      <div className="page-head">
        <h1>設定</h1>
      </div>

      <div className="settings">
        {!guest && email && (
          <Section title="アカウント">
            <dl className="settings-field">
              <dt className="settings-label">メールアドレス</dt>
              <dd className="settings-value">{email}</dd>
            </dl>
          </Section>
        )}

        <Section title="見た目">
          <RadioCards
            legend="テーマ"
            name="theme"
            value={theme}
            options={[
              ["system", "システムに合わせる"],
              ["light", "ライト"],
              ["dark", "ダーク"],
            ]}
            onChange={setTheme}
          />
        </Section>

        <Section title="キー操作" description="学習画面で使うキー">
          <KeysSettings />
        </Section>

        {!guest && email && (
          <Section title="アカウントの削除" danger>
            <p className="settings-note">
              アカウントと、すべてのデッキ・カードを削除します。この操作は取り消せません。
            </p>
            <button
              type="button"
              className="btn danger"
              onClick={() => setDeleting(true)}
            >
              <UserX />
              アカウントを削除
            </button>
          </Section>
        )}
      </div>
      <LegalLinks />

      {deleting && email && (
        <DeleteAccountDialog email={email} onClose={() => setDeleting(false)} />
      )}
    </>
  );
}

function Section({
  title,
  description,
  danger = false,
  children,
}: {
  title: string;
  description?: string;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`settings-section${danger ? " danger-zone" : ""}`}>
      <div>
        <h2>{title}</h2>
        {description && <p className="settings-note muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}
