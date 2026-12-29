import { expect, type Page } from "@playwright/test";
import { settle } from "../helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";
import { cardRect, expectOnScreen } from "./shared.js";

/** Iron Man with seven cards he played and four a campaign gave him, or two with `campaign2` (`store/dev-play-area-full-game.ts`). */
export async function openCampaignCards(page: Page, layout: string, table = "campaign") {
  await keepLayoutIn(page, layout);
  await openApp(page, `screen=board&fixture=play-area-full&cards=${table}`, { landing: "Board" });
  await settle(page);
  const cards = await gameFacts<readonly (readonly [string, string])[]>(
    page,
    "(s) => s.game.players[0].playArea.map((id) => [id, s.game.instances[id].cardId])",
  );
  const fromCampaign = (code: string): boolean => code.startsWith("27");
  return {
    campaign: cards.filter(([, code]) => fromCampaign(code)).map(([id]) => id),
    played: cards.filter(([, code]) => !fromCampaign(code)).map(([id]) => id),
  };
}

/** Where each lies, all of them on screen and none on another. */
export async function placesOf(page: Page, ids: readonly string[]): Promise<readonly Rect[]> {
  const places = await Promise.all(ids.map((id) => cardRect(page, id)));
  places.forEach((at, index) => {
    expectOnScreen(page, at, `card ${index}`);
    for (const other of places.slice(index + 1))
      expect(at.x + at.width <= other.x + 1 || other.x + other.width <= at.x + 1, "side by side").toBe(true);
  });
  return places;
}
