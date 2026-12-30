// 学習の設定で選んだ範囲・順・枚数のとおりに出題する（docs/spec/study.md）
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Card } from "./queries";
import { StudyDialog } from "./StudyDialog";
import { loadPrefs, studyQueue } from "./study";

// jsdom には <dialog> の showModal がない
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};

// c0 は暗記済み、c2 は苦手
const cards = ["c0", "c1", "c2", "c3"].map(
  (id, i): Card => ({
    id,
    front: id,
    back: id,
    status: i === 0 ? "learned" : i === 2 ? "weak" : "unlearned",
    createdAt: i,
  }),
);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it("範囲（未暗記は苦手を含む）に入るカードを並べてから、枚数だけ選ぶ（0 と範囲より多い枚数はすべて）", () => {
  const queue = (limit: number) =>
    studyQueue(cards, {
      scope: "unlearned",
      order: "added",
      face: "front",
      limit,
    });
  expect(queue(2)).toEqual(["c1", "c2"]);
  expect(queue(0)).toEqual(["c1", "c2", "c3"]);
  expect(queue(9)).toEqual(["c1", "c2", "c3"]);
  expect(
    studyQueue(cards, {
      scope: "weak",
      order: "added",
      face: "front",
      limit: 0,
    }),
  ).toEqual(["c2"]);

  // 並べ替えが先なら、最後のカードも選ばれうる
  const random = vi.spyOn(Math, "random").mockReturnValue(0);
  expect(
    studyQueue(cards, {
      scope: "all",
      order: "shuffle",
      face: "front",
      limit: 2,
    }),
  ).toEqual(["c1", "c2"]);
  random.mockReturnValue(0.5);
  expect(
    studyQueue(cards, {
      scope: "all",
      order: "shuffle",
      face: "front",
      limit: 2,
    }),
  ).toContain("c3");
  random.mockRestore();
});

it("枚数を入れると出題するカードの数が変わり、開始すると覚える。空欄はすべて", () => {
  render(
    <MemoryRouter>
      <StudyDialog deck={{ id: "d1", name: "d", cards }} onClose={() => {}} />
    </MemoryRouter>,
  );
  const input = screen.getByLabelText("出題枚数");
  const count = () => document.querySelector(".study-count-num")?.textContent;
  const enter = (value: string) =>
    fireEvent.change(input, { target: { value } });
  expect(count()).toBe("3");
  enter("2");
  expect(count()).toBe("2");
  fireEvent.click(screen.getByRole("button", { name: "開始" }));
  expect(loadPrefs().limit).toBe(2);
  enter("0");
  expect(count()).toBe("3");
  enter("");
  expect(count()).toBe("3");
  fireEvent.click(screen.getByRole("button", { name: "開始" }));
  expect(loadPrefs().limit).toBe(0);
});

it("出題する面がない前の設定は、ほかの値を残して「表 → 裏」で読む", () => {
  localStorage.setItem(
    "soraca:prefs",
    JSON.stringify({ scope: "weak", order: "shuffle", limit: 5 }),
  );
  expect(loadPrefs()).toEqual({
    scope: "weak",
    order: "shuffle",
    face: "front",
    limit: 5,
  });
});
