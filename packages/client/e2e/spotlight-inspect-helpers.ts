import type { Page } from "@playwright/test";
import { activeScenes, waitFor } from "./helpers.js";
import type { Rect } from "./wave6-helpers-b.js";

/**
 * The spotlight's Inspect button (a Discord request): where the boost card and encounter card spotlights publish it,
 * and what the Inspect sheet it opens shows.
 */

export type SpotlightHook = "__mcBoostSpotlightDebug" | "__mcEncounterSpotlightDebug";

/** The Inspect button's rect while it shows on the spotlight, or null (no spotlight, or the card's face not up yet). */
export const spotlightInspectRect = (page: Page, hook: SpotlightHook): Promise<Rect | null> =>
  page.evaluate(
    (key) =>
      (window as unknown as Record<string, { inspectRect?: () => Rect | null } | null | undefined>)[
        key
      ]?.inspectRect?.() ?? null,
    hook,
  );

/** Waits for the Inspect button to show on the spotlight. */
export const spotlightInspectShown = (page: Page, hook: SpotlightHook): Promise<Rect> =>
  waitFor(() => spotlightInspectRect(page, hook), "the spotlight's Inspect button", 8000);

export const inspectOpen = async (page: Page): Promise<boolean> =>
  (await activeScenes(page)).includes("InspectOverlay");

/** Inspect is the `mc-inspect-page` element in the panel layer: its words are DOM, through shadow roots. */
const PAGE = '#mc-ui [data-scene="InspectOverlay"] mc-inspect-page';

const squash = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Waits until the Inspect sheet is up and names `name`. */
export async function inspectShows(page: Page, name: string): Promise<void> {
  await waitFor(
    async () => {
      if (!(await inspectOpen(page))) return null;
      const words = await page.evaluate((selector) => {
        const out: string[] = [];
        const visit = (node: ParentNode): void => {
          for (const child of node.childNodes) {
            if (child.nodeType === Node.TEXT_NODE) out.push(child.textContent ?? "");
            else if (child instanceof Element) {
              if (child.shadowRoot) visit(child.shadowRoot);
              visit(child);
            }
          }
        };
        const root = document.querySelector(selector);
        if (root?.shadowRoot) visit(root.shadowRoot);
        if (root) visit(root);
        return out.join(" ");
      }, PAGE);
      return squash(words).includes(squash(name)) ? true : null;
    },
    `the Inspect sheet for ${name}`,
    15_000,
  );
}

/** Waits until the Inspect sheet has closed. */
export const inspectClosed = (page: Page): Promise<true> =>
  waitFor(async () => ((await inspectOpen(page)) ? null : true), "the Inspect sheet closes", 8000);
