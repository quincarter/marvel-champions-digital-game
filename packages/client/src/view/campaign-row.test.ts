import { describe, expect, it } from "vitest";
import { campaignAside, campaignRow, firstCard, layOverCampaignRow } from "./campaign-row.js";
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
  const laid = (area: typeof AREA, count: number, opened: boolean, playedFit: boolean, cardHeight = 150) =>
    layOverCampaignRow(area, { count, opened }, (_at, cards) => ({
      cards,
      mode: cards === "played" && playedFit ? "row" : "crowded",
      cardHeight,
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

  it("gives the row up where it takes the played cards under their usual floor", () => {
    expect(laid(AREA, 4, false, true, 120).row).not.toBeNull();
    expect(laid(AREA, 4, false, true, 119).row).toBeNull();
  });

  /** Whether real cards (allies, upgrades, supports, campaign) lie over the row, as the table lays them. */
  const keepsRow = (width: number, height: number, counts: readonly number[], fold = true): boolean => {
    const kinds = ["ally", "upgrade", "support", "campaign"] as const;
    const none = counts.slice(0, 3).every((count) => count === 0);
    const { row } = layOverCampaignRow(
      { x: 0, y: 0, width, height },
      { count: counts[3]!, opened: false },
      (area, which) =>
        loosePlayAreaLayout({
          area,
          groups:
            none && which === "played"
              ? firstCard(counts[3]!)
              : kinds.flatMap((kind, at) =>
                  counts[at]! > 0 && (which === "all" || kind !== "campaign")
                    ? [{ kind, cards: Array.from({ length: counts[at]! }, () => ({ stack: kind, attachments: 0 })) }]
                    : [],
                ),
          cardScale: 1,
          fold: fold && which === "all",
        }),
    );
    return row !== null;
  };

  it("goes once as cards are played, and does not come back", () => {
    // Wide and low play areas, from 1280x720 to 1920x1080.
    for (const [width, height] of [
      [926, 220],
      [1022, 297],
      [902, 297],
      [1416, 378],
      [606, 184],
      [697, 251],
      [949, 309],
      // Room for one ally over the row, and for nothing lower.
      [461, 209],
    ] as const)
      for (const campaign of [1, 2, 4])
        for (const order of [
          [1, 0, 2, 1, 0, 1, 2, 1, 1, 0, 1, 2, 1],
          [0, 1, 2, 1, 0, 1, 2, 1, 1, 0, 1, 2, 1],
        ]) {
          const counts = [0, 0, 0, campaign];
          let had = keepsRow(width, height, counts);
          for (const kind of order) {
            counts[kind]! += 1;
            const has = keepsRow(width, height, counts);
            expect(has && !had, `${width}x${height}: ${counts.join()}`).toBe(false);
            // Nor does a choice among the cards, which parts copies, move it.
            expect(keepsRow(width, height, counts, false)).toBe(has);
            had = has;
          }
        }
  });
});
