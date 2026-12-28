import { describe, expect, it } from "vitest";
import { looseEnemiesLayout } from "../../view/loose-enemies.js";
import { looseSchemeLayout, schemesInnerSide, schemesMirrored } from "../../view/loose-schemes.js";
import { formFactorFor, isShortTable, rectsOverlap, type LayoutOptions, type Rect } from "../../view/layout.js";
import { villainBandOptions, villainDockWidthFor } from "../../view/villain-dock.js";
import { boardLayout } from "../board-layout.js";
import { currentTableLayout, DEFAULT_TABLE_LAYOUT_ID, useTableLayout } from "../index.js";
import { holdLayoutOptions } from "../stored-options.js";
import { playmatLayout } from "./playmat-layout.js";
import { matRects } from "./playmat-zones.js";
import { mirrorVillainMat } from "./mat-side.js";

const standing = currentTableLayout();
const playmat = playmatLayout();

function placed(viewport: Rect, options: LayoutOptions, side: unknown) {
  useTableLayout("playmat", playmat);
  holdLayoutOptions(side === undefined ? {} : { playmat: { schemes: side } });
  try {
    return boardLayout(viewport, options);
  } finally {
    holdLayoutOptions({});
    useTableLayout(DEFAULT_TABLE_LAYOUT_ID, standing);
  }
}

const BLOCKS = ["threat", "villain", "enemies", "encounter"] as const;
const inside = (rect: Rect, mat: Rect): boolean =>
  rect.x >= mat.x - 0.5 && rect.x + rect.width <= mat.x + mat.width + 0.5;

const SCREENS: readonly (readonly [number, number])[] = [
  [1440, 900],
  [1180, 820],
  [820, 1180],
  [412, 924],
  [667, 375],
  [960, 540],
];

const cases = SCREENS.flatMap(([width, height]) => {
  const viewport: Rect = { x: 0, y: 0, width, height };
  const foot = playmat.villainPhase!(formFactorFor(width, height), isShortTable(viewport)) === "foot";
  const docked: LayoutOptions = {
    playerCount: 1,
    ...(foot ? villainBandOptions(viewport, 0) : { villainDock: villainDockWidthFor(width) }),
  };
  return (
    [
      ["alone", { playerCount: 1 }],
      ["four seats, large cards", { playerCount: 4, cardScale: 1.5 }],
      ["villain phase docked", docked],
    ] as const
  ).map(([name, options]) => [`${width}x${height} ${name}`, viewport, options as LayoutOptions] as const);
});

describe.each(cases)("Right mirrors the villain's mat: %s", (_name, viewport, options) => {
  const left = placed(viewport, options, undefined);
  const right = placed(viewport, options, "right");

  it("leaves Left as it was, and everything that is not the villain's mat", () => {
    expect(placed(viewport, options, "left")).toEqual(left);
    expect(placed(viewport, options, "sideways")).toEqual(left);
    const rest = { ...right.zones };
    for (const name of BLOCKS) rest[name] = left.zones[name]!;
    expect({ ...right, zones: rest }).toEqual(left);
  });

  it("keeps every block on the same mat, at its size and row, in the opposite order", () => {
    const mat = matRects(left).villain!;
    expect(matRects(right).villain).toEqual(mat);
    for (const name of BLOCKS) {
      const [was, is] = [left.zones[name]!, right.zones[name]!];
      expect({ ...is, x: was.x }).toEqual(was);
      expect(inside(is, mat)).toBe(true);
      expect(is.x - mat.x).toBeCloseTo(mat.x + mat.width - (was.x + was.width), 5);
    }
    BLOCKS.forEach((name, index) => {
      for (const other of BLOCKS.slice(index + 1))
        expect(rectsOverlap(right.zones[name]!, right.zones[other]!)).toBe(false);
    });
    expect(schemesMirrored(left.zones)).toBe(false);
    expect(schemesMirrored(right.zones)).toBe(true);
  });

  it.each([1, 2, 4, 6])("moves the villain block and the enemies whole, %i villains", (villains) => {
    const lay = (zones: typeof left.zones) =>
      looseEnemiesLayout({
        rect: zones.enemies!,
        villain: zones.villain!,
        hasVillain: true,
        otherVillains: villains - 1,
        minions: 4,
        environments: 1,
        attachments: 3,
        chipRoom: 20,
        mirrored: schemesMirrored(zones),
      });
    const [was, is] = [lay(left.zones), lay(right.zones)];
    const card = is.villain!;
    // The attachments' edges stay on the villain's left, clear of the block beside it.
    expect(card.edgeRoom.x).toBe(right.zones.villain!.x);
    expect(card.edgeRoom.x + card.edgeRoom.width).toBeLessThanOrEqual(card.card.x);
    const dx = right.zones.enemies!.x - left.zones.enemies!.x;
    for (const list of ["others", "minions", "environments"] as const) {
      const [first, before] = [is[list][0], was[list][0]];
      is[list].forEach((rect, index) => {
        const from = was[list][index]!;
        // Read left to right as before, on the same rows.
        expect(rect.x - first!.x).toBeCloseTo(from.x - before!.x, 0);
        expect(rect.y).toBe(from.y);
        // A row too long for its room scrolls inside `minionArea`.
        if (list !== "minions" || !is.scroll) expect(inside(rect, right.zones.enemies!)).toBe(true);
      });
    }
    // The other villains stay between the active one and the minions.
    for (const other of is.others) expect(is.minionArea.x + is.minionArea.width).toBeLessThanOrEqual(other.x);
    if (villains === 1) expect(is.minions[0]!.x - was.minions[0]!.x).toBeCloseTo(dx, 5);
  });

  it.each([0, 1, 3])("puts the main scheme in the outer corner, %i side schemes", (sides) => {
    const lay = (zone: Rect, mirrored: boolean) =>
      looseSchemeLayout(zone, { mains: 1, sides, linesHeight: () => 20, mirrored });
    const zone = right.zones.threat!;
    const rows = lay(zone, true).rows;
    for (const row of rows) if (row.pinned) expect(inside(row.rect, zone)).toBe(true);
    rows.forEach((row, index) => {
      expect(row.lines.x).toBe(row.look === "card" ? row.rect.x : row.rect.x + 4);
      for (const other of rows.slice(index + 1)) expect(rectsOverlap(row.rect, other.rect)).toBe(false);
    });
    const [main, ...rest] = rows;
    // Over the tiles (a low or narrow zone) the main scheme takes the whole width.
    const over = rest.some((row) => row.rect.y >= main!.rect.y + main!.rect.height);
    if (over) return;
    expect(main!.rect.x + main!.rect.width).toBeCloseTo(zone.x + zone.width, 0);
    for (const row of rest) expect(row.rect.x + row.rect.width).toBeLessThanOrEqual(main!.rect.x);
    // Side schemes keep their reading order.
    const unmirrored = lay(zone, false).rows.slice(1);
    rest.forEach((row, index) =>
      expect(row.rect.x - rest[0]!.rect.x).toBe(unmirrored[index]!.rect.x - unmirrored[0]!.rect.x),
    );
  });
});

it.each([
  [1180, 820],
  [1024, 768],
])("keeps the strip's column facing the table's middle with the panel docked at %ix%i", (width, height) => {
  const viewport: Rect = { x: 0, y: 0, width, height };
  const options: LayoutOptions = { playerCount: 1, villainDock: villainDockWidthFor(width) };
  for (const [side, inner] of [
    [undefined, "right"],
    ["right", "left"],
  ] as const) {
    const { zones } = placed(viewport, options, side);
    expect(schemesInnerSide(zones, zones.threat!, width)).toBe(inner);
  }
});

it("leaves a small table's opened row where it was placed", () => {
  const rect = { x: 137, y: 200, width: 320, height: 100 };
  const placed = {
    zones: { threat: { x: 12, y: 40, width: 260, height: 110 }, enemies: { x: 12, y: 170, width: 260, height: 110 } },
    opened: { group: "enemies", rect },
  } as unknown as Parameters<typeof mirrorVillainMat>[0];
  expect(mirrorVillainMat(placed).opened).toEqual({ group: "enemies", rect });
});
