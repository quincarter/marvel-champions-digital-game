import { expect, test } from "@playwright/test";
import { clickText, findText, installPageHelpers, isPhonePage, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { hook } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1343 (GarethMagi): cards going under Operation Zero Tolerance (Project Wideawake) slid away with an animation
 * easy to miss, until the players were one card from losing. A callout now says which card went, the card that loses
 * the game, how many are left, and warns one or two cards from the loss. The move is fed through
 * `__mcBoardDebug.lossCallout` as real cards of a real Project Wideawake game going into the scheme's real pile.
 */
type Line = { readonly headline: string; readonly detail: string; readonly near: boolean };

test("a card going under Operation Zero Tolerance draws a callout with the count and the warning", async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&scenario=project-wideawake&seed=3");
  // Keep the opening hand: the mulligan sits over the table, and the callout waits for the table to be uncovered.
  await clickText(page, "Decline", { sceneKey: "ChoiceOverlay", timeoutMs: 120_000 });
  await settle(page, { quietMs: 600, maxMs: 6000 });

  const lines = await hook<readonly Line[]>(page, "__mcBoardDebug", "lossCallout", 1, 3);
  expect(lines).toHaveLength(1);
  expect(lines![0]!.headline).toMatch(/went under Operation Zero Tolerance$/);
  expect(lines![0]!.detail).toBe("3 of 4: the players lose at 4 · One more and you lose!");
  expect(lines![0]!.near).toBe(true);
  const drawn = await waitFor(
    async () => (await findText(page, "One more and you lose!", "Board"))[0] ?? null,
    "the callout is drawn",
    10_000,
  );
  expect(drawn).not.toBeNull();

  const name = `loss-callout-${isPhonePage(page) ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });

  // A tap closes it.
  await clickText(page, "One more and you lose!", { sceneKey: "Board" });
  await waitFor(
    async () => ((await findText(page, "One more and you lose!", "Board")).length === 0 ? true : null),
    "the callout closes on a tap",
    10_000,
  );
  expect(errors).toEqual([]);
});
