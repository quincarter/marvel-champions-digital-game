import type { Page } from "@playwright/test";
import { clickText, guideStepId, settle, waitFor } from "./helpers.js";
import { hook, openApp, startMechanicLesson, type Rect } from "./wave6-helpers-b.js";

/** Opens Storm's lesson with large cards, at its step about Storm herself. */
export async function openStormStep(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, cardSize: "large" }));
  });
  await openApp(page, "unlock=all");
  await startMechanicLesson(page, "storm");
  await waitFor(
    async () => {
      if ((await guideStepId(page)) === "weather-control") return true;
      await clickText(page, "Skip this step", { sceneKey: "Board" });
      await settle(page);
      return null;
    },
    "the step about Storm",
    30_000,
  );
  await settle(page);
}

export const heroRing = (page: Page): Promise<Rect | null> => hook<Rect>(page, "__mcBoardDebug", "guideAnchorRect");
