#!/usr/bin/env node
/**
 * Bakes the pictures the "Choose your table" step shows: one sample game, drawn by the real table, once in every layout
 * folder of `packages/client/src/table-layouts/`, on a desktop (`preview-wide.webp`) and a phone (`preview-tall.webp`),
 * written into the layout's own folder. Run it again whenever a table's look changes.
 *
 * Needs a dev server with the card art (`pnpm assets:fetch`):
 *   node scripts/bake-table-previews.mjs [--url http://localhost:5173] [--fixture zola-full]
 */
import { readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "playwright";

const { values } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:5173" },
    fixture: { type: "string", default: "zola-full" },
  },
});

const LAYOUTS = fileURLToPath(new URL("../packages/client/src/table-layouts/", import.meta.url));
const SHOTS = [
  { name: "wide", viewport: { width: 1440, height: 900 }, scale: 1, width: 1200, touch: false },
  { name: "tall", viewport: { width: 390, height: 780 }, scale: 2, width: 540, touch: true },
];
/** Nothing that waits for a press or covers the table. */
const QUIET = { version: 1, cardLanguage: "en", battleBanter: false, missionCard: false, musicVolume: 0 };

const ids = readdirSync(LAYOUTS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
const encoder = await browser.newPage();
for (const shot of SHOTS) {
  for (const id of ids) {
    const context = await browser.newContext({
      viewport: shot.viewport,
      deviceScaleFactor: shot.scale,
      hasTouch: shot.touch,
      isMobile: shot.touch,
      reducedMotion: "reduce",
      locale: "en-US",
    });
    await context.addInitScript(
      (settings) => {
        localStorage.setItem("mc-settings", settings);
        localStorage.setItem("mc-guide", JSON.stringify({ version: 1, level: "off", chooserSeen: true }));
        localStorage.setItem("mc-achievements-seen", "[]");
      },
      JSON.stringify({ ...QUIET, tableLayout: id }),
    );
    const page = await context.newPage();
    await page.goto(`${values.url}/?screen=board&fixture=${values.fixture}`, { timeout: 180_000 });
    // Past the table's way in and the "Now playing" label.
    await page.waitForTimeout(20000);
    const png = await page.screenshot();
    const webp = await encoder.evaluate(
      async ({ data, width }) => {
        const image = new Image();
        image.src = data;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = Math.round((image.height * width) / image.width);
        const context = canvas.getContext("2d");
        context.imageSmoothingQuality = "high";
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/webp", 0.72).split(",")[1];
      },
      { data: `data:image/png;base64,${png.toString("base64")}`, width: shot.width },
    );
    const file = path.join(LAYOUTS, id, `preview-${shot.name}.webp`);
    writeFileSync(file, Buffer.from(webp, "base64"));
    console.log(`${id} ${shot.name}: ${Math.round(Buffer.byteLength(webp, "base64") / 1024)} KB`);
    await context.close();
  }
}
await browser.close();
