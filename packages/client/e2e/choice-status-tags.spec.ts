import { expect, test } from "@playwright/test";
import { activeScenes, findText, installPageHelpers, isPhonePage, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1243 (FirePenguin17): a minion's Tough, Stunned or Confused status is on its board tile, never on the card's
 * face, so a choose-an-enemy sheet's tiles show the statuses each enemy carries. The `status-target` dev fixture stops on
 * Repulsor Blast's choose-a-target with a tough Sandman and a Shocker Mockingbird stunned
 * (`store/dev-status-target-game.ts`).
 */
test("a choose-an-enemy sheet shows a tough and a stunned minion's statuses", async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=status-target");
  await waitFor(
    async () => ((await activeScenes(page)).includes("ChoiceOverlay") ? true : null),
    "Repulsor Blast's choose-a-target sheet",
    120_000,
  );
  await settle(page, { quietMs: 600, maxMs: 6000 });

  // A tile stamps the status as a tag of its own ("TOUGH"); a list row adds it as a line ("Tough").
  const said = async (word: string) =>
    (await findText(page, word, "ChoiceOverlay")).filter((match) =>
      match.text.split("\n").some((line) => line.trim().toUpperCase() === word.toUpperCase()),
    );
  expect(await said("Tough"), "Sandman's tough status").toHaveLength(1);
  expect(await said("Stunned"), "Shocker's stunned status").toHaveLength(1);
  // Rhino carries none.
  expect(await said("Confused")).toHaveLength(0);

  const name = `choice-status-tags-${isPhonePage(page) ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });
  expect(errors).toEqual([]);
});
