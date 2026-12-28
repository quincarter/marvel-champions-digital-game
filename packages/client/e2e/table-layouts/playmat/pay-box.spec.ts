import { expect, test, type Page } from "@playwright/test";
import {
  activeScenes,
  clickText,
  focusRect,
  handInstanceFor,
  pressAt,
  pressKey,
  settle,
  trackPageErrors,
  waitFor,
} from "../../helpers.js";
import { declineMulligans, gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { HERO_DECK, keepLayout, laidOut, rectOf, walkTo } from "./helpers.js";

/** Paying on the two mats (#659): the question stands in a box of its own, and the hand under it stays as it was. */

const BLACK_CAT = "01002";
const PAYMENT = ["01003", "01004"];

async function start(page: Page): Promise<void> {
  await keepLayout(page);
  await openApp(page, "unlock=all");
  await page.evaluate(
    async ([deck, hand]) => {
      const { appSession } = (await import("/src/session.ts" as string)) as {
        appSession: () => { store: { start: (config: unknown) => Promise<void> } };
      };
      await appSession().store.start({
        scenarioId: "rhino",
        difficulty: "standard",
        players: [{ starterDeckId: deck }],
        seed: 7,
        stack: { players: { 0: hand } },
      });
      const { scene } = (
        window as unknown as {
          __mcGame: {
            scene: {
              getScenes: (active: boolean) => { sys: { settings: { key: string } } }[];
              stop: (key: string) => void;
              start: (key: string) => void;
            };
          };
        }
      ).__mcGame;
      for (const each of scene.getScenes(true)) scene.stop(each.sys.settings.key);
      scene.start("Board");
    },
    [HERO_DECK, [BLACK_CAT, ...PAYMENT]] as const,
  );
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 20_000);
  await declineMulligans(page);
  await laidOut(page);
  await settle(page);
}

const cardRect = (page: Page, id: string): Promise<Rect> =>
  waitFor(() => focusRect(page, `card:${id}`), `the card ${id}`);

const paid = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { __mcBoardDebug: { paymentView(): { paid: number } | null } }).__mcBoardDebug.paymentView()
        ?.paid ?? null,
  );

const paidToBe = (page: Page, count: number) =>
  waitFor(async () => ((await paid(page)) === count ? true : null), `${count} paid`);

/** The sizes of the hand cards nobody is about to press: a pressed card lies differently in the fan. */
const sizes = async (page: Page, ids: readonly string[]) =>
  Promise.all(
    ids.map(async (id) => {
      const { width, height } = await cardRect(page, id);
      return `${Math.round(width)}x${Math.round(height)}`;
    }),
  );

/** Pay and Cancel stand in the corner over Undo and End turn, or held upright in the row under the hand. */
async function expectInTheBox(page: Page): Promise<void> {
  const screen = page.viewportSize()!;
  const upright = screen.height > screen.width;
  const [hand, bar] = [await rectOf(page, "hand"), await rectOf(page, "actionBar")];
  for (const key of ["payment:pay", "payment:cancel"]) {
    const button = await waitFor(() => focusRect(page, key), key);
    if (upright) expect(button.y, `${key} under the hand`).toBeGreaterThanOrEqual(hand.y + hand.height - 1);
    else expect(button.x, `${key} over Undo and End turn`).toBeGreaterThanOrEqual(bar.x);
    expect(button.x + button.width).toBeLessThanOrEqual(screen.width);
    expect(button.y + button.height).toBeLessThanOrEqual(screen.height);
  }
  // The row the box took held the basic powers on an upright screen: no stop is left under it.
  if (upright) expect(await focusRect(page, "basic:changeForm")).toBeNull();
}

interface Ids {
  readonly cat: string;
  readonly spend: readonly string[];
  readonly rest: readonly string[];
}

async function ids(page: Page): Promise<Ids> {
  const cat = (await handInstanceFor(page, BLACK_CAT))!;
  const spend = await Promise.all(PAYMENT.map(async (code) => (await handInstanceFor(page, code))!));
  const hand = await gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
  return { cat, spend, rest: hand.filter((id) => id !== cat && !spend.includes(id)) };
}

const catInPlay = (page: Page, cat: string) =>
  waitFor(
    async () => ((await gameFacts<string[]>(page, "(s) => s.game.players[0].playArea")).includes(cat) ? true : null),
    "Black Cat in play",
  );

for (const size of [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
]) {
  test.describe(`at ${size.width} by ${size.height}`, () => {
    test.use({ viewport: size });

    test("pays in the box by pressing hand cards", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await start(page);
      const { cat, spend, rest } = await ids(page);
      const before = await sizes(page, rest);
      const press = async (id: string) => {
        const at = await cardRect(page, id);
        await pressAt(page, at.x + at.width / 2, at.y + at.height * 0.3);
      };

      await press(cat);
      // Held upright a press reads the card first.
      await settle(page);
      if ((await activeScenes(page)).includes("InspectOverlay"))
        await clickText(page, "Play it", { sceneKey: "InspectOverlay" });
      await paidToBe(page, 0);
      await settle(page);
      await expectInTheBox(page);
      expect(await sizes(page, rest)).toEqual(before);

      await press(spend[0]!);
      await paidToBe(page, 1);
      await settle(page);
      expect(await sizes(page, rest)).toEqual(before);
      await press(spend[1]!);
      await paidToBe(page, 2);
      await settle(page);
      const pay = (await focusRect(page, "payment:pay"))!;
      await pressAt(page, pay.x + pay.width / 2, pay.y + pay.height / 2);
      await catInPlay(page, cat);
      expect(errors).toEqual([]);
    });

    test("pays in the box with the keyboard", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await start(page);
      const { cat, spend, rest } = await ids(page);
      const before = await sizes(page, rest);
      const enterOn = async (key: string) => {
        await walkTo(page, key, (way) => pressKey(page, `Arrow${way[0]!.toUpperCase()}${way.slice(1)}`));
        await pressKey(page, "Enter");
        await settle(page);
      };

      await enterOn(`card:${cat}`);
      await paidToBe(page, 0);
      await expectInTheBox(page);
      expect(await sizes(page, rest)).toEqual(before);
      await enterOn(`card:${spend[0]!}`);
      await paidToBe(page, 1);
      await enterOn(`card:${spend[1]!}`);
      await paidToBe(page, 2);
      await enterOn("bar:0");
      await catInPlay(page, cat);
      expect(errors).toEqual([]);
    });
  });
}
