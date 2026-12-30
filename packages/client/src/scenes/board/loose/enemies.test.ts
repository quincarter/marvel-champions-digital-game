import { beforeEach, expect, it, vi } from "vitest";
import type { BoardModel, CharacterPanel } from "../../../view/board-model.js";
import { rectsOverlap, type Rect } from "../../../view/layout.js";
import type { BoardDrawContext } from "../context.js";
import { heldBadge } from "./card-group.js";
import { drawActiveVillain, drawActiveVillainTile, drawGroupedVillain, placeLabels } from "./enemies.js";

const drawn = vi.hoisted(() => ({
  top: null as number | null,
  badges: [] as Rect[],
  notes: [] as Rect[],
  card: null as Rect | null,
  shaken: [] as unknown[],
  tile: null as { panel: CharacterPanel; lead: readonly { words: string }[] } | null,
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
vi.mock("./card-group.js", async (original) => ({
  ...(await original<typeof import("./card-group.js")>()),
  drawBesideGroups: (ctx: unknown, _id: unknown, { draw }: { draw: (at: unknown) => void }) => draw(ctx),
  drawHeld: () => undefined,
}));
vi.mock("./struck-card.js", () => ({
  shakeStruck: (ctx: BoardDrawContext, _id: unknown, from: number) =>
    drawn.shaken.push(...(ctx.scene.children?.list.slice(from) ?? [])) > -1,
}));
vi.mock("./tiles/picture-tile.js", () => ({
  drawPictureTile: (
    _ctx: unknown,
    _rect: unknown,
    panel: CharacterPanel,
    { lead = [] }: { lead?: readonly { words: string }[] } = {},
  ) => {
    drawn.tile = { panel, lead };
  },
}));
vi.mock("../zones.js", () => ({
  drawTileChip: (scene: { children?: { list: unknown[] } }, spot: Rect) => {
    drawn.notes.push(spot);
    scene.children?.list.push(spot);
  },
  drawDefeatedVillain: () => undefined,
  drawEnvironment: () => undefined,
}));

const card = { x: 180, y: 40, width: 104, height: 145 };

/** Where the notes over Rhino's card lie, with `boostCount` boost cards and `effects` on him. */
function notesOver(
  panel: Partial<CharacterPanel>,
  villainLabels: BoardDrawContext["villainLabels"] = "health",
  room: Rect = card,
  covered: readonly Rect[] = [],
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
  drawActiveVillain(ctx, placed.card, villain, model, placed.labels, covered);
  drawn.card = placed.card;
  return drawn.notes;
}

beforeEach(() => {
  drawn.top = null;
  drawn.badges = [];
  drawn.notes = [];
  drawn.card = null;
  drawn.shaken = [];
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

it("keeps his labels off the badge of the cards attached to him", () => {
  const badge = { x: 241, y: 107, width: 40, height: 30 };
  drawn.top = 145;
  expect(notesOver({ boostCount: 1 }).some((note) => rectsOverlap(note, badge))).toBe(true);
  drawn.notes = [];
  expect(notesOver({ boostCount: 1 }, "health", card, [badge]).some((note) => rectsOverlap(note, badge))).toBe(false);
});

it("keeps his labels off that badge as the table draws him with one card attached", () => {
  drawn.top = 145;
  const panel = {
    ...{ instanceId: "rhino", cardType: "villain", boostCount: 3, effects: ["+1 ATK"], inactiveKeywords: [] },
    attachments: [{ instanceId: "charge" }],
  } as unknown as CharacterPanel;
  const frame = { hitRects: new Map(), statRects: new Map(), cardArt: new Map() };
  const ctx = {
    ...{ villainLabels: "health", frame, stacks: { opened: null }, scene: { children: { list: [] } } },
    controller: { selection: { kind: "idle" } },
  } as unknown as BoardDrawContext;
  drawGroupedVillain(ctx, card, panel, { villains: [] } as unknown as BoardModel, null);
  expect(drawn.notes).toHaveLength(2);
  const { at } = heldBadge(card, card, "whole");
  for (const note of drawn.notes) expect(rectsOverlap(note, at)).toBe(false);
  expect(frame.cardArt.get("rhino")).toEqual(drawn.notes);
});

/** What the tile of a villain nothing can hurt still says, with two boost cards, and the labels drawn off it. */
function tileSaying(villainLabels: BoardDrawContext["villainLabels"], room: Rect) {
  const villain = {
    ...{ instanceId: "rhino", subtitle: "", boostCount: 2, effects: ["+1 ATK"], inactiveKeywords: [], attachments: [] },
    unhurtable: true,
  } as unknown as CharacterPanel;
  const seat = { panel: villain, active: true, activationOrder: null, areaLabel: null };
  const frame = { hitRects: new Map(), statRects: new Map(), cardArt: new Map() };
  const ctx = { villainLabels, frame, scene: { children: { list: [] } } } as unknown as BoardDrawContext;
  drawActiveVillainTile(ctx, room, villain, {
    villains: [seat, { ...seat, panel: { instanceId: "klaw" } }],
  } as unknown as BoardModel);
  const { panel, lead } = drawn.tile!;
  const onTile = [panel.unhurtable, panel.boostCount > 0, panel.effects.length > 0, lead.length > 0];
  // The labels off his tile shake and leave with him.
  expect(drawn.shaken).toEqual(drawn.notes);
  expect(frame.cardArt.get("rhino") ?? []).toEqual(drawn.notes);
  return { onTile: onTile.filter(Boolean).length, off: drawn.notes.length };
}

it("says each label once, on a tile or off it", () => {
  const all = tileSaying("health", { x: 0, y: 0, width: 110, height: 200 });
  expect(all).toEqual({ onTile: 4, off: 0 });
  // A narrow tile has no line for them all, and a low one gives up none of its height.
  for (const room of [
    { x: 0, y: 0, width: 110, height: 200 },
    { x: 0, y: 0, width: 300, height: 200 },
    { x: 0, y: 0, width: 110, height: 70 },
  ]) {
    drawn.notes = [];
    drawn.shaken = [];
    const { onTile, off } = tileSaying("above", room);
    expect(onTile + off, JSON.stringify(room)).toBe(4);
    if (room.height === 200) expect(off).toBeGreaterThan(0);
    else expect(off).toBe(0);
  }
});
