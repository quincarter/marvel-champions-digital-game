import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText, findText, installPageHelpers, settle, waitFor } from "./helpers.js";
import { answerModNotice, serveCatalog, stageCatalog } from "./pack-catalog-helpers.js";
import { clickStop, hasStop, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

/**
 * Every Mod Store scenario's tile on Choose a scenario has a picture (#1215). Mephisto ships its own villain picture
 * (`pack.json` `pictures.villain`); The Punisher and The Rose ship none, and their tiles were empty: they now show
 * the villain's stage-I card. Set `SHOOT_1215=<dir>` to also write the PR's screenshots at every size.
 */
const PACKS = ["mephisto-nep", "punisher-pk", "the-rose-bf"] as const;
const SCENARIOS: Readonly<Record<string, string>> = {
  "mephisto-nep-mephisto": "Mephisto",
  "punisher-pk-punisher": "Punisher",
  "the-rose-bf-the-rose": "Rose",
};

const SIZES: readonly (readonly [string, number, number])[] = [
  ["se", 375, 667],
  ["pixel", 412, 924],
  ["tablet-portrait", 820, 1180],
  ["tablet", 1180, 820],
  ["desktop", 1440, 980],
];

interface TileDebug {
  readonly id: string;
  readonly baked: boolean;
}

const tiles = (page: Page): Promise<TileDebug[]> =>
  page.evaluate(() =>
    (window as unknown as { __mcScenarioSelectDebug: { tiles: () => TileDebug[] } }).__mcScenarioSelectDebug.tiles(),
  );

async function search(page: Page, text: string): Promise<void> {
  if (!(await hasStop(page, "scenario-search", "ScenarioSelect")))
    await clickStop(page, "scenario-search-toggle", "ScenarioSelect");
  await clickStop(page, "scenario-search", "ScenarioSelect");
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Backspace");
  if (text !== "") await page.keyboard.type(text);
  await settle(page);
}

test("a Mod Store scenario with no villain picture of its own shows its villain card on its tile", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(360_000);
  const staged = await stageCatalog(baseURL!, PACKS);
  await serveCatalog(page, staged);
  await installPageHelpers(page);
  await quietGuide(page);
  // Custom content on a shelf of its own, so one "Custom packs" chip shows the three scenarios together.
  await page.addInitScript(() => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}");
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, customPlacement: "bottom" }));
  });

  for (const pack of PACKS) {
    await page.goto(`/?screen=mod-store&pack=${pack}&unlock=all`);
    await waitForScene(page, "ModStore");
    // The mods notice asks once, on the first visit.
    if (pack === PACKS[0]) await answerModNotice(page);
    await settle(page);
    await clickText(page, "INSTALL (", { sceneKey: "ModStore", timeoutMs: 30_000 });
    await waitFor(
      async () => ((await findText(page, "REMOVE", "ModStore")).length > 0 ? true : null),
      `${pack} installs`,
      90_000,
    );
  }

  for (let i = 0; i < 10 && !(await activeScenes(page)).includes("Title"); i++) {
    await page.keyboard.press("Escape");
    await settle(page);
    await page.waitForTimeout(500);
  }
  await waitForScene(page, "Title");
  await settle(page);
  await clickText(page, "NEW GAME", { sceneKey: "Title" });
  await waitForScene(page, "ScenarioSelect");

  for (const [id, name] of Object.entries(SCENARIOS)) {
    await search(page, name);
    await waitFor(async () => (await hasStop(page, `scenario:${id}`, "ScenarioSelect")) || null, `the ${name} tile`);
    // The tile's picture is read from the installed pack: wait for it rather than for one frame.
    const tile = await waitFor(
      async () => (await tiles(page)).find((one) => one.id === id && one.baked) ?? null,
      `${name}'s tile picture`,
      20_000,
    );
    expect(tile.baked).toBe(true);
  }

  const out = process.env.SHOOT_1215;
  if (!out) return;
  mkdirSync(out, { recursive: true });
  await search(page, "");
  await clickStop(page, "filters-toggle", "ScenarioSelect");
  await settle(page);
  await clickStop(page, "scenario-chip:product:custom-packs", "ScenarioSelect");
  await settle(page);
  await clickStop(page, "filters-toggle", "ScenarioSelect");
  for (const [name, width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await settle(page);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(out, `scenario-tiles-${name}.png`) });
  }
  // A phone's shelf shows one tile at a time: the two fixed tiles on their own, by search.
  for (const [name, width, height] of SIZES.filter(([, width]) => width < 600)) {
    await page.setViewportSize({ width, height });
    for (const villain of ["Punisher", "Rose"]) {
      await search(page, villain);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: join(out, `scenario-tiles-${name}-${villain.toLowerCase()}.png`) });
    }
  }
});
