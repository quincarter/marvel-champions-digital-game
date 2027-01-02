import { beforeEach, expect, it, vi } from "vitest";
import type { CharacterPanel, SchemePanel } from "../../../view/board-model.js";
import type { BoardDrawContext } from "../context.js";
import { attachmentItem, minionItem, playItem, schemeItem } from "./group-items.js";

const drawn = vi.hoisted(() => [] as unknown[][]);
const noted =
  (name: string) =>
  (...args: unknown[]) =>
    void drawn.push([name, ...args.slice(1)]);

vi.mock("../character-panel.js", () => ({
  ATTACHMENTS_FROM: 80,
  STATS_ABOVE: 60,
  STRIPS_FROM: 40,
  drawCharacter: () => {},
  isOwed: () => false,
  needsWords: (_ctx: unknown, chip: { exhausted?: boolean }) => chip.exhausted === true,
}));
vi.mock("../hand.js", () => ({ drawPayMark: () => {} }));
vi.mock("../stat-chip.js", () => ({ drawStatChip: () => {} }));
vi.mock("../zones.js", () => ({ drawAttachedCard: (...args: unknown[]) => noted("whole")(...args) }));
vi.mock("./health-bar.js", () => ({ drawHealthBar: () => {} }));
vi.mock("./marks.js", () => ({ drawCardMarks: () => {} }));
vi.mock("./play-area.js", () => ({ drawCounterBadges: () => {} }));
vi.mock("./scheme-tile.js", () => ({ saysMore: (_ctx: unknown, scheme: SchemePanel) => scheme.tuckedCount > 0 }));
vi.mock("./stacks.js", () => ({ paintStrip: () => {} }));
vi.mock("./tiles/tile-parts.js", () => ({ drawTilePlate: () => {} }));
vi.mock("./tiles/picture-tile.js", () => ({
  drawPictureTile: (...args: unknown[]) => noted("tile")(...args),
}));

beforeEach(() => void drawn.splice(0));

const at = (stackFront?: BoardDrawContext["stackFront"]) => ({ stackFront }) as BoardDrawContext;

it("draws a scheme's whole card smaller in front of a stack whose player asked for it, unless its tile says more", () => {
  const scheme = (tuckedCount: number) => schemeItem({ instanceId: "s", tuckedCount } as unknown as SchemePanel);
  // As wide as a phone's closed stack leaves it.
  const small = { x: 0, y: 0, width: 66, height: 47 };
  expect(scheme(0).hasCard(at(), small)).toBe(false);
  expect(scheme(0).hasCard(at("card"), small)).toBe(true);
  expect(scheme(1).hasCard(at("card"), small)).toBe(false);
});

it("shows an attachment as zoomed-in art with what it has to say, where the player asked for that", () => {
  const chip = { instanceId: "a", name: "Armor", counters: [{ name: "armor", count: 2 }], damage: 1, tucked: [] };
  const item = attachmentItem(chip as unknown as CharacterPanel["attachments"][number], "villain" as never);
  const rect = { x: 0, y: 0, width: 60, height: 84 };
  item.tile(at(), rect, rect);
  item.tile(at("art"), rect, rect);
  expect(drawn.map(([name]) => name)).toEqual(["whole", "tile"]);
  expect(drawn[1]![2]).toMatchObject({ instanceId: "a", name: "Armor", counters: [{ count: 2 }] });
  expect(drawn[1]![3]).toMatchObject({ host: "villain" });
});

it("keeps the tile of an attachment whose words would cover a small whole card, and only then", () => {
  const item = (chip: object) => attachmentItem({ tuckedCount: 0, ...chip } as never, "villain" as never);
  const small = { x: 0, y: 0, width: 28, height: 39 };
  expect(item({}).cramped!(small, at("card"))).toBe(false);
  expect(item({ exhausted: true }).cramped!(small, at("card"))).toBe(true);
  expect(item({ tuckedCount: 1 }).cramped!(small, at("card"))).toBe(true);
  expect(item({ exhausted: true }).cramped!({ ...small, width: 80, height: 112 }, at("card"))).toBe(false);
  expect(item({}).wholeAsTile!(at())).toBe(true);
  expect(item({}).wholeAsTile!(at("art"))).toBe(false);
});

it("keeps the tile in front of a stack where the whole card is too low to show what is attached to it", () => {
  const item = (attachments: object[]) =>
    playItem({ instanceId: "p", attachments, hp: null } as unknown as CharacterPanel, undefined);
  const low = { x: 0, y: 0, width: 53, height: 75 };
  expect(item([{ instanceId: "u" }]).cramped!(low, at())).toBe(true);
  expect(item([{ instanceId: "u" }]).cramped!({ ...low, height: 90 }, at())).toBe(false);
  expect(item([]).cramped!(low, at())).toBe(false);
});

it("keeps the tile where the whole card is too low to say it can be used", () => {
  const support = { instanceId: "p", attachments: [], hp: null } as unknown as CharacterPanel;
  expect(playItem(support, undefined).cramped!({ x: 0, y: 0, width: 25, height: 35 }, at())).toBe(true);
  expect(playItem(support, undefined).cramped!({ x: 0, y: 0, width: 36, height: 50 }, at())).toBe(false);
});

it("keeps the tile of a card with health where its whole card is too low to say it", () => {
  const ally = { instanceId: "p", attachments: [], hp: { current: 1, max: 3 } } as unknown as CharacterPanel;
  for (const item of [playItem(ally, undefined), minionItem({} as BoardDrawContext, ally)]) {
    expect(item.cramped!({ x: 0, y: 0, width: 36, height: 50 }, at())).toBe(true);
    expect(item.cramped!({ x: 0, y: 0, width: 53, height: 75 }, at())).toBe(false);
  }
});
