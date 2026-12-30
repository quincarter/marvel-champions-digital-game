/**
 * What the scripts that take pictures of the game's tables share (`bake-table-previews.mjs`,
 * `record-landing-tables.mjs`): the layouts, found by their folders, the two screens, and a page with one picked.
 */
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

export const LAYOUTS = fileURLToPath(new URL("../../packages/client/src/table-layouts/", import.meta.url));
export const layoutIds = () =>
  readdirSync(LAYOUTS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

/** A computer and a phone. `width` is how wide the finished picture is. */
export const SCREENS = {
  wide: { viewport: { width: 1440, height: 900 }, scale: 1, width: 1200, touch: false },
  tall: { viewport: { width: 390, height: 780 }, scale: 2, width: 540, touch: true },
};

/** Nothing that waits for a press or covers the table. */
const QUIET = { version: 1, battleBanter: false, missionCard: false, musicVolume: 0 };

export const launch = () => chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });

/** A page with the layout `id` picked, the guide off, and `settings` over the quiet ones. */
export async function openPage(browser, { viewport, scale, touch }, id, { language = "en", motion, settings } = {}) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: scale,
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: motion ? "no-preference" : "reduce",
    locale: language === "es" ? "es-ES" : "en-US",
  });
  await context.addInitScript(
    (saved) => {
      localStorage.setItem("mc-settings", saved);
      localStorage.setItem("mc-guide", JSON.stringify({ version: 1, level: "off", chooserSeen: true }));
      localStorage.setItem("mc-achievements-seen", "[]");
    },
    JSON.stringify({ ...QUIET, tableLayout: id, cardLanguage: language, ...settings }),
  );
  return context.newPage();
}
