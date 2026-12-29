import { expect, test } from "@playwright/test";
import { settle, trackPageErrors } from "../../helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { LAYOUT, cardRect, cast, keepLayout, rectOf } from "./helpers.js";

test("with the schemes on the right, the main scheme is in the corner and the side schemes lie inside it", async ({
  page,
}) => {
  const errors = trackPageErrors(page);
  await keepLayout(page);
  await page.addInitScript((id) => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, layoutOptions: { [id]: { schemes: "right" } } }));
  }, LAYOUT);
  await openApp(page, "screen=board&unlock=all&fixture=wideawake", { landing: "Board" });
  await settle(page);
  const { scheme, villain } = await cast(page);
  const main = await cardRect(page, scheme);
  const zone = await rectOf(page, "threat");
  expect(Math.abs(zone.x + zone.width - main.x - main.width), "at the right edge").toBeLessThan(6);
  expect(Math.abs(zone.y - main.y), "at the top").toBeLessThan(6);
  const beside = await cardRect(page, villain);
  const sides = await gameFacts<string[]>(
    page,
    "(s) => Object.values(s.game.instances).filter((i) => i.faceup && i.threat > 0 && s.game.cardPool[i.cardId].type === 'side_scheme').map((i) => i.instanceId)",
  );
  expect(sides.length).toBeGreaterThan(1);
  for (const id of sides) {
    const card = await cardRect(page, id);
    expect(card.x + card.width, "left of the main scheme").toBeLessThanOrEqual(main.x);
    expect(card.x, "right of the villain").toBeGreaterThanOrEqual(beside.x + beside.width);
  }
  expect(errors).toEqual([]);
});
