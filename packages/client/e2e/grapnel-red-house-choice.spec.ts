import { expect, test } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { installWave6Helpers, trackErrors, visibleTexts } from "./wave6-helpers-a.js";
import { facts, press } from "./x-men-helpers.js";

/**
 * Reported by GarethMagis: Grapnel Launcher offered The Red House (04139, "they may use their ATK instead of their THW")
 * as two tiles of one card, with nothing to say which was THW and which ATK. Each tile now says its stat and number, and
 * the one pressed is the one used. The fixture is `store/dev-grapnel-red-house-game.ts`.
 */
test("Grapnel Launcher's two Red House tiles say THW and ATK, and the ATK one removes the ATK number", async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await page.goto("/?screen=board&fixture=grapnel-red-house");
  await waitFor(
    async () => ((await activeScenes(page)).includes("ChoiceOverlay") ? true : null),
    "Grapnel Launcher's scheme choice",
    120_000,
  );
  await settle(page, { quietMs: 600, maxMs: 6000 });

  const sheetText = async (pattern: RegExp) =>
    (await visibleTexts(page)).filter((t) => t.scene === "ChoiceOverlay" && pattern.test(t.text.trim()));
  const redHouseThreat = () =>
    facts(page, (g) => Object.values<any>(g.instances).find((i) => i.cardId === "04139")!.threat as number);

  expect((await sheetText(/^with thw 3$/i)).length, "a tile for THW").toBeGreaterThan(0);
  const atk = await sheetText(/^with atk 2$/i);
  expect(atk, "one tile for ATK").toHaveLength(1);

  const before = await redHouseThreat();
  await press(page, phone, atk[0]!.x, atk[0]!.y);
  await settle(page);
  const [confirm] = await sheetText(/^confirm$/i);
  await press(page, phone, confirm!.x, confirm!.y);
  await waitFor(
    async () => ((await redHouseThreat()) === before - 2 ? true : null),
    "2 threat removed, the ATK number",
  );
  expect(errors).toEqual([]);
});
