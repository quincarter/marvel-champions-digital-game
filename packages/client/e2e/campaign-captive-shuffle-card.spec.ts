import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, routeStops, visibleTexts, waitForScene } from "./wave6-helpers-a.js";
import { answerChoice, quietGuide } from "./wave6-helpers-b.js";
import { answerBriefing } from "./briefing-helpers.js";

/**
 * Mutant Genesis's setup offers to shuffle each recorded CAPTIVE ally into a player's deck (MC32 p. 12). Reported by
 * @GarethMagi (#1563): the offer read only "Shuffle Rictor into a player's deck", with no card to judge him by. The
 * offer now shows Rictor's card at the row's left, which opens the card hover on a desktop.
 *
 * `?screen=mut-gen-captive` is the run before scenario 3 with Rictor recorded. Written for the local gate; not CI.
 */

type Rect = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
interface ChoiceHoverDebug {
  hoverRects(): [string, Rect][];
  hoverShown(): string | null;
}
const hoverRects = (page: Page): Promise<[string, Rect][]> =>
  page.evaluate(
    () => (window as unknown as { __mcChoiceDebug?: ChoiceHoverDebug }).__mcChoiceDebug?.hoverRects() ?? [],
  );
const hoverShown = (page: Page): Promise<string | null> =>
  page.evaluate(
    () => (window as unknown as { __mcChoiceDebug?: ChoiceHoverDebug }).__mcChoiceDebug?.hoverShown() ?? null,
  );

test("the captive ally's offer shows his card, with the hover", async ({ page }, info) => {
  test.setTimeout(240_000);
  await installWave6Helpers(page);
  await quietGuide(page);
  await page.goto("/?screen=mut-gen-captive");
  await waitForScene(page, "CampaignBriefing", 90_000);
  // The run's reward calls ("up to 1 event ...") are declined, then the rest answered as `answerBriefing` does.
  const keys = async (): Promise<string[]> =>
    (await routeStops(page, "CampaignBriefing"))?.stops.map((s) => s.key) ?? [];
  for (let declined = 0; declined < 6 && (await keys()).includes("call-decline"); declined++) {
    await clickStop(page, "call-decline", "CampaignBriefing");
    await settle(page);
  }
  await answerBriefing(page);
  await clickStop(page, "open", "CampaignBriefing");
  // The offer's row, and the card picture drawn at its left (one the hover knows).
  const thumb = await waitFor(
    async () => {
      if (!(await activeScenes(page)).includes("ChoiceOverlay")) return null;
      const row = (await visibleTexts(page)).find((t) => /Shuffle\s+Rictor\s+into\s+a\s+player's\s+deck/.test(t.text));
      if (!row) {
        // Another setup decision first (The Sentinel Factory's order of players): answered as a player would.
        await answerChoice(page, 0);
        return null;
      }
      const rects = await hoverRects(page);
      return rects.find(([, r]) => r.y <= row.y + row.h && r.y + r.height >= row.y && r.x + r.width <= row.x) ?? null;
    },
    "Rictor's offer with his card beside it",
    120_000,
  );
  const [instanceId, rect] = thumb;
  expect(rect.width).toBeGreaterThan(0);
  await settle(page, { quietMs: 300, maxMs: 2000 });
  await page.screenshot({ path: info.outputPath("captive-offer.png") });
  if (info.project.name === "desktop") {
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await waitFor(
      async () => ((await hoverShown(page)) === instanceId ? true : null),
      "the card hover over Rictor",
      10_000,
    );
    await page.screenshot({ path: info.outputPath("captive-offer-hover.png") });
  }
});
