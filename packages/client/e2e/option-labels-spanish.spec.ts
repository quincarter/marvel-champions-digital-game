import { expect, test } from "@playwright/test";
import { activeScenes, findText, installPageHelpers, settle, waitFor } from "./helpers.js";

/**
 * Option labels in Spanish (#1560, reported by bluefireF5ran): the "only one option" notice for Work-Life Balance used
 * while Jessica Jones is stalwart lists the card's two options. The card script words them in English; with the card
 * language set to Spanish the notice shows them in Spanish ("Confunde a tu identidad"), and no English one is left.
 */

test.use({ viewport: { width: 1280, height: 800 } });

const NOTICE = "OptionNoticeOverlay";

test("the only-option notice words Work-Life Balance's options in Spanish", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("mc-settings", JSON.stringify({ version: 1, cardLanguage: "es" })),
  );
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=work-life-ally");
  await waitFor(
    async () => ((await activeScenes(page)).includes(NOTICE) ? true : null),
    "the only-option notice opens",
    120_000,
  );
  await settle(page, { quietMs: 500, maxMs: 4000 });
  expect(await findText(page, "Confunde a tu identidad", NOTICE)).not.toHaveLength(0);
  expect(await findText(page, "Retira de la partida un Aliado que controles", NOTICE)).not.toHaveLength(0);
  expect(await findText(page, "Confuse your identity", NOTICE)).toHaveLength(0);
});
