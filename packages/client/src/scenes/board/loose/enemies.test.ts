import { expect, it, vi } from "vitest";
import type { BoardModel, CharacterPanel } from "../../../view/board-model.js";
import { rectsOverlap, type Rect } from "../../../view/layout.js";
import type { BoardDrawContext } from "../context.js";
import { drawActiveVillain } from "./enemies.js";

const drawn = vi.hoisted(() => ({ badges: [] as Rect[], notes: [] as Rect[] }));

vi.mock("phaser", () => {
  const anything: unknown = new Proxy(function () {}, {
    get: (_target, key) => (key === "prototype" ? {} : key === Symbol.toPrimitive ? () => 0 : anything),
    construct: () => ({}),
  });
  return { default: anything };
});
vi.mock("../../../ui/rex.js", () => ({ setMask: () => undefined, rexUI: {} }));
vi.mock("../../../session.js", () => ({ appSession: () => ({}) }));
vi.mock("../character-panel.js", () => ({
  drawCharacter: (
    _ctx: unknown,
    _card: unknown,
    _panel: unknown,
    options: { onStatBlock?: (top: number, covered: readonly Rect[]) => void },
  ) => options.onStatBlock?.(0, drawn.badges),
}));
vi.mock("../zones.js", () => ({
  drawTileChip: (_scene: unknown, spot: Rect) => drawn.notes.push(spot),
  drawDefeatedVillain: () => undefined,
  drawEnvironment: () => undefined,
}));

it("lays the note of his boost cards off his numbers and their bonuses", () => {
  const card = { x: 180, y: 40, width: 104, height: 145 };
  // His ATK with a "+3" beside it, where the first note would lie.
  drawn.badges = [{ x: 184, y: 74, width: 74, height: 20 }];
  const ctx = { frame: { hitRects: new Map(), statRects: new Map() }, scene: {} } as unknown as BoardDrawContext;
  const villain = {
    ...{ instanceId: "rhino", boostCount: 1, effects: [], inactiveKeywords: [], attachments: [] },
  } as unknown as CharacterPanel;
  drawActiveVillain(ctx, card, villain, { villains: [] } as unknown as BoardModel);
  expect(drawn.notes).toHaveLength(1);
  expect(rectsOverlap(drawn.notes[0]!, drawn.badges[0]!)).toBe(false);
});
