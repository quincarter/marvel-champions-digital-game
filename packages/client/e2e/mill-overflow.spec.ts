import { expect, test } from "@playwright/test";
import { activeScenes, clickText, findText, settle, trackPageErrors, waitFor } from "./helpers.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";
import { hook } from "./wave6-helpers-b.js";
import { openTitle, startFixture } from "./wave7-screens-helpers.js";

/**
 * Issue #1135 (PR #1136): a mill that overflows the strip ("Discard the top N, add some to your hand") must draw
 * without a page error (the discarded loop once read a rect past the capped row), show the "+N more" tile, and the
 * tile opens the pile view listing every card of the reveal with the returned ones tagged "To hand".
 *
 * The reveal is fed through `__mcBoardDebug.millReveal` as moves of real card instances in a real game; the table
 * draws it as it would a long mill.
 */

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 375, height: 667 },
];

for (const vp of VIEWPORTS) {
  test(`${vp.name}: an overflowing mill strip draws, shows +N more and opens every card with To hand tags`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const errors = trackPageErrors(page);
    await installWave6Helpers(page);
    await openTitle(page);
    await startFixture(page, "dev-qa-screens-game.ts", "startScreensQaGame", "restricted");

    const queued = await hook<number>(page, "__mcBoardDebug", "millReveal", 25, 8);
    expect(queued).toBe(25);

    const tiles = await waitFor(
      async () => {
        const found = await findText(page, "more", "Board");
        if (found.length > 0) return found;
        return null;
      },
      "the +N more tile is drawn",
      10000,
    );
    expect(tiles.some((tile) => /\+\d+\s+more/.test(tile.text))).toBe(true);
    expect(errors).toEqual([]);

    await clickText(page, "more", { sceneKey: "Board", timeoutMs: 10000 });
    await waitFor(
      async () => ((await activeScenes(page)).includes("PileViewOverlay") ? true : null),
      "the pile view opens",
      10000,
    );
    await settle(page, { quietMs: 600, maxMs: 4000 });
    const debug = await hook<number>(page, "__mcPileViewDebug", "count");
    expect(debug).toBe(25);
    expect((await findText(page, "To hand", "PileViewOverlay")).length).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
}
