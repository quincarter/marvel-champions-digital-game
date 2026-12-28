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
  waitForText,
} from "../../helpers.js";
import { declineMulligans, gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { focusedKey, HERO_DECK, keepLayout, laidOut, rectOf } from "./helpers.js";

/** Paying on the two mats (#659): the question stands in a box of its own, and the hand under it stays as it was. */

const BLACK_CAT = "01002";
const PAYMENT = ["01003", "01004"];

async function start(
  page: Page,
  {
    player = { starterDeckId: HERO_DECK },
    hand = [BLACK_CAT, ...PAYMENT],
    seed = 7,
  }: { player?: Record<string, unknown>; hand?: string[]; seed?: number } = {},
): Promise<void> {
  await keepLayout(page);
  await openApp(page, "unlock=all");
  await page.evaluate(
    async ([player, hand, seed]) => {
      const { appSession } = (await import("/src/session.ts" as string)) as {
        appSession: () => { store: { start: (config: unknown) => Promise<void> } };
      };
      await appSession().store.start({
        scenarioId: "rhino",
        difficulty: "standard",
        players: [player],
        seed,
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
    [player, hand, seed] as const,
  );
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 20_000);
  await declineMulligans(page);
  await laidOut(page);
  await settle(page);
}

const cardRect = (page: Page, id: string): Promise<Rect> =>
  waitFor(() => focusRect(page, `card:${id}`), `the card ${id}`);

/** Star-Lord with Aggression cards: No Quarter (28013) costs 2 and needs a physical resource. */
const NO_QUARTER_DECK = (
  [
    ["17002", 1],
    ["17003", 3],
    ["17004", 2],
    ["17005", 3],
    ["17006", 1],
    ["17007", 2],
    ["17008", 1],
    ["17009", 1],
    ["17010", 1],
    ["28011", 2],
    ["28012", 3],
    ["28013", 3],
    ["28014", 3],
    ["28015", 2],
    ["28016", 3],
    ["28017", 3],
    ["28019", 3],
    ["01088", 1],
    ["01089", 1],
    ["01090", 1],
  ] as const
).flatMap(([code, count]) => Array<string>(count).fill(code));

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

/**
 * Right along the hand, and past its end into the box, or Left back, until the ring is on `key`; then Enter. Held
 * upright the box is under the hand, so Down goes to it.
 */
async function enterOn(page: Page, key: string): Promise<void> {
  const { width, height } = page.viewportSize()!;
  const intoBox = key.startsWith("bar:") && height > width ? ["ArrowDown"] : [];
  for (const arrow of [...intoBox, "ArrowRight", "ArrowLeft"]) {
    for (let step = 0; step < 12 && (await focusedKey(page)) !== key; step += 1) await pressKey(page, arrow);
  }
  expect(await focusedKey(page)).toBe(key);
  await pressKey(page, "Enter");
  await settle(page);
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
      // The mouse comes to each card from the table: a card it still rests on stands raised over its neighbor.
      const press = async (id: string) => {
        await page.mouse.move(size.width / 2, size.height / 3);
        await settle(page);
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
      await enterOn(page, `card:${cat}`);
      await paidToBe(page, 0);
      await expectInTheBox(page);
      expect(await sizes(page, rest)).toEqual(before);
      await enterOn(page, `card:${spend[0]!}`);
      await paidToBe(page, 1);
      await enterOn(page, `card:${spend[1]!}`);
      await paidToBe(page, 2);
      await enterOn(page, "bar:0");
      await catInPlay(page, cat);
      expect(errors).toEqual([]);
    });
  });
}

/** Every control of the box: its bar stops, the characters it offers and its Cancel. */
const boxStops = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { allFocusRects(): [string, Rect][] } }).__mcBoardDebug
      .allFocusRects()
      .filter(([key]) => key === "cancel" || key.startsWith("bar:") || key.startsWith("source:")),
  );

/** Every card on the table and in the hand. */
const cardStops = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { allFocusRects(): [string, Rect][] } }).__mcBoardDebug
      .allFocusRects()
      .filter(([key]) => key.startsWith("card:")),
  );

for (const size of [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
]) {
  test.describe(`with a cost reduction at ${size.width} by ${size.height}`, () => {
    test.use({ viewport: size });

    test("keeps the box off the hand and the cards in play", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      // Star-Lord offers "What could go wrong?" on every card played from hand, in hero form.
      await start(page, { player: { starterDeckId: "star-lord-leadership" }, hand: ["17007"], seed: 4 });
      const flip = (await waitFor(() => focusRect(page, "basic:changeForm"), "the form button"))!;
      await pressAt(page, flip.x + flip.width / 2, flip.y + flip.height / 2);
      await settle(page);
      const id = (await handInstanceFor(page, "17007"))!;
      await enterOn(page, `card:${id}`);
      await paidToBe(page, 0);
      await settle(page);
      const hand = await rectOf(page, "hand");
      const cards = await cardStops(page);
      expect(cards.length).toBeGreaterThan(2);
      const stops = await boxStops(page);
      // The reduction, Pay and Cancel: beside a reduction there is no height for the row of what can pay.
      expect(stops.length).toBe(3);
      for (const [key, rect] of stops) {
        expect(rect.x, `${key} beside the hand`).toBeGreaterThanOrEqual(hand.x + hand.width - 1);
        for (const [card, at] of cards)
          expect(
            rect.x + rect.width <= at.x || at.x + at.width <= rect.x || at.y + at.height <= rect.y,
            `${key} clear of ${card}`,
          ).toBe(true);
        expect(rect.height).toBeGreaterThanOrEqual(44);
      }
      expect(errors).toEqual([]);
    });
  });
}

test.describe("a closed-up box with the wrong resource picked", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("still says what is owed", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    const player = { identityCardId: "17001a", deck: NO_QUARTER_DECK, aspects: ["aggression"] };
    await start(page, { player, hand: ["28013", "01088", "01090"], seed: 4 });
    const flip = (await waitFor(() => focusRect(page, "basic:changeForm"), "the form button"))!;
    await pressAt(page, flip.x + flip.width / 2, flip.y + flip.height / 2);
    await settle(page);
    await enterOn(page, `card:${(await handInstanceFor(page, "28013"))!}`);
    await paidToBe(page, 0);
    // Energy fills the count of 2 without the physical resource.
    await enterOn(page, `card:${(await handInstanceFor(page, "01088"))!}`);
    await paidToBe(page, 2);
    await settle(page);
    await waitForText(page, "Still needs", { sceneKey: "Board" });
    expect(errors).toEqual([]);
  });
});

test.describe("a question the hand takes no part in", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("spreads over the hand, which then answers no press", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=attackers", { landing: "Board" });
    await laidOut(page);
    await settle(page);
    const held = await gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
    const cards = await Promise.all(held.map((id) => cardRect(page, id)));
    const attack = (await focusRect(page, "basic:attack"))!;
    await pressAt(page, attack.x + attack.width / 2, attack.y + attack.height * 0.3);
    await waitFor(() => focusRect(page, "cancel"), "the question");
    await settle(page);
    const stops = await boxStops(page);
    const hand = await rectOf(page, "hand");
    const top = Math.min(...stops.map(([, rect]) => rect.y));
    expect(Math.min(...stops.map(([, rect]) => rect.x)), "spread across the hand").toBeLessThan(hand.x + hand.width);
    // A card under the box, pressed on the box's ground between its buttons and its foot.
    const under = cards.find((card) => card.y + card.height > top && card.x + card.width / 2 > hand.x)!;
    await pressAt(page, under.x + under.width / 2, top - 6);
    await settle(page);
    expect(await activeScenes(page)).not.toContain("InspectOverlay");
    expect(await boxStops(page)).toEqual(stops);
    expect(errors).toEqual([]);
  });

  test("takes the ring from a card it covers", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=slingshot", { landing: "Board" });
    await laidOut(page);
    await settle(page);
    const id = (await handInstanceFor(page, "50013"))!;
    await enterOn(page, `card:${id}`);
    await waitFor(async () => ((await focusedKey(page)) === "bar:0" ? true : null), "the ring on the box");
    // The covered card is no stop: the buttons and Cancel go round.
    await pressKey(page, "ArrowLeft");
    expect(await focusedKey(page)).toBe("cancel");
    await pressKey(page, "Escape");
    await waitFor(async () => ((await focusedKey(page)) === `card:${id}` ? true : null), "the ring back on the card");
    expect(errors).toEqual([]);
  });
});

test.describe("a finger on the hand while paying", () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test("lifts over Pay and over Cancel and presses neither", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await start(page);
    const { cat, spend } = await ids(page);
    await enterOn(page, `card:${cat}`);
    await enterOn(page, `card:${spend[0]!}`);
    await enterOn(page, `card:${spend[1]!}`);
    await paidToBe(page, 2);
    const cdp = await page.context().newCDPSession(page);
    const from = await cardRect(page, spend[0]!);
    for (const key of ["payment:pay", "payment:cancel"]) {
      const to = (await focusRect(page, key))!;
      const start = { x: from.x + from.width / 2, y: to.y + to.height / 2 };
      const at = (step: number) => ({ x: start.x + ((to.x + to.width / 2 - start.x) * step) / 10, y: start.y, id: 1 });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(0)] });
      for (let step = 1; step <= 10; step += 1)
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(step)] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await settle(page);
      expect(await paid(page), `still paying after the swipe onto ${key}`).toBe(2);
    }
    await cdp.detach();
    expect(await gameFacts<string[]>(page, "(s) => s.game.players[0].playArea")).not.toContain(cat);
    expect(errors).toEqual([]);
  });
});
