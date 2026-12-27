import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { PAD, installPad, padTap, padWake } from "../../pad-e2e-helpers.js";
import { gameFacts } from "../../wave6-helpers-b.js";
import { closeTableView, openPicked } from "./helpers.js";

/** Face-off (#659) played with a pad alone: its two sides are the biggest stops on the table, and the hand lies in a fan. */

const focusedKey = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __mcBoardDebug: { focusedKey(): string | null } }).__mcBoardDebug.focusedKey() ?? "",
  );

/** Presses `button` until the ring is on `key`, at most \`most\` times. */
async function go(page: Page, button: number, key: string, most = 1): Promise<void> {
  const from = await focusedKey(page);
  for (let i = 0; i < most && (await focusedKey(page)) !== key; i++) await padTap(page, button);
  expect(await focusedKey(page), `from ${from}`).toBe(key);
}

/** The stops no run of D-pad presses reaches from the first card in hand. */
const unreached = (page: Page) =>
  page.evaluate(async () => {
    const { spatialStep } = (await import("/src/view/spatial-nav.ts" as string)) as {
      spatialStep: (keys: string[], rectOf: (key: string) => unknown, from: string, direction: string) => string | null;
    };
    const debug = (
      window as unknown as { __mcBoardDebug: { allFocusRects(): [string, unknown][]; focusedKey(): string } }
    ).__mcBoardDebug;
    const rects = new Map(debug.allFocusRects());
    const reached = new Set([debug.focusedKey()]);
    for (const key of reached)
      for (const direction of ["left", "right", "up", "down"]) {
        const next = spatialStep([...rects.keys()], (stop) => rects.get(stop), key, direction);
        if (next) reached.add(next);
      }
    return [...rects.keys()].filter((key) => !reached.has(key));
  });

test("a pad plays a turn: across both sides, a change of form, an attack, and a card paid for in the prompt box", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await installPad(page);
  await openPicked(page);
  await closeTableView(page);
  const [hero, villain, scheme, card] = (
    await gameFacts<string[]>(
      page,
      "({ game: { players: [me], villains, mainScheme } }) => [me.identity.instanceId, villains[0].instanceId, mainScheme.instanceId, me.hand[0]]",
    )
  ).map((id) => `card:${id}`) as [string, string, string, string];
  await padWake(page);

  await go(page, PAD.up, scheme);
  await go(page, PAD.right, villain);
  // Left of him is the field, whose nearest card is the last of the hand; up from there is the scheme again.
  await padTap(page, PAD.left);
  await go(page, PAD.up, scheme);
  await go(page, PAD.left, hero);
  await go(page, PAD.down, "basic:changeForm", 3);
  await padTap(page, PAD.a);
  await settle(page);

  await go(page, PAD.up, "basic:attack", 3);
  const damage = () => gameFacts<number>(page, "(s) => s.game.instances[s.game.villains[0].instanceId].damage");
  await padTap(page, PAD.a);
  await waitFor(async () => ((await damage()) > 0 ? true : null), "the attack on the villain");
  await settle(page);

  // Interrogation Room costs 1: the D-pad goes to the first card that can pay, and Start presses Pay.
  const inPlay = () => gameFacts<number>(page, "(s) => s.game.players[0].playArea.length");
  await go(page, PAD.right, card, 4);
  await padTap(page, PAD.a);
  await waitFor(() => focusRect(page, "cancel"), "the prompt box");
  await padTap(page, PAD.right);
  await padTap(page, PAD.a);
  await padTap(page, PAD.start);
  await waitFor(async () => ((await inPlay()) === 1 ? true : null), "the card in play");
  expect(errors).toEqual([]);
});

for (const size of [
  { width: 1440, height: 900 },
  { width: 1180, height: 820 },
  { width: 820, height: 1180 },
])
  test(`every stop is a run of D-pad presses away at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize(size);
    await installPad(page);
    await openPicked(page);
    await closeTableView(page);
    await padWake(page);
    await waitFor(() => focusRect(page, "basic:endTurn"), "the turn's own controls");
    expect(await unreached(page)).toEqual([]);
  });
