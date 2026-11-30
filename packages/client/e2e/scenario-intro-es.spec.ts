import { expect, test, type Page } from "@playwright/test";
import { settle, waitFor } from "./helpers.js";
import { installWave6Helpers, trackErrors, waitForScene } from "./wave6-helpers-a.js";

/**
 * A scenario's intro comic read in Spanish: the caption, bubbles and speaker names are the Spanish copy
 * (`campaign/scenario-intros-es.ts`), not the English the owner saw.
 */

interface IntroDebug {
  beat(): number;
  lines(): { speaker: string; text: string }[];
}

const lines = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcScenarioIntroDebug: IntroDebug }).__mcScenarioIntroDebug.lines());
const beat = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcScenarioIntroDebug: IntroDebug }).__mcScenarioIntroDebug.beat());

test("Rhino's intro comic reads in Spanish", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "the lettering is the same at every size");
  const errors = trackErrors(page);
  await page.addInitScript(() =>
    localStorage.setItem("mc-settings", JSON.stringify({ version: 1, cardLanguage: "es" })),
  );
  await installWave6Helpers(page);
  await page.goto("/?unlock=all&screen=scenario-intro&scenario=rhino&seed=7");
  await waitForScene(page, "ScenarioIntro", 40000);
  await settle(page, { quietMs: 800, maxMs: 4000 });
  await waitFor(async () => ((await beat(page)) === 0 ? true : null), "the first beat", 8000);
  const first = await lines(page);
  expect(first.map((l) => l.text).join(" ")).toMatch(/camión de la basura|estruendo/);
  await page.keyboard.press("ArrowRight");
  await waitFor(async () => ((await beat(page)) === 1 ? true : null), "the second beat", 8000);
  await settle(page, { quietMs: 800, maxMs: 4000 });
  expect(await lines(page)).toEqual([{ speaker: "npc", text: "¡FUERA DE MI CAMINO! ¡NADIE PARA AL RINO!" }]);
  expect(errors).toEqual([]);
});
