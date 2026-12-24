// P3-2 保存・削除・読み込みは、サーバーが済んだと返してから済んだと見せ、失敗したら失敗と見せる（docs/guarantees.md）。
// 画面ごとに、サーバーの応答を止めておき、返す前・2xx・失敗（状態コード・通信エラー）での見え方を確かめる
import { QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from "vitest";
import { BackupDialog } from "./BackupDialog";
import { CardDialog } from "./CardDialog";
import { ConfirmDeleteDialog } from "./ConfirmDialog";
import { DeckNameDialog } from "./DeckNameDialog";
import { DeleteAccountDialog } from "./DeleteAccountDialog";
import { createQueryClient, useDeleteCard, useDeleteDeck } from "./queries";
import { SignUpPage } from "./SignUpPage";

// jsdom には <dialog> の showModal がない
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};

// fetch は応答を止めておき、テストが server.reply で返す（セッションの取得はログインしていないと返す）。
// Better Auth のクライアントは作ったときの fetch を使い続けるので、import より前に差し替える
const server = vi.hoisted(() => {
  const s: { reply?: (r: Response | Error) => void } = {};
  vi.stubGlobal("fetch", (input: RequestInfo | URL) =>
    String(input instanceof Request ? input.url : input).includes(
      "/get-session",
    )
      ? Promise.resolve(Response.json(null))
      : new Promise<Response>((resolve, reject) => {
          s.reply = (r) => (r instanceof Error ? reject(r) : resolve(r));
        }),
  );
  return s;
});
const alert = vi.fn();
vi.stubGlobal("alert", alert);
vi.stubGlobal("confirm", () => true);

beforeEach(() => {
  server.reply = undefined;
  alert.mockClear();
});
afterEach(cleanup);

// サーバーが受け取るまで待ってから返す
async function respond(r: Response | Error) {
  await waitFor(() => expect(server.reply).toBeDefined());
  await act(async () => server.reply?.(r));
}

function renderUi(ui: ReactNode) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <Routes>
          <Route path="/" element={ui} />
          <Route path="/decks/:id" element={<p>デッキの画面</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

function DeleteDeck({ onClose }: { onClose: () => void }) {
  const remove = useDeleteDeck();
  return (
    <ConfirmDeleteDialog
      title="デッキを削除しますか？"
      target="d"
      message="m"
      onConfirm={() => remove.mutateAsync("d1")}
      onClose={onClose}
    />
  );
}

function DeleteCard({ onClose }: { onClose: () => void }) {
  const remove = useDeleteCard();
  return (
    <ConfirmDeleteDialog
      title="カードを削除しますか？"
      target="c"
      message="m"
      onConfirm={() => remove.mutateAsync("c1")}
      onClose={onClose}
    />
  );
}

const card = {
  id: "c1",
  front: "a",
  back: "b",
  status: "unlearned" as const,
  createdAt: 0,
};

// ui は画面、run は保存などの操作、done は済んだと見せたか。読み込みは確認（confirm）で「はい」を選ぶ
const cases: {
  name: string;
  ui: (onClose: () => void) => ReactNode;
  run: () => void;
  done: (onClose: Mock<() => void>) => boolean;
}[] = [
  {
    name: "デッキを作る（済んだらデッキの画面へ移る）",
    ui: (onClose) => <DeckNameDialog onClose={onClose} />,
    run: () => {
      fireEvent.change(screen.getByLabelText("デッキ名"), {
        target: { value: "d" },
      });
      click("作る");
    },
    done: () => screen.queryByText("デッキの画面") !== null,
  },
  {
    name: "デッキの名前を変える",
    ui: (onClose) => (
      <DeckNameDialog deck={{ id: "d1", name: "d" }} onClose={onClose} />
    ),
    run: () => click("保存"),
    done: (onClose) => onClose.mock.calls.length > 0,
  },
  {
    name: "デッキを削除する",
    ui: (onClose) => <DeleteDeck onClose={onClose} />,
    run: () => click("削除する"),
    done: (onClose) => onClose.mock.calls.length > 0,
  },
  {
    name: "カードを追加する",
    ui: (onClose) => <CardDialog deckId="d1" onClose={onClose} />,
    run: () => {
      fireEvent.change(screen.getByLabelText("表（問題）"), {
        target: { value: "a" },
      });
      fireEvent.change(screen.getByLabelText("裏（答え）"), {
        target: { value: "b" },
      });
      click("追加");
    },
    done: (onClose) => onClose.mock.calls.length > 0,
  },
  {
    name: "カードを編集する",
    ui: (onClose) => <CardDialog deckId="d1" card={card} onClose={onClose} />,
    run: () => click("保存"),
    done: (onClose) => onClose.mock.calls.length > 0,
  },
  {
    name: "カードを削除する",
    ui: (onClose) => <DeleteCard onClose={onClose} />,
    run: () => click("削除する"),
    done: (onClose) => onClose.mock.calls.length > 0,
  },
  {
    name: "バックアップを読み込む",
    ui: (onClose) => <BackupDialog onClose={onClose} />,
    run: () => {
      const backup = { version: 3, decks: [], cards: [] };
      const file = new File([JSON.stringify(backup)], "b.json");
      const input = document.querySelector('input[type="file"]');
      if (!input) throw new Error("ファイルの入力欄がありません");
      fireEvent.change(input, { target: { files: [file] } });
    },
    done: (onClose) => onClose.mock.calls.length > 0,
  },
];

const ok = () => Response.json({ id: "new", decks: 0, cards: 0 });
const failures: [string, () => Response | Error, string][] = [
  [
    "失敗の状態コード",
    () => Response.json({ error: "保存できません" }, { status: 500 }),
    "保存できません",
  ],
  ["通信エラー", () => new TypeError("Failed to fetch"), "Failed to fetch"],
];

describe("P3-2 保存・削除・読み込みの見え方", () => {
  for (const c of cases) {
    it(`${c.name}: サーバーが済んだと返すまでは済んだと見せない`, async () => {
      const closed = vi.fn();
      renderUi(c.ui(closed));
      c.run();
      await waitFor(() => expect(server.reply).toBeDefined());
      expect(c.done(closed)).toBe(false);
      await respond(ok());
      await waitFor(() => expect(c.done(closed)).toBe(true));
      expect(alert).not.toHaveBeenCalled();
    });

    for (const [kind, failure, message] of failures)
      it(`${c.name}: ${kind}なら知らせ、済んだと見せない`, async () => {
        const closed = vi.fn();
        renderUi(c.ui(closed));
        c.run();
        await respond(failure());
        await waitFor(() =>
          expect(alert).toHaveBeenCalledWith(expect.stringContaining(message)),
        );
        expect(c.done(closed)).toBe(false);
        expect(document.querySelector("dialog")).not.toBeNull();
      });
  }

  // 済むとセッションを読み直し、App.tsx が移す（この画面は済んだとは見せない）
  for (const name of ["同意してはじめる", "同意しない"])
    it(`同意画面の「${name}」: サーバーが返すまでは押せず、失敗したら知らせる`, async () => {
      renderUi(<SignUpPage />);
      click(name);
      await waitFor(() => expect(server.reply).toBeDefined());
      const button = screen.getByRole("button", { name });
      expect(button).toHaveProperty("disabled", true);
      await respond(
        Response.json({ error: "保存できません" }, { status: 500 }),
      );
      expect((await screen.findByRole("alert")).textContent).toContain(
        "保存できません",
      );
      expect(button).toHaveProperty("disabled", false);
    });

  // 削除が済むとセッションが消え、App.tsx がログイン画面へ移す（このモーダルは済んだとは見せない）
  it("アカウントを削除する: サーバーが返すまでは押せず、失敗したら知らせて開いたままにする", async () => {
    renderUi(<DeleteAccountDialog email="me@example.com" onClose={vi.fn()} />);
    click("削除する");
    await waitFor(() => expect(server.reply).toBeDefined());
    const button = screen.getByRole("button", { name: "削除する" });
    expect(button).toHaveProperty("disabled", true);
    await respond(
      Response.json({ message: "削除できません" }, { status: 500 }),
    );
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        expect.stringContaining("削除できません"),
      ),
    );
    expect(button).toHaveProperty("disabled", false);
    expect(document.querySelector("dialog")).not.toBeNull();
  });
});
