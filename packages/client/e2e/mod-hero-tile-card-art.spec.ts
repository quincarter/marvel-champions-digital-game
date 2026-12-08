import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText, findText, installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";
import {
  answerModNotice,
  communityPreconHero,
  communityPreconId,
  serveCatalog,
  stageCatalog,
} from "./pack-catalog-helpers.js";
import { clickStop, hasStop, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

const PACK = "carnage-nep";
const packFile = (path: string): number =>
  readFileSync(fileURLToPath(new URL(`../../../content-packs/community/${PACK}/${path}`, import.meta.url))).byteLength;

/**
 * The size of the picture the hero tile `key` shows now (its blob URL read back), or null while it has none or the
 * tile's image has not decoded it yet (an `<img>` with that URL and a natural width).
 */
const tilePictureBytes = (page: Page, key: string): Promise<number | null> =>
  page.evaluate(async (key) => {
    const find = (root: ParentNode): Element | null => {
      for (const element of root.querySelectorAll("*")) {
        if (
          element.localName === "mc-hero-tile" &&
          (element as unknown as { model?: { key?: string } }).model?.key === key
        )
          return element;
        const inner = element.shadowRoot ? find(element.shadowRoot) : null;
        if (inner) return inner;
      }
      return null;
    };
    const tile = find(document) as unknown as { model?: { picture?: { src?: string | null } } } | null;
    const src = tile?.model?.picture?.src;
    if (!src) return null;
    const shown = (root: ParentNode): boolean =>
      [...root.querySelectorAll("*")].some(
        (element) =>
          (element instanceof HTMLImageElement &&
            element.src === src &&
            element.complete &&
            element.naturalWidth > 0) ||
          (element.shadowRoot !== null && shown(element.shadowRoot)),
      );
    const root = (tile as unknown as Element).shadowRoot;
    if (!root || !shown(root)) return null;
    return (await (await fetch(src)).arrayBuffer()).byteLength;
  }, key);

/**
 * An installed pack's hero tile on Take your seats follows the Hero art choice the way an official hero's does: Game
 * art shows the pack's own hero picture, Card art the pack's identity card. (Before, a pack's hero always showed its
 * full picture, whatever the choice.)
 */
test("an installed pack's hero tile follows Game and Card art", async ({ page, baseURL }) => {
  test.setTimeout(240_000);
  const staged = await stageCatalog(baseURL!, [PACK]);
  const errors = trackPageErrors(page);
  await serveCatalog(page, staged);
  await installPageHelpers(page);
  await quietGuide(page);

  await page.goto(`/?screen=mod-store&pack=${PACK}&unlock=all`);
  await waitForScene(page, "ModStore");
  await answerModNotice(page);
  await settle(page);
  await clickText(page, "INSTALL (", { sceneKey: "ModStore", timeoutMs: 30_000 });
  await waitFor(
    async () => ((await findText(page, "REMOVE", "ModStore")).length > 0 ? true : null),
    `${PACK} installs`,
    90_000,
  );
  await settle(page);
  for (let i = 0; i < 10 && !(await activeScenes(page)).includes("Title"); i++) {
    await page.keyboard.press("Escape");
    await settle(page);
    await page.waitForTimeout(500);
  }
  await waitForScene(page, "Title");
  await settle(page);
  await clickText(page, "NEW GAME", { sceneKey: "Title" });
  await waitForScene(page, "ScenarioSelect");
  await waitFor(async () => (await hasStop(page, "next", "ScenarioSelect")) || null, "scenario list", 15_000);
  await clickStop(page, "scenario:rhino", "ScenarioSelect");
  await settle(page);
  await clickStop(page, "next", "ScenarioSelect");
  await waitForScene(page, "Seats");

  // Search the hero so its tile is on screen (a tile off the view drops its picture).
  if (!(await hasStop(page, "hero-search", "Seats"))) await clickStop(page, "hero-search-toggle", "Seats");
  await clickStop(page, "hero-search", "Seats");
  await page.keyboard.type(communityPreconHero(PACK));
  const tile = `hero:precon:${communityPreconId(PACK)}`;
  await waitFor(
    async () => ((await routeStops(page, "Seats"))?.stops.some((s) => s.key === tile) ? true : null),
    "the pack's hero tile",
    20_000,
  );

  const picture = packFile("art/hero.webp");
  const card = packFile("cards/en/x.carnage-nep.01a.webp");
  expect(picture).not.toBe(card);
  // Game art (the default): the pack's hero picture.
  await waitFor(async () => ((await tilePictureBytes(page, tile)) === picture ? true : null), "Game art", 20_000);
  // Card art: the identity card.
  await clickStop(page, "hero-art", "Seats");
  await settle(page);
  await waitFor(async () => ((await tilePictureBytes(page, tile)) === card ? true : null), "Card art", 20_000);
  // And back to Game art (no promo is earned, so the button steps straight back).
  await clickStop(page, "hero-art", "Seats");
  await settle(page);
  await waitFor(async () => ((await tilePictureBytes(page, tile)) === picture ? true : null), "Game art again", 20_000);
  expect(errors).toEqual([]);
  staged.dispose();
});
