import { expect } from "@playwright/test";
import { waitFor } from "../helpers.js";
import { hasWord, openWatch, reachBoard, startHost, transportRect, wordInside } from "../live-watch-helpers.js";
import { test } from "../live-room-helpers.js";
import { trackErrors } from "../wave6-helpers-a.js";
import { keepLayoutIn } from "./layout-helpers.js";

/**
 * Watching a live game on an upright phone (#659): the title bar has no room for the live marker, least of all beside
 * the Evidence button, so the replay's bar says it. Each layout's own spec calls this with its id.
 */
export function liveWatchBarSpec(
  layout: string,
  { scenario, locale, live, away }: { scenario: string; locale: string; live: RegExp; away: RegExp },
): void {
  test.describe(`upright, watching ${scenario} in ${locale}`, () => {
    test.use({ locale, viewport: { width: 375, height: 667 } });

    test("the replay's bar says LIVE by the step, and that the host is away above itself", async ({
      page,
      browser,
      baseURL,
      room,
    }) => {
      test.setTimeout(200_000);
      const errors = trackErrors(page);
      const host = await startHost(browser, baseURL!, room, scenario);
      try {
        await keepLayoutIn(page, layout);
        await openWatch(page, room.room()!.id);
        await reachBoard(page);
        await waitFor(async () => ((await hasWord(page, live)) ? true : null), "the LIVE label", 15000);
        await wordInside(page, live, await transportRect(page, "label"));
        expect(await transportRect(page, "strip")).toBeNull();

        await host.context.close();
        await waitFor(async () => ((await hasWord(page, away)) ? true : null), "the host away", 20000);
        await wordInside(page, away, await transportRect(page, "strip"));
        expect(await hasWord(page, live)).toBe(false);

        // Looking around the table puts the bar away, not the marker.
        await page.keyboard.press("ArrowDown");
        await waitFor(async () => ((await transportRect(page, "label")) ? null : true), "the bar put away", 10000);
        await wordInside(page, away, { x: 0, y: 0, width: 375, height: 667 });
        expect(errors).toEqual([]);
      } finally {
        await host.context.close().catch(() => undefined);
      }
    });
  });
}
