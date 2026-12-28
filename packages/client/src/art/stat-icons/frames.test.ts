import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { STAT_ICON_FRAMES } from "./frames.js";

/** Callers build frame names from a stat or a number, so an SVG added or renamed without a new sheet would not show. */
test("the sheet holds every drawn icon (after changing one: node scripts/stat-icons-sheet.mjs)", () => {
  const drawn = readdirSync(fileURLToPath(new URL("./svg", import.meta.url)), { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".svg"))
    .map((file) => file.slice(0, -4).replaceAll("\\", "/"));
  expect(Object.keys(STAT_ICON_FRAMES).sort()).toEqual(drawn.sort());
});
