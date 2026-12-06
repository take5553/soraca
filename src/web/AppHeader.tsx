// 画面上部のバー。左にアプリ名（押すとデッキ一覧へ）、右に未送信の件数（あれば）と「…」メニュー（設定、バックアップの保存・復元・形式、ログアウト）。
// ゲストのときは、アプリ名の横に「ゲスト」と、メニューに「設定」「ゲストを終了」だけを出す
import { useQueryClient } from "@tanstack/react-query";
import { Download, FileBraces, LogOut, Settings, Upload } from "lucide-react";
import { useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { backupSchemaPath } from "../shared/schema";
import { AppMark } from "./AppMark";
import { authClient } from "./auth";
import { exportBackup, importBackup } from "./backup";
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
  const fileRef = useRef<HTMLInputElement>(null);
  const settingsItem = useSettingsItem();

  async function onImport(file: File) {
    try {
      if (await importBackup(file)) await queryClient.invalidateQueries();
    } catch (e) {
      alert(`読み込めませんでした: ${(e as Error).message}`);
    }
  }

  return (
    <>
      <Menu
        label="メニュー"
        items={[
          settingsItem,
          "separator",
          {
            label: "バックアップを保存（JSON）",
            icon: Download,
            onSelect: () =>
              exportBackup().catch((e) =>
                alert(`書き出せませんでした: ${e.message}`),
              ),
          },
          {
            label: "バックアップから元に戻す",
            icon: Upload,
            onSelect: () => fileRef.current?.click(),
          },
          {
            // 他のアプリとの変換を AI に頼むとき、データと一緒に渡してもらう仕様書（JSON Schema）
            label: "バックアップの形式（AI で変換するとき）",
            icon: FileBraces,
            onSelect: () => window.open(backupSchemaPath, "_blank", "noopener"),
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
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onImport(file);
        }}
      />
    </>
  );
}
