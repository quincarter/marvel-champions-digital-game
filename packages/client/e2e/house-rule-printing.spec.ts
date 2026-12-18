import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText, findText, installPageHelpers, settle, waitFor } from "./helpers.js";
import { answerModNotice, communityPackIds, serveCatalog, stageCatalog } from "./pack-catalog-helpers.js";
import { clickStop, hasStop, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { hook, quietGuide } from "./wave6-helpers-b.js";

/**
 * Issue #1443: an installed house-rule pack (Lost Traits) that changes a hero's identity shows up in the deck builder as an
 * identity printing named after the pack, and the deck saves the choice (`Deck.identityPrinting`). Modelled on
 * `deck-builder-identity-printing.spec.ts` (#1186), with the pack installed from the staged Mod Store.
 */
const RULE_PACK = "lost-traits-bf";
const IDENTITY = "01001a";
const PRINTING = "x.lost-traits-bf.01001a";

const stopKeys = async (page: Page): Promise<readonly string[]> =>
  ((await routeStops(page, "DeckBuilder"))?.stops ?? []).map((stop) => stop.key);

interface DeckRow {
  readonly id: string;
  readonly name: string;
  readonly identityPrinting: string | null;
}

test("the deck builder offers the Lost Traits printing and the deck saves it (#1443)", async ({ page, baseURL }) => {
  test.setTimeout(300_000);
  expect(communityPackIds(), "the Lost Traits pack is fetched (pnpm packs:fetch)").toContain(RULE_PACK);
  const staged = await stageCatalog(baseURL!, [RULE_PACK]);
  try {
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);
    await page.goto(`/?screen=mod-store&pack=${RULE_PACK}&unlock=all`);
    await waitForScene(page, "ModStore");
    await answerModNotice(page);
    await settle(page);
    await clickText(page, "INSTALL (", { sceneKey: "ModStore", timeoutMs: 30_000 });
    await waitFor(
      async () => ((await findText(page, "REMOVE", "ModStore")).length > 0 ? true : null),
      `${RULE_PACK} installs`,
      90_000,
    );

    // A new Spider-Man (Peter Parker) deck on a fresh load (the installed pack joins the pool at boot).
    await page.goto("/?screen=decks&unlock=all");
    await waitForScene(page, "Decks");
    await settle(page);
    await clickStop(page, "new-deck", "Decks");
    await waitForScene(page, "DeckBuilder");
    await settle(page);
    await clickStop(page, "identity-search", "DeckBuilder");
    await page.keyboard.type("Peter Parker");
    await waitFor(async () => ((await stopKeys(page)).includes(`identity:${IDENTITY}`) ? true : null), "the hero tile");
    await settle(page);
    for (let i = 0; i < 3 && !(await hasStop(page, "start:empty", "DeckBuilder")); i++) {
      await clickStop(page, `identity:${IDENTITY}`, "DeckBuilder");
      await page.waitForTimeout(800);
    }
    await clickStop(page, "start:empty", "DeckBuilder");
    await waitFor(async () => ((await hasStop(page, "identity-card", "DeckBuilder")) ? true : null), "the builder");
    await settle(page);
    if (await hasStop(page, "tab:deck", "DeckBuilder")) {
      await clickStop(page, "tab:deck", "DeckBuilder");
      await settle(page);
    }

    const keys = await stopKeys(page);
    expect(keys).toContain("printing:main");
    expect(keys).toContain(`printing:${PRINTING}`);

    await clickStop(page, `printing:${PRINTING}`, "DeckBuilder");
    await settle(page);
    await clickStop(page, "save", "DeckBuilder");
    await waitFor(
      async () => (((await hook<DeckRow[]>(page, "__mcDecksDebug", "decks")) ?? []).length > 0 ? true : null),
      "the saved deck is listed",
      30_000,
    ).catch(() => undefined);

    await page.goto("/?screen=decks&unlock=all");
    await waitForScene(page, "Decks");
    const saved = await waitFor(async () => {
      const rows = (await hook<DeckRow[]>(page, "__mcDecksDebug", "decks")) ?? [];
      return rows.find((row) => row.identityPrinting !== null) ?? null;
    }, "a saved deck that carries the printing");
    expect(saved.identityPrinting).toBe(PRINTING);

    // Deck check lists the identity as the deck plays it: its hero and alter-ego faces name the printing (#1555).
    await settle(page);
    await clickStop(page, `deck:${saved.id}`, "Decks");
    const opened = await waitFor(async () => {
      const scenes = await activeScenes(page);
      return scenes.includes("DeckCheck") ? "check" : scenes.includes("DeckActionsSheet") ? "sheet" : null;
    }, "Deck check, or the deck's options");
    if (opened === "sheet") {
      await settle(page);
      await clickStop(page, "action:check", "DeckActionsSheet");
    }
    await waitForScene(page, "DeckCheck");
    // A narrow screen lists the cards (and the identity's faces) on its Cards tab.
    await waitFor(async () => ((await hasStop(page, "back", "DeckCheck")) ? true : null), "Deck check is up");
    if (await hasStop(page, "tab:cards", "DeckCheck")) await clickStop(page, "tab:cards", "DeckCheck");
    const faces = await waitFor(async () => {
      const groups = await page
        .locator(`#mc-ui [data-scene="DeckCheck"] mc-deck-card-sections`)
        .first()
        .evaluate(
          (el) => (el as unknown as { faces: { tiles: { face: { kind: string; printing?: string } }[] }[] }).faces,
        )
        .catch(() => null);
      return groups && groups.length > 0 ? groups[0]!.tiles.map((tile) => tile.face) : null;
    }, "the identity's faces");
    expect(faces.filter((face) => face.kind === "hero" || face.kind === "alterEgo")).toEqual([
      { kind: "hero", printing: PRINTING },
      { kind: "alterEgo", printing: PRINTING },
    ]);
  } finally {
    staged.dispose();
  }
});
