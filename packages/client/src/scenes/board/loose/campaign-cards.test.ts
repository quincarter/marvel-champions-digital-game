/** A card on the hero that counts toward something, where it lies in the play area and where it lies on the hero. */
import { beforeEach, expect, it, vi } from "vitest";
import type { CountedCard } from "../../../view/counted-cards.js";
import type { BoardDrawContext } from "../context.js";
import { countedItem, drawCountedCard, drawCountedTiles } from "./campaign-cards.js";
import { paintStrip } from "./stacks.js";
import { drawTilePlate } from "./tiles/tile-parts.js";

vi.mock("../../../art/card-art.js", () => ({ drawArt: vi.fn() }));
vi.mock("../character-panel.js", () => ({}));
vi.mock("../hand.js", () => ({}));
vi.mock("../selection.js", () => ({}));
vi.mock("../slide-tag.js", () => ({ slidesAs: vi.fn() }));
vi.mock("./group-items.js", () => ({}));
vi.mock("./stacks.js", () => ({ paintStrip: vi.fn((...args: unknown[]) => (args[4] as (dim: number) => void)(1)) }));
vi.mock("./tiles/tile-parts.js", () => ({
  drawTileArt: vi.fn(),
  drawTileName: vi.fn(),
  drawTilePlate: vi.fn(),
  shadeUnderName: vi.fn(),
}));

const gaze = {
  chip: {
    instanceId: "gaze",
    art: null,
    name: "Hypnotic Gaze",
    counters: [{ name: "charm", count: 4 }],
    counterGoals: { charm: 5 },
  },
  mark: { kind: "countdown", words: "4 OF 5", tone: "danger" },
} as unknown as CountedCard;
const ctx = {
  scene: { children: { list: [] }, add: { graphics: () => ({}) } },
  art: { request: () => null },
  frame: { inPlay: new Map() },
} as unknown as BoardDrawContext;
const at = { x: 0, y: 0, width: 100, height: 140 };
const painted = () => vi.mocked(paintStrip).mock.calls[0]![3];

beforeEach(() => vi.clearAllMocks());

it("answers for the hero only where it lies on the hero", () => {
  drawCountedCard(ctx, gaze, at, "hero" as never);
  expect(painted()).toMatchObject({ host: "hero", usable: false });
  for (const draw of [
    () => drawCountedTiles(ctx, [at], [gaze]),
    () => countedItem(gaze).whole(ctx, at, at),
    () => countedItem(gaze).tile(ctx, at, at),
    () => countedItem(gaze).strip(ctx, at, at),
  ]) {
    vi.clearAllMocks();
    draw();
    expect(painted()).not.toHaveProperty("host");
    expect(painted().usable).toBe(true);
  }
});

it("keeps its count in sight under its neighbor in a group", () => {
  const shown = { ...at, width: 26 };
  countedItem(gaze).strip(ctx, at, shown);
  const [, plate, words, tone] = vi.mocked(drawTilePlate).mock.calls[0]!;
  expect([words, tone]).toEqual(["4/5", "danger"]);
  expect(plate.x + plate.width).toBeLessThanOrEqual(shown.width);
});
