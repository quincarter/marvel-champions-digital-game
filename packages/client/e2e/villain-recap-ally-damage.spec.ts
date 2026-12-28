import { expect, test } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { reachVillainRecap } from "./overlay-helpers.js";
import { installWave6Helpers, trackErrors, visibleTexts } from "./wave6-helpers-a.js";
import { hook, type Rect } from "./wave6-helpers-b.js";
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
  expect(
    shown.map((text) => text.toUpperCase()),
    "Watch again is not offered on this table",
  ).not.toContain("WATCH AGAIN");
  expect(shown).toContain("6 → 4");
  for (const name of ["Iron Man", "Tigra", "Mockingbird"]) {
    expect(shown).toContain(`${name} took 1 damage from Concussive Blast.`);
  }
  expect(errors).toEqual([]);
});

/** On a phone the steps scroll right above the auto-advance switch, so a swipe up or down can lift over it (#227). */
test("a swipe of the recap's steps that lifts on the auto-advance switch leaves it; a tap flips it", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "a touch swipe");
  test.setTimeout(120_000);
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, villainAutoAdvance: "off", flipEncounterCards: false, holdEncounterCards: false }),
    ),
  );
  await page.setViewportSize({ width: 375, height: 667 });
  await installWave6Helpers(page);
  await page.goto("/?screen=concussive-blast");
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 30_000);
  await settle(page);
  await reachVillainRecap(page, true);
  await settle(page);

  const shows = async (text: string) => (await visibleTexts(page)).some((entry) => entry.text === text);
  const toggle = (await hook<Rect>(page, "__mcVillainPhaseDebug", "toggleRect"))!;
  const x = toggle.x + toggle.width / 2;
  const lift = toggle.y + toggle.height / 2;
  expect(await shows("AUTO-ADVANCE OFF")).toBe(true);

  // The steps end 10px above the switch; on this phone the strip of them is short.
  const from = toggle.y - 40;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x, y, id: 1 }] });
  await touch("touchStart", from);
  for (let i = 1; i <= 10; i++) await touch("touchMove", from + ((lift - from) * i) / 10);
  await touch("touchEnd");
  await cdp.detach();
  await settle(page);
  expect(await shows("AUTO-ADVANCE OFF"), "a swipe that lifted on the switch leaves it").toBe(true);

  await page.touchscreen.tap(x, lift);
  await waitFor(async () => ((await shows("AUTO-ADVANCE ON")) ? true : null), "a tap flips the switch", 10_000);
});
