import type { InstanceId } from "@mc/engine";
import { expect, it, vi } from "vitest";
import { StackState, type StackGroup } from "../../../view/stack-state.js";
import type { BoardDrawContext } from "../context.js";
import { drawHeld } from "./card-group.js";

vi.mock("phaser", () => ({ default: {}, BlendModes: {} }));
vi.mock("../../../ui/hold-target.js", () => ({ bindDragSurface: () => {} }));
vi.mock("../../../ui/tap.js", () => ({ onTap: () => {} }));
vi.mock("./hand-fan.js", () => ({ clipFan: () => {} }));
vi.mock("./stacks.js", () => ({}));
vi.mock("../stat-chip.js", () => ({ drawSmallWords: () => {} }));
vi.mock("../../../ui/widgets.js", () => ({ fitText: () => {} }));

const ids = ["armor", "blaster"] as InstanceId[];
const rect = { x: 0, y: 0, width: 80, height: 110 };

/** A question about what lies under a "+2" badge, on a table with `cardGroups`: the group out, and the sounds made. */
function askedAbout(group: StackGroup, cardGroups: object) {
  const sound = vi.fn();
  const stacks = new StackState(() => {}, sound);
  const graphics = {
    fillStyle: () => graphics,
    lineStyle: () => graphics,
    fillRoundedRect() {},
    strokeRoundedRect() {},
  };
  const ctx = {
    stacks,
    cardGroups,
    scene: { add: { graphics: () => graphics }, children: { list: [] } },
    frame: { hitRects: new Map(), cardActivate: new Map(), focusRects: new Map() },
    controller: { selection: { kind: "choosing" } },
  } as unknown as BoardDrawContext;
  const draw = (asked: readonly string[] | null) => {
    stacks.asks(asked, "p1");
    drawHeld(ctx, { id: "minion" as InstanceId, held: { group, ids, usable: false } }, rect, rect, "whole");
  };
  draw(null);
  draw(null);
  draw(ids);
  return { opened: stacks.opened, sounds: sound.mock.calls.length };
}

it("a question about what a badge holds fans it out", () => {
  expect(askedAbout("on:minion" as StackGroup, { opens: true })).toEqual({ opened: "on:minion", sounds: 1 });
});

it("opens nothing, and makes no sound, where the table has no room for the badge's cards", () => {
  expect(askedAbout("on:minion" as StackGroup, { opens: false })).toEqual({ opened: null, sounds: 0 });
  expect(askedAbout("attached", { opens: true, stays: ["attached"] })).toEqual({ opened: null, sounds: 0 });
});
