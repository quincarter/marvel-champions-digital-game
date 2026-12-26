import { expect, test } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { reachVillainRecap } from "./overlay-helpers.js";
import { installWave6Helpers, trackErrors, visibleTexts } from "./wave6-helpers-a.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1712 (reported by @telemak0): Concussive Blast, drawn as a boost card, dealt 1 damage to the hero and to each
 * ally, but the villain-phase recap showed only the hero's. Played from the `?screen=concussive-blast` jump: a real
 * Rhino game with Tigra and Mockingbird in play.
 */
test("the villain-phase recap shows the damage a boost card dealt to allies", async ({ page }, info) => {
  test.setTimeout(120_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, villainAutoAdvance: "off", flipEncounterCards: false, holdEncounterCards: false }),
    ),
  );
  // The smallest phone the game supports: the ally tile has the least room there.
  if (phone) await page.setViewportSize({ width: 375, height: 667 });
  await installWave6Helpers(page);
  await page.goto("/?screen=concussive-blast");
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 30_000);
  await settle(page);

  await reachVillainRecap(page, phone);
  await settle(page);
  if (SHOT) await page.screenshot({ path: `${SHOT}/villain-recap-ally-damage-${info.project.name}.png` });
  const shown = (await visibleTexts(page)).map((entry) => entry.text);
  expect(shown).toContain("2 ALLIES");
  expect(shown).toContain("6 → 4");
  for (const name of ["Iron Man", "Tigra", "Mockingbird"]) {
    expect(shown).toContain(`${name} took 1 damage from Concussive Blast.`);
  }
  expect(errors).toEqual([]);
});
