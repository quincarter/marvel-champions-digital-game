import { expect, test } from "@playwright/test";
import { clickText, installPageHelpers, waitForText } from "./helpers.js";

/**
 * Issue #1289: Jessica Drew's "Look at the top card of any deck" offers Red Skull's side-scheme deck beside the
 * encounter deck and her own, and picking it shows that deck's top card on the look sheet, named by its deck.
 * `?screen=board&fixture=jessica-peek` opens a real Red Skull game on her choice.
 */
test.use({ viewport: { width: 1440, height: 900 } });

test("Jessica Drew looks at the top card of Red Skull's side-scheme deck", async ({ page }) => {
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=jessica-peek");
  await waitForText(page, "The encounter deck", { timeoutMs: 30_000 });
  await waitForText(page, "Your deck");
  const option = await clickText(page, "The side-scheme deck");
  await clickText(page, "Confirm", { minY: option.y });
  const title = await waitForText(page, "the side-scheme deck", { timeoutMs: 15_000 });
  expect(title.some((m) => /look at the top card of the side-scheme deck/i.test(m.text))).toBe(true);

  // The card shown is the deck's top card, and it stays where it is.
  const look = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            game?: {
              pendingChoice: { prompt: { kind: string }; options: { optionId: string }[] } | null;
              scenarioDecks: Record<string, { deck: string[] }>;
            };
          };
        };
      };
    };
    const game = appSession().store.state.game!;
    return {
      prompt: game.pendingChoice?.prompt.kind,
      shown: game.pendingChoice?.options.map((o) => o.optionId),
      top: game.scenarioDecks["side-scheme deck"]?.deck[0],
    };
  });
  expect(look.prompt).toBe("lookAt");
  expect(look.shown).toEqual([look.top]);
});
