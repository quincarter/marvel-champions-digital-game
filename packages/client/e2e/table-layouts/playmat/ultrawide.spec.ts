import { expect } from "@playwright/test";
import { gameFacts } from "../../wave6-helpers-b.js";
import { rectOf } from "../layout-helpers.js";
import { cardRect } from "../shared.js";
import { ultrawideTable } from "../ultrawide.js";

/** The rows that draw four side schemes largest, by the screen's width: at 5120x1440 all fit in one. */
const ROWS: Readonly<Record<number, number>> = { 2560: 2, 3440: 2, 5120: 1 };

ultrawideTable("playmat", async (page) => {
  const { main, sides } = await gameFacts<{ main: string; sides: string[] }>(
    page,
    `({ game }) => ({
      main: game.mainScheme.instanceId,
      sides: Object.values(game.instances)
        .filter((i) => i.faceup && i.threat > 0 && game.cardPool[i.cardId].type === "side_scheme")
        .map((i) => i.instanceId),
    })`,
  );
  expect(sides).toHaveLength(4);
  const zone = await rectOf(page, "threat");
  const [big, ...rest] = await Promise.all([main, ...sides].map((id) => cardRect(page, id)));
  expect(new Set(rest.map(({ y }) => y)).size).toBe(ROWS[page.viewportSize()!.width]);
  for (const side of rest) {
    expect(side.width).toBeLessThan(big!.width);
    expect(side.x).toBeGreaterThanOrEqual(big!.x + big!.width);
    expect(side.x + side.width).toBeLessThanOrEqual(zone.x + zone.width + 1);
    expect(side.y + side.height).toBeLessThanOrEqual(zone.y + zone.height + 1);
  }
});
