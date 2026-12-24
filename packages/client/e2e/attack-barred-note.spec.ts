import { expect, test } from "@playwright/test";
import { activeScenes, findText, installPageHelpers, isPhonePage, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1236 (FirePenguin17): after Face the Past ("You cannot attack the villain this phase"), Vibranium Arrow's
 * choose-an-enemy offers only the minion, and with one tile picked for you it read as the game choosing. The sheet now
 * says why the villain is not offered, naming the card. The `attack-barred` dev fixture stops on that question
 * (`store/dev-attack-barred-game.ts`).
 */
test("an attack's target sheet says which card stops the villain being attacked", async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=attack-barred");
  await waitFor(
    async () => ((await activeScenes(page)).includes("ChoiceOverlay") ? true : null),
    "Vibranium Arrow's choose-a-target sheet",
    120_000,
  );
  await settle(page, { quietMs: 600, maxMs: 6000 });

  const notes = await findText(page, "can't be attacked", "ChoiceOverlay");
  expect(notes.map((match) => match.text.replace(/\s+/g, " "))).toEqual([
    "Deal 6 damage. Rhino can't be attacked: Face the Past stops it.",
  ]);

  const name = `attack-barred-note-${isPhonePage(page) ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });
  expect(errors).toEqual([]);
});
