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
vi.mock("./scheme-tile.js", () => ({
  paintWholeScheme: () => {},
  saysMore: (_ctx: unknown, scheme: SchemePanel) => scheme.tuckedCount > 0,
}));
vi.mock("./stacks.js", () => ({ paintStrip: () => {} }));
vi.mock("./tiles/tile-parts.js", () => ({ drawTilePlate: (...args: unknown[]) => noted("plate")(...args) }));
vi.mock("./tiles/picture-tile.js", () => ({
  drawPictureTile: (...args: unknown[]) => noted("tile")(...args),
}));

beforeEach(() => void drawn.splice(0));

const at = (stackFront?: BoardDrawContext["stackFront"]) =>
  ({
    stackFront,
    controller: {
      abilityLine: (id: string) => (id === "usable" ? "Use it" : null),
      formLockedAbilityLine: (id: string) => (id === "locked" ? "Alter-Ego only" : null),
      refusedAbilityLines: (id: string) => (id === "refused" ? ["Can't use"] : []),
    },
  }) as unknown as BoardDrawContext;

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
    playItem({ instanceId: "p", counters: [], attachments, hp: null } as unknown as CharacterPanel, undefined);
  const low = { x: 0, y: 0, width: 53, height: 75 };
  expect(item([{ instanceId: "u" }]).cramped!(low, at())).toBe(true);
  expect(item([{ instanceId: "u" }]).cramped!({ ...low, height: 90 }, at())).toBe(false);
  expect(item([]).cramped!(low, at())).toBe(false);
});

it("says the Hazard or Crisis of a scheme over its whole card where that is too small to read", () => {
  const scheme = { instanceId: "s", tuckedCount: 0, counters: [], crisis: true, icons: [{ icon: "hazard", count: 1 }] };
  const item = schemeItem(scheme as unknown as SchemePanel);
  const said = (width: number, height: number): unknown => {
    drawn.splice(0);
    const rect = { x: 0, y: 0, width, height };
    item.whole(at("card"), rect, rect);
    return drawn.filter(([name]) => name === "plate").map((plate) => plate[2]);
  };
  expect(said(66, 47)).toEqual(["Crisis"]);
  // And both, where there is room over its threat.
  expect(said(160, 114)).toEqual(["Crisis", "Hazard"]);
  expect(said(200, 143)).toEqual([]);
});

it("says on a small whole scheme that it can be used, and keeps the tile of one only the other form can use", () => {
  const scheme = (instanceId: string) =>
    schemeItem({ instanceId, tuckedCount: 0, counters: [], crisis: true } as unknown as SchemePanel);
  const small = { x: 0, y: 0, width: 66, height: 47 };
  drawn.splice(0);
  scheme("usable").whole(at("card"), small, small);
  expect(drawn.filter(([name]) => name === "plate").map((plate) => plate[2])).toEqual(["▶", "Crisis"]);
  expect(scheme("locked").hasCard(at("card"), small)).toBe(false);
  expect(scheme("locked").hasCard(at("card"), { ...small, width: 200, height: 143 })).toBe(true);
});

it("keeps the tile of a card whose counters would cover the sign that it can be used", () => {
  const cramped = (count: number, height: number) =>
    playItem(
      { instanceId: "p", attachments: [], hp: null, counters: Array(count).fill({ name: "web", count: 1 }) } as never,
      undefined,
    ).cramped!({ x: 0, y: 0, width: height * 0.7, height }, at());
  expect([cramped(1, 45), cramped(1, 58), cramped(2, 58), cramped(2, 90)]).toEqual([true, false, true, false]);
});

it("keeps the tile of a card whose notes would cover a small whole card", () => {
  const note = (own: object) =>
    playItem({ instanceId: "p", counters: [], attachments: [], hp: null, ...own } as never, undefined).cramped!;
  const small = { x: 0, y: 0, width: 41, height: 58 };
  expect(note({})(small, at())).toBe(false);
  expect(note({ damageNote: "3/8" })(small, at())).toBe(true);
  expect(note({ damageNote: "3/8" })({ ...small, height: 90 }, at())).toBe(false);
  expect(note({ instanceId: "refused" })(small, at())).toBe(true);
});

it("keeps the tile of a minion whose counters would be words over a small whole card", () => {
  const minion = (counters: object[]) =>
    minionItem(at(), { instanceId: "m", attachments: [], hp: { current: 1, max: 3 }, counters } as never).cramped!;
  const low = { x: 0, y: 0, width: 50, height: 70 };
  expect(minion([])(low, at())).toBe(false);
  expect(minion([{ name: "delay", count: 2 }])(low, at())).toBe(true);
  expect(minion([{ name: "delay", count: 2 }])({ ...low, height: 90 }, at())).toBe(false);
});

it("keeps the tile where the whole card is too low to say it can be used", () => {
  const support = { instanceId: "p", counters: [], attachments: [], hp: null } as unknown as CharacterPanel;
  expect(playItem(support, undefined).cramped!({ x: 0, y: 0, width: 25, height: 35 }, at())).toBe(true);
  expect(playItem(support, undefined).cramped!({ x: 0, y: 0, width: 36, height: 50 }, at())).toBe(false);
});

it("keeps the tile of a card with health where its whole card is too low to say it", () => {
  const ally = {
    instanceId: "p",
    attachments: [],
    counters: [],
    hp: { current: 1, max: 3 },
  } as unknown as CharacterPanel;
  for (const item of [playItem(ally, undefined), minionItem({} as BoardDrawContext, ally)]) {
    expect(item.cramped!({ x: 0, y: 0, width: 36, height: 50 }, at())).toBe(true);
    expect(item.cramped!({ x: 0, y: 0, width: 53, height: 75 }, at())).toBe(false);
  }
});
