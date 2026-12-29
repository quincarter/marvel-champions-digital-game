/** Which places get the room beside the schemes: the same ones whatever can be used or is being selected. */
import { describe, expect, test, vi } from "vitest";
import type { BoardModel, EnvironmentPanel } from "../../../view/board-model.js";
import type { BoardDrawContext } from "../context.js";
import { takeBesideSchemes } from "./beside-schemes.js";

const drawn: { id: string; x: number; framed: boolean }[] = [];
const held: { id: string; x: number }[] = [];
vi.mock("./captive-tile.js", () => ({
  drawCaptive: (_ctx: unknown, rect: { x: number }, captive: { instanceId: string }): void =>
    void held.push({ id: captive.instanceId, x: rect.x }),
}));
vi.mock("./wide-tile.js", () => ({
  drawWideTile: (_ctx: unknown, rect: { x: number }, environment: { instanceId: string }, framed: boolean): void =>
    void drawn.push({ id: environment.instanceId, x: rect.x, framed }),
}));

const goalPlace = (instanceId: string): EnvironmentPanel =>
  ({
    instanceId,
    goal: { name: "threat", count: 1, max: 5, outcome: "win" },
    attachments: [],
    tuckedCount: 0,
    counters: [],
  }) as unknown as EnvironmentPanel;

const model = {
  environments: [goalPlace("medical"), goalPlace("surveillance"), goalPlace("tactical")],
  extraMainSchemes: [],
  sideSchemes: [],
} as unknown as BoardModel;

/** A phone's row with room for two of the three. */
const rect = { x: 0, y: 0, width: 260, height: 70 };

const draw = (usable: string | null, selection: "idle" | "paying", table = model) => {
  drawn.length = 0;
  held.length = 0;
  const ctx = {
    controller: { abilityLine: (id: string) => (id === usable ? "Use it" : null), selection: { kind: selection } },
    frame: { drawnBySchemes: new Set<string>() },
  } as unknown as BoardDrawContext;
  takeBesideSchemes(ctx, rect, table, { across: true, shares: true });
  return drawn.map(({ id, x, framed }) => ({ id, x, framed }));
};

describe("places beside the schemes, as a turn goes on", () => {
  test("two keep their slots when the third can be used, and when a payment opens", () => {
    const at = (tiles: ReturnType<typeof draw>) => tiles.map(({ id, x }) => [id, x]);
    const resting = draw(null, "idle");
    expect(resting.map((tile) => tile.id)).toEqual(["medical", "surveillance"]);
    expect(at(draw("tactical", "idle"))).toEqual(at(resting));
    expect(at(draw("tactical", "paying"))).toEqual(at(resting));
  });

  test("a captive has the first slot, and the most important place the next", () => {
    const captives = [{ instanceId: "odin" }] as unknown as BoardModel["captives"];
    const tiles = draw(null, "idle", { ...model, ...(captives ? { captives } : {}) });
    expect(held.map(({ id }) => id)).toEqual(["odin"]);
    expect(tiles.map(({ id }) => id)).toEqual(["medical"]);
    expect(tiles[0]!.x).toBeGreaterThan(held[0]!.x);
  });

  test("usable only draws the gold frame", () => {
    expect(draw("surveillance", "idle").map((tile) => tile.framed)).toEqual([false, true]);
    expect(draw("surveillance", "paying").map((tile) => tile.framed)).toEqual([false, false]);
  });
});
