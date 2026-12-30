import { beforeEach, expect, it, vi } from "vitest";
import type { BoardModel, CharacterPanel } from "../../../view/board-model.js";
import { rectsOverlap, type Rect } from "../../../view/layout.js";
import type { BoardDrawContext } from "../context.js";
import { drawActiveVillain, placeLabels } from "./enemies.js";

const drawn = vi.hoisted(() => ({
  top: null as number | null,
  badges: [] as Rect[],
  notes: [] as Rect[],
  card: null as Rect | null,
}));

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
    options: { onStatBlock?: (top: number | null, covered: readonly Rect[]) => void },
  ) => options.onStatBlock?.(drawn.top, drawn.badges),
}));
vi.mock("../zones.js", () => ({
  drawTileChip: (_scene: unknown, spot: Rect) => drawn.notes.push(spot),
  drawDefeatedVillain: () => undefined,
  drawEnvironment: () => undefined,
}));

const card = { x: 180, y: 40, width: 104, height: 145 };

/** Where the notes over Rhino's card lie, with `boostCount` boost cards and `effects` on him. */
function notesOver(
  panel: Partial<CharacterPanel>,
  villainLabels: BoardDrawContext["villainLabels"] = "health",
  room: Rect = card,
): readonly Rect[] {
  const ctx = {
    villainLabels,
    frame: { hitRects: new Map(), statRects: new Map() },
    scene: {},
  } as unknown as BoardDrawContext;
  const villain = {
    ...{ instanceId: "rhino", boostCount: 0, effects: [], inactiveKeywords: [], attachments: [] },
    ...panel,
  } as unknown as CharacterPanel;
  const model = { villains: [] } as unknown as BoardModel;
  const placed = placeLabels(ctx, room, villain, model, { shape: "card" });
  drawActiveVillain(ctx, placed.card, villain, model, placed.labels);
  drawn.card = placed.card;
  return drawn.notes;
}

beforeEach(() => {
  drawn.top = null;
  drawn.badges = [];
  drawn.notes = [];
  drawn.card = null;
});

it("lays the note of his boost cards off his numbers and their bonuses", () => {
  // His ATK with a "+3" beside it, where the first note would lie.
  drawn.badges = [{ x: 184, y: 145, width: 74, height: 20 }];
  const notes = notesOver({ boostCount: 1 });
  expect(notes).toHaveLength(1);
  expect(rectsOverlap(notes[0]!, drawn.badges[0]!)).toBe(false);
});

it("starts his notes at his health and goes up, so few of them never reach his picture", () => {
  drawn.top = 160;
  const notes = notesOver({ boostCount: 1, effects: ["+1 ATK"] });
  expect(notes.map(({ y }) => y)).toEqual([143, 126]);
});

it('leaves "Can\'t be hurt" to his health bar', () => {
  expect(notesOver({ unhurtable: true, hp: { current: 12, max: 12 } })).toEqual([]);
  expect(notesOver({ unhurtable: true, hp: null })).toHaveLength(1);
});

it.each(["above", "below"] as const)("has all his labels off his card with the setting at %s", (place) => {
  const notes = notesOver({ unhurtable: true, hp: { current: 12, max: 12 }, boostCount: 1 }, place, {
    ...card,
    width: 160,
    height: 224,
  });
  expect(notes).toHaveLength(2);
  for (const note of notes) expect(rectsOverlap(note, drawn.card!)).toBe(false);
});

it("keeps a note above the plates over his health", () => {
  // Numbers down to y 88, and his plates from y 116: room for one line of notes between them.
  drawn.badges = [{ x: 180, y: 64, width: 104, height: 24 }];
  drawn.top = 116;
  const [note] = notesOver({ boostCount: 1 });
  expect(note!.y + note!.height).toBeLessThanOrEqual(116);
  expect(rectsOverlap(note!, drawn.badges[0]!)).toBe(false);
});
