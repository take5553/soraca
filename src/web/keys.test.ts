// キーの割り当ての保存と読み込み（変えた動作だけを保存し、初期値に重ねる。ADR 0024）
import { beforeEach, expect, it } from "vitest";
import { type Combo, defaultKeys, loadKeys, mod, saveKeys } from "./keys";

const KEY = "soraca:keys";
const saved = () => JSON.parse(localStorage.getItem(KEY) ?? "null");
const arrow: Combo = {
  key: "ArrowRight",
  ctrl: false,
  alt: false,
  shift: false,
  meta: false,
};

beforeEach(() => localStorage.clear());

it("保存がなければ初期値。保存するのは初期値から変えた動作だけ", () => {
  expect(loadKeys()).toEqual(defaultKeys);
  saveKeys({ ...defaultKeys, forward: arrow });
  expect(saved()).toEqual({ forward: arrow });
  expect(loadKeys()).toEqual({ ...defaultKeys, forward: arrow });
  saveKeys(defaultKeys);
  expect(saved()).toEqual({});
});

it("前の形（全部の動作を保存し、苦手がない）でも、変えた割り当てを残し、苦手は初期値にする", () => {
  const { toggleWeak, ...old } = defaultKeys;
  localStorage.setItem(KEY, JSON.stringify({ ...old, forward: arrow }));
  expect(loadKeys()).toEqual({ ...defaultKeys, forward: arrow });
});

it("足した動作の初期値が、変えたキーとぶつかれば未割り当てにする", () => {
  const { toggleWeak, ...old } = defaultKeys;
  localStorage.setItem(KEY, JSON.stringify({ ...old, edit: mod("D") }));
  const keys = loadKeys();
  expect(keys.edit).toEqual(mod("D"));
  expect(keys.toggleWeak).toBeNull();
  // 未割り当てのまま保存し直しても、そのまま残る
  saveKeys(keys);
  expect(loadKeys()).toEqual(keys);
});

it("読めない値・知らない動作は無視し、その動作は初期値にする", () => {
  localStorage.setItem(
    KEY,
    JSON.stringify({ forward: "Enter", removed: arrow, backward: arrow }),
  );
  expect(loadKeys()).toEqual({ ...defaultKeys, backward: arrow });
  localStorage.setItem(KEY, "{");
  expect(loadKeys()).toEqual(defaultKeys);
});
