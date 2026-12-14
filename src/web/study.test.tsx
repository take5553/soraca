// 学習の設定で選んだ範囲・順・枚数のとおりに出題する（docs/spec/study.md）
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StudyDialog } from "./StudyDialog";
import { loadPrefs, studyQueue } from "./study";

// jsdom には <dialog> の showModal がない
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};

// c0 だけ暗記済み
const cards = ["c0", "c1", "c2", "c3"].map((id, i) => ({
  id,
  front: id,
  back: id,
  learned: i === 0,
  createdAt: i,
}));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it("範囲に入るカードを並べてから、枚数だけ選ぶ（0 と範囲より多い枚数はすべて）", () => {
  const queue = (limit: number) =>
    studyQueue(cards, { scope: "unlearned", order: "added", limit });
  expect(queue(2)).toEqual(["c1", "c2"]);
  expect(queue(0)).toEqual(["c1", "c2", "c3"]);
  expect(queue(9)).toEqual(["c1", "c2", "c3"]);

  // 並べ替えが先なら、最後のカードも選ばれうる
  const random = vi.spyOn(Math, "random").mockReturnValue(0);
  expect(
    studyQueue(cards, { scope: "all", order: "shuffle", limit: 2 }),
  ).toEqual(["c1", "c2"]);
  random.mockReturnValue(0.5);
  expect(
    studyQueue(cards, { scope: "all", order: "shuffle", limit: 2 }),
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
