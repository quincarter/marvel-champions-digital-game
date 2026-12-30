#!/usr/bin/env node
/**
 * Bakes the pictures the "Choose your table" step shows: one sample game, drawn by the real table, once in every layout
 * folder of `packages/client/src/table-layouts/`, on a desktop (`preview-wide.webp`) and a phone (`preview-tall.webp`),
 * written into the layout's own folder. Run it again whenever a table's look changes.
 *
 * Needs a dev server with the card art (`pnpm assets:fetch`):
 *   node scripts/bake-table-previews.mjs [--url http://localhost:5173] [--fixture zola-full]
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { LAYOUTS, SCREENS, launch, layoutIds, openPage } from "./lib/table-shots.mjs";

const { values } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:5173" },
    fixture: { type: "string", default: "zola-full" },
  },
});

const browser = await launch();
const encoder = await browser.newPage();
for (const [name, screen] of Object.entries(SCREENS)) {
  for (const id of layoutIds()) {
    const page = await openPage(browser, screen, id);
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
      { data: `data:image/png;base64,${png.toString("base64")}`, width: screen.width },
    );
    const file = path.join(LAYOUTS, id, `preview-${name}.webp`);
    writeFileSync(file, Buffer.from(webp, "base64"));
    console.log(`${id} ${name}: ${Math.round(Buffer.byteLength(webp, "base64") / 1024)} KB`);
    await page.context().close();
  }
}
await browser.close();
