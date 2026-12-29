import { describe, expect, it } from "vitest";
import { campaignAside, campaignRow, layOverCampaignRow } from "./campaign-row.js";
import type { TableSide } from "./layout.js";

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
    layOverCampaignRow(area, { count, opened }, (_at, cards) => ({
      cards,
      mode: cards === "played" && playedFit ? "row" : "crowded",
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
});
