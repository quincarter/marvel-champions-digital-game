import { expect, test, type Page } from "@playwright/test";
import { findText, focusRect, pressAt, pressKey, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { keepLayout } from "./helpers.js";

/**
 * On an upright tablet the hero's side is too low for its attachments and notes, so a "+N" stands for them (#659). The
 * attachments also lie in the play area: a press there opens the card itself, also after the tablet is turned, and the
 * chip shows the cards it stands for. Once Venom is exhausted it folds a note along with the card.
 */

const UPRIGHT = { width: 876, height: 1400 };
const SIDEWAYS = { width: 1400, height: 876 };

const inspected = (page: Page) =>
  page.evaluate(() => {
    const { sys } = window.__mcGame!.scene.getScene("InspectOverlay");
    return sys.isActive() ? (sys.settings.data as { instanceId: string }).instanceId : null;
  });

for (const [name, from] of [
  ["started upright", UPRIGHT],
  ["turned upright in the middle of a game", SIDEWAYS],
] as const)
  test(`opens the card pressed, and the cards behind the "+N", on a tablet ${name}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(from);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=drang-phase", { landing: "Board" });
    await settle(page);
    await pressKey(page, "x");
    await waitFor(
      () =>
        gameFacts<boolean>(page, "(s) => s.game.instances[s.game.players[0].identity.instanceId].exhausted || null"),
      "Venom exhausted",
    );
    await settle(page);
    await page.setViewportSize(UPRIGHT);
    await settle(page);
    const sense = await gameFacts<string>(
      page,
      "(s) => Object.values(s.game.instances).find((i) => i.cardId === '20009' && i.attachedTo).instanceId",
    );
    const chip = await waitFor(
      async () => (await findText(page, "+", "Board")).find((text) => /^\+\d$/.test(text.text)) ?? null,
      "the +N on Venom's side",
    );
    const card = await waitFor(() => focusRect(page, `card:${sense}`), "Spider-Sense in the play area");
    expect(card.y).toBeGreaterThan(chip.y);

    for (const at of [{ x: card.x + card.width / 2, y: card.y + card.height / 2 }, chip]) {
      await pressAt(page, at.x, at.y);
      await waitFor(async () => ((await inspected(page)) === sense ? true : null), "Spider-Sense opened");
      await pressKey(page, "Escape");
      await waitFor(async () => ((await inspected(page)) === null ? true : null), "Inspect closed");
      await settle(page);
    }
    expect(errors).toEqual([]);
  });
