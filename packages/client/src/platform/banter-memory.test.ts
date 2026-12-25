import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { banterMemory } from "./banter-memory.js";

const KEY = "mc-banter-memory";
const RECORD = { marks: [["half:v", 3]], said: [{ slot: 1, version: 3, lineId: "Not today." }] } as const;
const kept = new Map<string, string>();

beforeEach(() => {
  kept.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

test("keeps the last eight games", () => {
  for (let game = 1; game <= 9; game++) banterMemory().save(`g${game}`, RECORD);
  expect(banterMemory().load("g1")).toBeNull();
  expect(banterMemory().load("g9")).toEqual(RECORD);
});

test.each([
  "not json",
  "{}",
  "[null]",
  '[["g"]]',
  '[["g",null]]',
  '[["g",{"marks":5,"said":[]}]]',
  '[["g",{"marks":[null],"said":[]}]]',
  '[["g",{"marks":[],"said":{}}]]',
  '[["g",{"marks":[],"said":[null]}]]',
])("a damaged record %s is dropped, and the good one beside it kept", (stored) => {
  kept.set(KEY, stored);
  expect(banterMemory().load("g")).toBeNull();
  banterMemory().save("other", RECORD);
  expect(banterMemory().load("other")).toEqual(RECORD);
});
