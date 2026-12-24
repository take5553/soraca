// 状態（未暗記・苦手・暗記済み）の切り替えの送信（docs/adr/0007）: 送り直し・4xx・順番・閉じる前の未送信の復元
import {
  dehydrate,
  hydrate,
  MutationObserver,
  QueryClient,
} from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  findStatus,
  type StatusVars,
  setStatusDefaults,
  statusKey,
} from "./queries";

// fetch の応答を順に返す（"net" は通信エラー）。足りなければ 204
let replies: ("net" | number)[] = [];
const sent: string[] = [];
vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
  const reply = replies.shift() ?? 204;
  sent.push(`${url.split("/").pop()}:${JSON.parse(String(init.body)).status}`);
  if (reply === "net") throw new TypeError("Failed to fetch");
  return reply === 204
    ? new Response(null, { status: 204 })
    : Response.json({ error: "カードが見つかりません" }, { status: reply });
});
afterEach(() => {
  replies = [];
  sent.length = 0;
});

function newClient() {
  const qc = new QueryClient();
  setStatusDefaults(qc);
  // 送り直しの間隔を縮める
  qc.setMutationDefaults(statusKey, {
    ...qc.getMutationDefaults(statusKey),
    retryDelay: 0,
  });
  return qc;
}

const vars = (
  id: string,
  status: StatusVars["status"] = "learned",
): StatusVars => ({
  userId: "u",
  id,
  status,
  deckId: "d",
  deckName: "デッキ",
  front: id,
});

const toggle = (qc: QueryClient, v: StatusVars) =>
  new MutationObserver<void, Error, StatusVars>(qc, {
    mutationKey: statusKey,
  })
    .mutate(v)
    .catch(() => {});

describe("状態の切り替えの送信", () => {
  it("P3-1 通信エラーは 10 回まで送り直し、だめなら未送信に残す。成功したら消す", async () => {
    const qc = newClient();
    replies = Array(11).fill("net");
    await toggle(qc, vars("a"));
    expect(sent).toHaveLength(11);
    expect(findStatus(qc, "error")).toHaveLength(1);

    // 同じカードを切り替え直すと古い未送信は消え、成功したものも残らない
    await toggle(qc, vars("a", "unlearned"));
    expect(findStatus(qc)).toHaveLength(0);
  });

  it("4xx は送り直さない", async () => {
    const qc = newClient();
    replies = [404];
    await toggle(qc, vars("a"));
    expect(sent).toHaveLength(1);
    expect(findStatus(qc, "error")[0].state.error?.message).toBe(
      "カードが見つかりません",
    );
  });

  it("押した順に 1 件ずつ送る", async () => {
    const qc = newClient();
    replies = ["net"];
    await Promise.all([
      toggle(qc, vars("a")),
      toggle(qc, vars("b")),
      toggle(qc, vars("a", "unlearned")),
    ]);
    expect(sent).toEqual([
      "a:learned",
      "a:learned",
      "b:learned",
      "a:unlearned",
    ]);
  });

  it("P3-1 閉じる前の未送信を復元し、送信中だったものだけ送り直す", async () => {
    const old = newClient();
    replies = [404];
    await toggle(old, vars("failed"));
    // 送信中のまま閉じたもの（送り直しを止めておく）
    old.setMutationDefaults(statusKey, {
      ...old.getMutationDefaults(statusKey),
      retryDelay: 60_000,
    });
    replies = ["net"];
    toggle(old, vars("pending"));
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    const saved = JSON.parse(
      JSON.stringify(
        dehydrate(old, {
          shouldDehydrateMutation: (m) =>
            m.state.status === "pending" || m.state.status === "error",
        }),
      ),
    );
    old.getMutationCache().clear();

    const qc = newClient();
    hydrate(qc, saved);
    sent.length = 0;
    await Promise.all(findStatus(qc, "pending").map((m) => m.continue()));
    expect(sent).toEqual(["pending:learned"]);
    expect(findStatus(qc).map((m) => m.state.variables?.id)).toEqual([
      "failed",
    ]);
  });
});
