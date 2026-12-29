import { expect } from "@playwright/test";
import { gameFacts } from "../../wave6-helpers-b.js";
import { rectOf } from "../layout-helpers.js";
import { cardRect } from "../shared.js";
import { ultrawideTable } from "../ultrawide.js";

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
  // In one row only where that draws them larger than two rows would: else half of the mat's height stays empty.
  if (new Set(rest.map(({ y }) => y)).size === 1) expect(rest[0]!.height).toBeGreaterThan(zone.height / 2);
  else expect(new Set(rest.map(({ y }) => y)).size).toBe(2);
  for (const side of rest) {
    expect(side.width).toBeLessThan(big!.width);
    expect(side.x).toBeGreaterThanOrEqual(big!.x + big!.width);
    expect(side.x + side.width).toBeLessThanOrEqual(zone.x + zone.width + 1);
    expect(side.y + side.height).toBeLessThanOrEqual(zone.y + zone.height + 1);
  }
});
