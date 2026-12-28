import { expect, test, type Page } from "@playwright/test";
import { focusRect, focusedKey, pressUntil, settle, waitFor } from "./helpers.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { SHOT, boardText, boardUp, bringIntoView, idsOf, payWith, playFromHand, press } from "./x-men-helpers.js";

/**
 * Two Organizational Supports (50014) in one payment: each exhausts up to 3 cards of its own, so once the first can
 * take no more, a tap on the next card spends the second copy for it. The pay bar used to lock every further card with
 * "exhausts up to 3 cards", and the second copy could only pay its own one resource.
 */

interface Tile {
  readonly optionId: string;
  readonly instanceId: string;
  readonly exhaustFor?: string;
  readonly spent: boolean;
}

const exhaustTiles = (page: Page): Promise<Tile[]> =>
  page.evaluate(() =>
    (
      (
        window as unknown as { __mcBoardDebug?: { paymentView(): { tableSources: Tile[] } | null } }
      ).__mcBoardDebug?.paymentView()?.tableSources ?? []
    ).filter((tile) => tile.exhaustFor),
  );

const CARDS = ["50022", "50016", "50008", "50018"];

/** Maria Hill's turn with two Organizational Supports in hand, paying for The Iliad (6). */
async function payForIliad(page: Page, phone: boolean): Promise<string[]> {
  await installWave6Helpers(page);
  await openApp(page);
  await page.evaluate(async (play) => {
    const { startMariaHillGame } = (await import(
      /* @vite-ignore */ "/src/store/dev-maria-hill-game.ts"
    )) as unknown as { startMariaHillGame: (table: unknown) => Promise<void> };
    await startMariaHillGame({ hand: ["50014", "50009", "50014"], play });
    const scenes = (
      window as unknown as {
        __mcGame: {
          scene: {
            getScenes: (a: boolean) => { sys: { settings: { key: string } } }[];
            stop: (k: string) => void;
            start: (k: string) => void;
          };
        };
      }
    ).__mcGame.scene;
    for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
    scenes.start("Board");
  }, CARDS);
  await boardUp(page);

  const orgs = await idsOf(page, "50014", "hand");
  const [iliad] = await idsOf(page, "50009", "hand");
  expect(orgs).toHaveLength(2);
  await playFromHand(page, phone, iliad!, async () => (await boardText(page, /^PAYING/i)) !== undefined);
  await settle(page, { quietMs: 400, maxMs: 3000 });
  return orgs;
}

test("two Organizational Supports exhaust four cards between them to play The Iliad", async ({ page }, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const orgs = await payForIliad(page, phone);

  const cards = (await exhaustTiles(page)).map((tile) => tile.instanceId);
  expect(cards).toHaveLength(CARDS.length);
  for (const card of cards) {
    // Looked up afresh: past three cards, the next tile belongs to the second copy.
    const { optionId } = (await exhaustTiles(page)).find((tile) => tile.instanceId === card)!;
    await bringIntoView(page, `payment:${optionId}`);
    const rect = await waitFor(() => focusRect(page, `payment:${optionId}`), "an exhaust tile");
    await pressUntil(
      page,
      () => press(page, phone, rect.x + rect.width / 2, rect.y + rect.height / 2),
      async () => (await exhaustTiles(page)).some((tile) => tile.instanceId === card && tile.spent),
      "the card is picked to exhaust",
      { minWaitMs: 2000 },
    );
  }
  expect(new Set((await exhaustTiles(page)).map((tile) => tile.exhaustFor))).toEqual(new Set(orgs));
  await settle(page, { quietMs: 400, maxMs: 2000 });
  if (SHOT) await page.screenshot({ path: `${SHOT}/two-org-supports-${info.project.name}.png` });

  await payWith(page, phone, []);
  await waitFor(async () => ((await idsOf(page, "50009", "play")).length > 0 ? true : null), "The Iliad in play");
  expect(await idsOf(page, "50014", "hand")).toEqual([]);
});

test("the keyboard steps to a card Organizational Support can exhaust, and picks it", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "a phone has no Tab");
  test.setTimeout(240_000);
  await payForIliad(page, false);
  const tabUntil = async (there: (key: string | null) => Promise<boolean>, what: string): Promise<void> => {
    for (let step = 0; step < 30 && !(await there(await focusedKey(page))); step++) {
      const before = await focusedKey(page);
      await page.keyboard.press("Tab");
      await waitFor(async () => ((await focusedKey(page)) !== before ? true : null), "Tab moves the focus");
    }
    expect(await there(await focusedKey(page)), what).toBe(true);
  };
  // Command Team has no other way to pay, so only Organizational Support can bring the route to it.
  const [team] = await idsOf(page, "50016", "play");
  await tabUntil(async (key) => key === `card:${team}`, "Command Team is a stop");
  await page.keyboard.press("Enter");
  await waitFor(
    async () => ((await exhaustTiles(page)).some((tile) => tile.instanceId === team && tile.spent) ? true : null),
    "Command Team is picked to exhaust",
  );
  // Support Staff has a resource of its own as well: its two tiles are two stops, and this one exhausts it.
  const [staff] = await idsOf(page, "50008", "play");
  const { optionId } = (await exhaustTiles(page)).find((tile) => tile.instanceId === staff)!;
  const tile = (await focusRect(page, `payment:${optionId}`))!;
  await tabUntil(async (key) => {
    const rect = key?.startsWith("bar:") ? await focusRect(page, key) : null;
    return rect?.x === tile.x && rect.y === tile.y;
  }, "Support Staff's exhaust tile is a stop");
  await page.keyboard.press("Enter");
  await waitFor(
    async () => ((await exhaustTiles(page)).some((t) => t.instanceId === staff && t.spent) ? true : null),
    "Support Staff is picked to exhaust",
  );
  // Backing out takes the tiles away: the ring goes to Support Staff itself, not back to the start.
  await page.keyboard.press("Escape");
  await waitFor(
    async () => ((await focusedKey(page)) === `card:${staff}` ? true : null),
    "the ring is on Support Staff",
  );
});
