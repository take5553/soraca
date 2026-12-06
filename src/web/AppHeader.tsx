// 画面上部のバー。左にアプリ名（押すとデッキ一覧へ）、右に未送信の件数（あれば）と「…」メニュー（設定、バックアップ、ログアウト）。
// ゲストのときは、アプリ名の横に「ゲスト」と、メニューに「設定」「ゲストを終了」だけを出す
import { useQueryClient } from "@tanstack/react-query";
import { DatabaseBackup, LogOut, Settings } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { AppMark } from "./AppMark";
import { authClient } from "./auth";
import { BackupDialog } from "./BackupDialog";
import { endGuest, useIsGuest } from "./guest";
import { Menu } from "./Menu";
import { findLearned } from "./queries";
import { UnsentButton } from "./Unsent";

export function AppHeader() {
  const guest = useIsGuest();
  return (
    <header className="app-bar">
      <div className="app-bar-inner">
        <span className="app-name">
          <Link className="title-link" to="/decks">
            <AppMark size={24} />
            Soraca
          </Link>
          {guest && (
            <span className="guest-badge">
              ゲスト
              <span className="wide-only">（タブを閉じると消えます）</span>
            </span>
          )}
        </span>
        <div className="app-bar-actions">
          {guest ? (
            <GuestMenu />
          ) : (
            <>
              <UnsentButton />
              <AppMenu />
            </>
          )}
        </div>
      </div>
    </header>
  );
}

// メニューの「設定」（設定画面へ）。設定画面で選んでも履歴を増やさない（「戻る」で設定画面に戻らないように）
function useSettingsItem() {
  const navigate = useNavigate();
  const here = useLocation().pathname === "/settings";
  return {
    label: "設定",
    icon: Settings,
    onSelect: () => here || navigate("/settings"),
  };
}

// ゲストのデータを消す（ログアウトと同じく App.tsx が /login へ移す）。キャッシュも消す
// （次のゲストに前のデータを一瞬見せない）
function GuestMenu() {
  const queryClient = useQueryClient();
  const settingsItem = useSettingsItem();
  return (
    <Menu
      label="メニュー"
      items={[
        settingsItem,
        "separator",
        {
          label: "ゲストを終了",
          icon: LogOut,
          onSelect: () => {
            if (!confirm("ゲストのデータはすべて消えます。終了しますか？"))
              return;
            endGuest();
            queryClient.removeQueries({ queryKey: ["guest"] });
          },
        },
      ]}
    />
  );
}

function AppMenu() {
  const queryClient = useQueryClient();
  const settingsItem = useSettingsItem();
  const [backup, setBackup] = useState(false);

  return (
    <>
      <Menu
        label="メニュー"
        items={[
          settingsItem,
          {
            label: "バックアップ",
            icon: DatabaseBackup,
            onSelect: () => setBackup(true),
          },
          "separator",
          {
            label: "ログアウト",
            icon: LogOut,
            onSelect: () => {
              // 未送信は端末に残るので、別のユーザーに見せないよう消す
              const unsent = findLearned(queryClient).length;
              if (
                unsent &&
                !confirm(
                  `未送信の変更が ${unsent} 件あります。ログアウトすると破棄されます。ログアウトしますか？`,
                )
              )
                return;
              queryClient.getMutationCache().clear();
              authClient.signOut();
            },
          },
        ]}
      />
      {backup && <BackupDialog onClose={() => setBackup(false)} />}
    </>
  );
}
