import { expect, test, type Page } from "@playwright/test";
import { hasText, settle, trackPageErrors } from "../helpers.js";
import { gameFacts, openApp } from "../wave6-helpers-b.js";
import { opened } from "./second-villain.js";
import { cardRect, centre } from "./shared.js";

/** A mission under way (#659): its picture says how many attempts were made of how many, and a press opens the card. */
export function missionTileTest(keepLayout: (page: Page) => Promise<unknown>, press: "click" | "tap"): void {
  test("a mission says its attempts, and opens on a press", async ({ page }) => {
    const errors = trackPageErrors(page);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=mission&attempts=1", { landing: "Board" });
    await settle(page);
    const mission = await gameFacts<string>(
      page,
      "(s) => Object.values(s.game.instances).find((card) => card.counters?.attempt).instanceId",
    );
    const said = await Promise.all(["attempt 1 of 4", "attempt 1/4"].map((words) => hasText(page, words)));
    expect(said, "the count is in words").toContain(true);
    const { x, y } = centre(await cardRect(page, mission));
    await (press === "tap" ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    await opened(page, mission, "the mission");
    expect(errors).toEqual([]);
  });
}
