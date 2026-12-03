import { describe, expect, test, vi } from "vitest";
import type { EngineDeps, GameState, InstanceId } from "@mc/engine";

const modifiers = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock("@mc/engine", async (original) => ({
  ...(await original<typeof import("@mc/engine")>()),
  modifiersFor: (_s: unknown, _d: unknown, _t: unknown, stat: string) =>
    modifiers.list.filter((m) => (m as { stat: string }).stat === stat),
}));

import { traitBoostNotes } from "./trait-boost-notes.js";

const spec = {
  kind: "conditional",
  if: { kind: "hasTrait", of: { kind: "yourIdentity" }, trait: "AERIAL" },
  then: { kind: "const", value: 2 },
  else: { kind: "const", value: 1 },
};
const read = (): readonly string[] =>
  traitBoostNotes({} as GameState, {} as EngineDeps, "ally" as unknown as InstanceId);

/** The branch is the engine's resolved amount, since the predicate's card (the hero) is not the one that is boosted. */
describe("traitBoostNotes branch", () => {
  test("an ally boosted by the hero's trait: the then branch was taken, so the note shows", () => {
    modifiers.list = [{ stat: "def", amount: 2, amountSpec: spec, origin: "constant", sourceInstanceId: null }];
    expect(read()).toEqual(["+1 DEF from Aerial"]);
  });
  test("the else branch was taken: no note", () => {
    modifiers.list = [{ stat: "def", amount: 1, amountSpec: spec, origin: "constant", sourceInstanceId: null }];
    expect(read()).toEqual([]);
  });
});
