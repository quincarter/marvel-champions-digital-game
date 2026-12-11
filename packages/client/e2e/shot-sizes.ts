import type { Page } from "@playwright/test";
import { settle } from "./helpers.js";

/** The screen sizes a changed screen is checked at (`scripts/shoot-app.mjs`), plus a Pixel held sideways. */
export const SHOT_SIZES = {
  se: { width: 375, height: 667 },
  pixel: { width: 412, height: 924 },
  "tablet-portrait": { width: 768, height: 1024 },
  tablet: { width: 1024, height: 768 },
  desktop: { width: 1440, height: 900 },
  "pixel-landscape": { width: 860, height: 360 },
} as const;

/**
 * Saves `<dir>/<name>-<size>.png` at every size. Does nothing without a `dir`. With `prepare`, each size starts from a fresh
 * page (resized, then `prepare` loads the screen and brings it to the state to shoot: a layout that changes with the
 * width is built for that width, as a player opening it there would see it); without, the page as it stands is resized
 * and shot, then put back to its size.
 */
export async function shotAtSizes(
  page: Page,
  dir: string,
  name: string,
  options: { prepare?: () => Promise<void> } = {},
): Promise<void> {
  if (!dir) return;
  const before = page.viewportSize();
  for (const [size, viewport] of Object.entries(SHOT_SIZES)) {
    await page.setViewportSize(viewport);
    if (options.prepare) await options.prepare();
    await settle(page, { quietMs: 400, maxMs: 2500 });
    await page.screenshot({ path: `${dir}/${name}-${size}.png` });
  }
  if (before) await page.setViewportSize(before);
  await settle(page, { quietMs: 300, maxMs: 1500 });
}
