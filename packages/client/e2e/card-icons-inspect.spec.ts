import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { press } from "./x-men-helpers.js";

/**
 * Issue #1518 (a player's feedback): what the icons on a card mean and whether they count now. Inspect on Breakin' &
 * Takin' (Core 107), a side scheme in play, lists its hazard icon as counting and its boost icons as not counting, and
 * pressing the hazard icon's name opens the Rules glossary there. Pressed with a mouse on the desktop and a real tap on
 * the phone.
 */

const PAGE = '#mc-ui [data-scene="InspectOverlay"] mc-inspect-page';

/** Every word under `selector`, through shadow roots, squashed to lower-case letters and digits. */
const textsOf = (page: Page, selector: string): Promise<string> =>
  page.evaluate((sel) => {
    const words: string[] = [];
    const visit = (node: ParentNode): void => {
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) words.push(child.textContent ?? "");
        else if (child instanceof Element) {
          if (child.shadowRoot) visit(child.shadowRoot);
          visit(child);
        }
      }
    };
    for (const root of document.querySelectorAll(sel)) {
      if (root.shadowRoot) visit(root.shadowRoot);
      visit(root);
    }
    return words
      .join(" ")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "");
  }, selector);

test("issue #1518: Inspect explains a side scheme's icons, and an icon's name opens the glossary", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await openApp(page, "screen=board&fixture=crowded", { landing: "Board" });
  await settle(page, { quietMs: 600, maxMs: 6000 });

  const scheme = await waitFor(
    () =>
      page.evaluate(() => {
        const game = (
          window as unknown as {
            __mcBoardDebug: {
              tableGame(): { villainArea: string[]; instances: Record<string, { cardId: string }> } | null;
            };
          }
        ).__mcBoardDebug.tableGame();
        return game?.villainArea.find((id) => game.instances[id]?.cardId === "01107") ?? null;
      }),
    "Breakin' & Takin' in play",
    30_000,
  );
  await page.evaluate((instanceId) => {
    const game = (
      window as unknown as {
        __mcGame: { scene: { getScene(key: string): { scene: { launch(key: string, data: unknown): void } } } };
      }
    ).__mcGame;
    game.scene.getScene("Board").scene.launch("InspectOverlay", { instanceId });
  }, scheme);

  const chip = page.locator(`${PAGE} [data-stop="chip:keyword:hazardIcon"]`).first();
  await chip.waitFor({ state: "attached", timeout: 15_000 });
  await settle(page, { quietMs: 500, maxMs: 4000 });
  const words = await textsOf(page, PAGE);
  expect(words).toContain("hazardicon");
  expect(words).toContain("countsnowdeals1extraencountercardineachvillainphase");
  expect(words).toContain("boosticon2");
  expect(words).toContain("doesntcountrightnow");

  await chip.scrollIntoViewIfNeeded();
  const box = await chip.boundingBox();
  if (!box) throw new Error("no box for the hazard icon's name");
  await press(page, phone, box.x + box.width / 2, box.y + box.height / 2);
  await waitFor(
    async () => ((await activeScenes(page)).includes("RulesOverlay") ? true : null),
    "the glossary",
    15_000,
  );
  await settle(page, { quietMs: 500, maxMs: 4000 });
  // The glossary's own page, not the Inspect sheet that held the chip: the hazard icon's definition is on it.
  const rules = await textsOf(page, '#mc-ui [data-scene="RulesOverlay"]');
  expect(rules).toContain("eachhazardiconinplaydealsoneextraencountercard");
  expect(errors).toEqual([]);
});
