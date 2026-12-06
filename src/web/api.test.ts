// P3-2 保存・削除・読み込みは、サーバーが済んだと返してから済んだと見せ、失敗したら失敗と見せる（docs/guarantees.md）。
// 画面はサーバーへの変更（Better Auth の口を使うアカウントの削除を除く）をすべて call を通して待ち、済んだら閉じ、投げたら知らせて開いたままにする
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { ApiError, call, client } from "./api";

let reply: () => Promise<Response>;
vi.stubGlobal("fetch", () => reply());

// 本文を持てない状態コード
const noBody = new Set([204, 205, 304]);
const respond = (status: number, body: unknown) =>
  new Response(noBody.has(status) ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const save = () =>
  call(client.decks.$post({ json: { name: "d" } })).then(
    () => "done",
    (e: unknown) => e,
  );

describe("P3-2 サーバーへの変更の結果", () => {
  it("2xx のときだけ済んだとし、それ以外の状態コードでは状態コードとサーバーの文言で投げる", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 200, max: 599 }), async (status) => {
        reply = async () => respond(status, { error: "保存できません" });
        const result = await save();
        if (status < 300) expect(result).toBe("done");
        else {
          expect(result).toBeInstanceOf(ApiError);
          expect(result).toMatchObject({ status });
          if (!noBody.has(status))
            expect((result as ApiError).message).toBe("保存できません");
        }
      }),
    );
  });

  it("JSON でない失敗の応答（プロキシのエラーページなど）でも投げる", async () => {
    reply = async () =>
      new Response("<html>Bad Gateway</html>", {
        status: 502,
        headers: { "content-type": "text/html" },
      });
    expect(await save()).toMatchObject({ status: 502 });
  });

  it("通信エラーでは投げる", async () => {
    reply = async () => {
      throw new TypeError("Failed to fetch");
    };
    expect(await save()).toBeInstanceOf(TypeError);
  });
});
