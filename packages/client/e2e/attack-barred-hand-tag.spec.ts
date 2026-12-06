import { expect, test } from "@playwright/test";
import { findText, installPageHelpers, isPhonePage, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1241 (GarethMagis): after Face the Past ("You cannot attack the villain this phase") and its minion defeated,
 * Press the Advantage read "No target" in hand with nothing to say why. An attack event refused because every enemy is
 * barred now names the card that bars it. The `attack-barred-hand` dev fixture holds a second Vibranium Arrow there
 * (`store/dev-attack-barred-game.ts`).
 */
test("an attack event in hand names the card that bars every enemy instead of No target", async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=attack-barred-hand");
  const tag = await waitFor(
    async () => (await findText(page, "Face the Past", "Board"))[0] ?? null,
    "the Face the Past tag on Vibranium Arrow",
    120_000,
  );
  expect(tag).not.toBeNull();
  await settle(page, { quietMs: 600, maxMs: 6000 });
  // Only the arrow wears it; the Cable Arrows (thwarts, Hawkeye's Bow exhausted) keep their own "no target".
  expect((await findText(page, "Face the Past", "Board")).length).toBe(1);

  const name = `attack-barred-hand-tag-${isPhonePage(page) ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });
  expect(errors).toEqual([]);
});
