import { expect, test, type Page } from "@playwright/test";
import { isPhonePage, isSceneUp, settle, trackPageErrors, waitFor } from "./helpers.js";
import { clickStop, hasStop, installWave6Helpers, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The campaign map (#1688), on The Galaxy's Most Wanted: a place is selected by a press and says what it knows, the Market on the way is
 * the Market's own page, a phone swipe over a place only scrolls, and a controller walks the places.
 */

const SCENE = "CampaignRun";

const openMap = async (page: Page, stop: string): Promise<void> => {
  await installWave6Helpers(page);
  await openApp(page, `screen=campaign-map&stop=${stop}`, { landing: SCENE });
  await expect(page.locator("mc-run-map [data-stop^='place:']")).toHaveCount(9);
  await expect(page.locator("mc-run-map[entering]")).toHaveCount(0);
};
const place = (page: Page, id: string) => page.locator(`mc-run-map [data-stop="place:${id}"]`);
const plate = (page: Page) => page.locator("mc-run-plate");
const scrollTop = (page: Page): Promise<number> =>
  page.locator("mc-run-map .scroll").evaluate((element) => element.scrollTop);

test("a press on a place says what it remembers, and the way back leads to the crew", async ({ page }) => {
  const errors = trackPageErrors(page);
  await openMap(page, "afterIssue3");
  await expect(place(page, "nebula")).toHaveAttribute("aria-pressed", "true");

  await place(page, "infiltrate-the-museum").click();
  await expect(plate(page)).toContainText("The Collector kept 2 of your cards");
  await place(page, "market-escape-the-museum").click();
  const cards = plate(page).locator("[data-stop^='card:']");
  await expect(cards).toHaveCount(2);
  // The words keep their room beside the cards.
  const words = await plate(page)
    .locator(".words")
    .evaluate((element) => [element.scrollHeight - element.clientHeight, element.clientWidth] as const);
  expect(words[0]).toBeLessThanOrEqual(0);
  expect(words[1]).toBeGreaterThan(130);
  await cards.first().click();
  await waitForScene(page, "InspectOverlay");
  await page.keyboard.press("Escape");
  await waitFor(async () => !(await isSceneUp(page, "InspectOverlay")), "the card's sheet closes");

  await clickStop(page, "crew", SCENE);
  await expect(place(page, "nebula")).toHaveAttribute("aria-pressed", "true");
  expect(await hasStop(page, "briefing", SCENE)).toBe(true);
  expect(errors).toEqual([]);
});

test("the Cover leads to the map, and an issue read again comes back to its place", async ({ page }) => {
  await openMap(page, "afterIssue3");
  await clickStop(page, "back", SCENE);
  await waitForScene(page, "CampaignCover");
  await clickStop(page, "issues", "CampaignCover");
  await waitForScene(page, SCENE);
  await place(page, "infiltrate-the-museum").click();
  await clickStop(page, "issue:infiltrate-the-museum", SCENE);
  await waitForScene(page, "CampaignIssue");
  await clickStop(page, "back", "CampaignIssue");
  await waitForScene(page, SCENE);
  await expect(place(page, "infiltrate-the-museum")).toHaveAttribute("aria-pressed", "true");
  await expect(place(page, "infiltrate-the-museum")).toBeInViewport();
});

test("the Market on the map is the Market's own page", async ({ page }) => {
  await openMap(page, "afterIssue1");
  await clickStop(page, "market", SCENE);
  await waitForScene(page, "CampaignMarket");
});

test("a phone swipe that lifts over a place scrolls and selects nothing", async ({ page }) => {
  test.skip(!isPhonePage(page), "a finger's swipe");
  await openMap(page, "afterIssue1");
  const before = await scrollTop(page);
  const target = (await place(page, "infiltrate-the-museum").boundingBox())!;
  const x = target.x + target.width / 2;
  const y = target.y + 60;
  const cdp = await page.context().newCDPSession(page);
  const at = (dy: number) => ({ touchPoints: [{ x, y: y - dy, id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", ...at(0) });
  for (let dy = 15; dy <= 120; dy += 15) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", ...at(dy) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await settle(page);
  expect(await scrollTop(page)).toBeGreaterThan(before);
  await expect(place(page, "market-infiltrate-the-museum")).toHaveAttribute("aria-pressed", "true");
});

test("a phone swipe along a Market's cards opens none of them, and a tap does", async ({ page }) => {
  test.skip(!isPhonePage(page), "a finger's swipe");
  await openMap(page, "afterIssue3");
  await clickStop(page, "place:market-infiltrate-the-museum", SCENE);
  const card = page.locator('mc-run-plate [data-stop^="card:"]').first();
  const target = (await card.boundingBox())!;
  const x = target.x + target.width * 0.8;
  const y = target.y + target.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const at = (dx: number) => ({ touchPoints: [{ x: x - dx, y, id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", ...at(0) });
  for (let dx = 6; dx <= 30; dx += 6) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", ...at(dx) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(500);
  expect(await isSceneUp(page, "InspectOverlay")).toBe(false);
  await card.tap();
  await waitForScene(page, "InspectOverlay");
});

test("on a phone, Back to the crew brings the crew back into view", async ({ page }) => {
  test.skip(!isPhonePage(page), "a map that scrolls");
  await openMap(page, "afterIssue4");
  await place(page, "brotherhood-of-badoon").scrollIntoViewIfNeeded();
  await clickStop(page, "place:brotherhood-of-badoon", SCENE);
  await clickStop(page, "crew", SCENE);
  await expect(page.locator('mc-run-map [aria-pressed="true"]')).toBeInViewport({ ratio: 0.6 });
});

test("the first place is whole when the map opens, its ring and the crew over it included", async ({ page }) => {
  await installWave6Helpers(page);
  await openApp(page, "screen=campaign-map&campaign=trors&stop=fresh", { landing: SCENE });
  await expect(page.locator("mc-run-map[entering]")).toHaveCount(0);
  // Measured by now, not still at the size it starts from.
  const scroll = page.locator("mc-run-map .scroll");
  await expect
    .poll(() => scroll.evaluate((box) => box.querySelector<HTMLElement>(".stage")!.offsetWidth - box.clientWidth))
    .toBe(0);
  // The stage cuts off what is outside it, and nothing above it can be scrolled to.
  const inside = await scroll.evaluate((box) => {
    const stage = box.querySelector(".stage")!.getBoundingClientRect();
    const parts = [...box.querySelectorAll(".orbit, .crew .face")].map((part) => part.getBoundingClientRect().top);
    const tags = [...box.querySelectorAll(".tag")].map((tag) => tag.getBoundingClientRect().bottom);
    return { parts: parts.length, above: Math.min(...parts) - stage.top, below: stage.bottom - Math.max(...tags) };
  });
  expect(inside.parts).toBeGreaterThan(1);
  expect(inside.above).toBeGreaterThanOrEqual(0);
  expect(inside.below).toBeGreaterThanOrEqual(0);
});

test("the arrow keys walk from place to place and Enter selects one", async ({ page }) => {
  test.skip(isPhonePage(page), "a keyboard");
  await openMap(page, "afterIssue3");
  const focused = () =>
    page.evaluate(
      (scene) =>
        (window as unknown as { __mcFocusState?: Record<string, () => { focus: string | null }> }).__mcFocusState?.[
          scene
        ]?.().focus ?? null,
      SCENE,
    );
  // Back takes the first press; the places are under it, and right leads along the route.
  const walk: (string | null)[] = [];
  for (const key of ["ArrowUp", "ArrowDown", "ArrowRight", "ArrowRight"]) {
    const from = await focused();
    await page.keyboard.press(key);
    walk.push(
      await waitFor(async () => {
        const now = await focused();
        return now !== from ? now : null;
      }, `${key} moves the focus`),
    );
  }
  expect(walk).toEqual([
    "back",
    "place:brotherhood-of-badoon",
    "place:infiltrate-the-museum",
    "place:escape-the-museum",
  ]);
  await page.keyboard.press("Enter");
  await expect(place(page, "escape-the-museum")).toHaveAttribute("aria-pressed", "true");

  // The way back goes from the plate once it is pressed, and the focus is on the crew's place.
  for (const key of ["ArrowDown", "ArrowDown", "ArrowRight", "ArrowRight"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(150);
  }
  expect(await focused()).toBe("crew");
  await page.keyboard.press("Enter");
  await waitFor(async () => ((await focused()) === "place:nebula" ? true : null), "the focus is on the crew's place");
});

for (const campaign of [
  "gmw",
  "trors",
  "sm",
  "mts",
  "mut_gen",
  "next_evol",
  "aoa",
  "aos",
  "mojo",
  "fne",
  "shadowland",
]) {
  test(`with reduced motion ${campaign}'s map is simply there`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await installWave6Helpers(page);
    await openApp(page, `screen=campaign-map&campaign=${campaign}&stop=afterIssue2`, { landing: SCENE });
    await expect(page.locator("mc-run-map .crew")).toBeVisible();
    const moving = await page
      .locator("mc-run-map")
      .evaluate((element) => element.shadowRoot!.getAnimations().filter((one) => one.playState === "running").length);
    expect(moving).toBe(0);
  });
}

for (const { campaign, setting, first, next, says, stop = "afterIssue3", places = 5 } of [
  {
    campaign: "trors",
    setting: "hydra-america",
    first: "crossbones",
    next: "zola",
    says: "S.H.I.E.L.D. let you keep",
  },
  { campaign: "sm", setting: "new-york", first: "sandman", next: "sinister-six", says: "reputation" },
  { campaign: "mts", setting: "five-worlds", first: "ebony-maw", next: "hela", says: "Cosmo joined you" },
  {
    campaign: "mut_gen",
    setting: "mutant-america",
    first: "project-wideawake",
    next: "mansion-attack",
    says: "Rictor",
  },
  {
    campaign: "next_evol",
    setting: "underground",
    first: "on-the-run",
    next: "mister-sinister",
    says: "for the rest of the campaign",
  },
  { campaign: "aoa", setting: "broken-time", first: "four-horsemen", next: "dark-beast", says: "lost mutants" },
  { campaign: "aos", setting: "case-board", first: "black-widow", next: "thunderbolts", says: "keeps 5 secrets" },
  {
    campaign: "mojo",
    setting: "on-air",
    first: "magog",
    next: "mojo",
    says: "checked off 1 genre set",
    stop: "afterIssue2",
    places: 3,
  },
  {
    campaign: "shadowland",
    setting: "hand-fortress",
    first: "shadows-in-the-night",
    next: "heart-of-shadow",
    says: "out of the campaign",
    stop: "afterIssue2",
    places: 3,
  },
  {
    campaign: "fne",
    setting: "radar-city",
    first: "art-museum-heist",
    // They stand where they last won until they choose.
    next: "the-getaway",
    says: "tough status card",
    stop: "afterIssue2",
    places: 6,
  },
]) {
  test(`${campaign}'s map is drawn over its own ground, and remembers its own story`, async ({ page }) => {
    const errors = trackPageErrors(page);
    await installWave6Helpers(page);
    await openApp(page, `screen=campaign-map&campaign=${campaign}&stop=${stop}`, { landing: SCENE });
    await expect(page.locator(`mc-run-map[setting="${setting}"]`)).toBeVisible();
    await expect(page.locator("mc-run-map [data-stop^='place:']")).toHaveCount(places);
    await expect(page.locator("mc-run-map[entering]")).toHaveCount(0);
    await expect(place(page, next)).toHaveAttribute("aria-pressed", "true");
    await place(page, first).click();
    await expect(plate(page)).toContainText(says);
    await clickStop(page, "crew", SCENE);
    await clickStop(page, "briefing", SCENE);
    await waitForScene(page, "CampaignBriefing");
    expect(errors).toEqual([]);
  });
}
