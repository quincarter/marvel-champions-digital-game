import { describe, expect, it } from "vitest";
import { campaignAside, campaignRow, layOverCampaignRow } from "./campaign-row.js";
import type { TableSide } from "./layout.js";
import { loosePlayAreaLayout } from "./loose-play-area.js";

const AREA = { x: 40, y: 400, width: 800, height: 300 };

describe("campaignRow", () => {
  it("lies along the foot of the area, clear of the cards over it", () => {
    const row = campaignRow(AREA, 4)!;
    expect(row.tiles).toHaveLength(4);
    for (const tile of row.tiles) {
      expect(tile.y + tile.height).toBe(AREA.y + AREA.height);
      expect(tile.y).toBeGreaterThan(row.rest.y + row.rest.height);
    }
    const [first, second] = row.tiles;
    expect(second!.x).toBeGreaterThan(first!.x + first!.width);
  });

  it("narrows its tiles to stay inside, and gives up once a name could not be read", () => {
    const seven = campaignRow(AREA, 7)!;
    expect(seven.tiles.at(-1)!.x + seven.tiles.at(-1)!.width).toBeLessThanOrEqual(AREA.x + AREA.width);
    expect(campaignRow(AREA, 12)).toBeNull();
    expect(campaignRow(AREA, 0)).toBeNull();
  });
});

describe("campaignAside", () => {
  const side: TableSide = {
    rect: { x: 0, y: 40, width: 300, height: 860 },
    info: { x: 12, y: 600, width: 240, height: 230 },
    lean: { edge: "right", by: 50 },
  };

  it("stands over what is written on the side, inside its words' width", () => {
    const { cards, top } = campaignAside(side, 4, 640)!;
    for (const card of cards) {
      expect(card.y).toBe(top);
      expect(card.y + card.height).toBeLessThan(640);
      expect(card.x + card.width).toBeLessThanOrEqual(side.info.x + side.info.width);
    }
  });

  it("leaves a face its room, and cards that would be too small to tell to the play area", () => {
    expect(campaignAside(side, 4, 340)).toBeNull();
    expect(campaignAside(side, 7, 640)).toBeNull();
  });
});

describe("layOverCampaignRow", () => {
  /** Which cards were laid, in a play area that holds `whole` of them side by side. */
  const laid = (area: typeof AREA, count: number, opened: boolean, playedFit: boolean) =>
    layOverCampaignRow(area, { count, opened, enlarged: false }, (_at, cards) => ({
      cards,
      mode: cards === "played" && playedFit ? "row" : "crowded",
      cardHeight: 150,
    }));

  it("lays the played cards over the row while they lie whole there", () => {
    const { layout, row } = laid(AREA, 4, false, true);
    expect(row!.tiles).toHaveLength(4);
    expect(layout.cards).toBe("played");
  });

  it("never leaves a campaign card out: without a row they lie with the rest", () => {
    for (const [area, count, opened, fit] of [
      [{ ...AREA, width: 461 }, 5, false, true],
      [AREA, 4, true, true],
      [AREA, 4, false, false],
    ] as const) {
      const { layout, row } = laid(area, count, opened, fit);
      expect(row).toBeNull();
      expect(layout.cards).toBe("all");
    }
  });

  /** Whether real cards (allies, upgrades, supports, campaign) keep the row in a play area of this size. */
  const keepsRow = (
    [width, height, standardHeight = height]: readonly [number, number, number?],
    [ally, upgrade, support, campaign]: readonly [number, number, number, number],
    cardScale = 1,
  ): { readonly row: boolean; readonly cardHeight: number } => {
    const played = [
      { kind: "ally" as const, count: ally },
      { kind: "upgrade" as const, count: upgrade },
      { kind: "support" as const, count: support },
    ];
    const { layout, row } = layOverCampaignRow(
      { x: 0, y: 0, width, height },
      { count: campaign, opened: false, enlarged: cardScale > 1 },
      (area, which) =>
        loosePlayAreaLayout({
          area,
          groups: [...played, ...(which === "all" ? [{ kind: "campaign" as const, count: campaign }] : [])].map(
            ({ kind, count }) => ({
              kind,
              cards: Array.from({ length: count }, (_unused, i) => ({ stack: `${kind}${i}`, attachments: 0 })),
            }),
          ),
          cardScale,
          standard: { ...area, height: standardHeight - height + area.height },
          fold: true,
        }),
    );
    return { row: row !== null, cardHeight: layout.cardHeight };
  };

  it("gives the row up where it leaves one row of small cards, and two rows of all of them are clearly larger", () => {
    // A wide play area at 1440x900 with two heroes: 120 px over the row, 135 px without it.
    expect(keepsRow([902, 297], [2, 5, 2, 2])).toEqual({ row: false, cardHeight: 135 });
    // Few cards lie large over it, though without it one row of them all would be larger still.
    expect(keepsRow([902, 297], [1, 1, 0, 2]).row).toBe(true);
  });

  it("gives the row up where it alone takes the cards under the floor, and keeps it where they are small anyway", () => {
    // A wide play area at 1280x720: 109 px over the row, 155 px in one row together.
    expect(keepsRow([926, 220], [1, 2, 1, 2])).toEqual({ row: false, cardHeight: 155 });
    // A lower one there has no room for all six together: whole cards of 80 px over the row, not tiles.
    expect(keepsRow([606, 184], [1, 2, 1, 2]).row).toBe(true);
  });

  it("keeps the row under two rows of cards, unless the player asked for larger cards", () => {
    // A wide play area at 1920x1080, and with two heroes at Card size 1.25: 192 px over the row, 228 px without it.
    expect(keepsRow([1416, 378], [3, 7, 3, 2]).row).toBe(true);
    expect(keepsRow([1228, 483, 378], [3, 2, 2, 4], 1.25)).toEqual({ row: false, cardHeight: 228 });
  });
});
