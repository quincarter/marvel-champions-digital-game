import { expect, type Page } from "@playwright/test";
import { activeScenes, focusRect, handInstanceFor, pressKey, settle, trackPageErrors, waitFor } from "../helpers.js";
import { installWave6Helpers } from "../wave6-helpers-a.js";
import { declineMulligans, gameFacts, openApp, startGame, type Rect } from "../wave6-helpers-b.js";
import { playFromHand, press } from "../x-men-helpers.js";
import { focusedKey } from "./layout-helpers.js";
import { pointer } from "./scroll-press.js";

const WEB_SHOOTER = "01008";

const apart = (a: Rect, b: Rect) =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

const hoverRect = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { hoverRect(): Rect | null } }).__mcBoardDebug.hoverRect(),
  );

const spentSources = (page: Page) =>
  page.evaluate(() =>
    (
      window as unknown as { __mcBoardDebug: { paymentView(): { sources: { spent: boolean; optionId: string }[] } } }
    ).__mcBoardDebug
      .paymentView()
      .sources.filter((source) => source.spent)
      .map((source) => source.optionId),
  );

/** Opens the payment of Web-Shooter (1) and finds Peter Parker in the row of what can pay. */
async function payForWebShooter(page: Page, keepLayout: (page: Page) => Promise<unknown>, phone: boolean) {
  await installWave6Helpers(page);
  await keepLayout(page);
  await openApp(page, "unlock=all");
  // This seed's opening hand holds Web-Shooter.
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 1 });
  await declineMulligans(page);
  await settle(page);
  const card = (await handInstanceFor(page, WEB_SHOOTER))!;
  await playFromHand(page, phone, card, async () => (await focusRect(page, "payment:cancel")) !== null);
  await settle(page);

  const identity = await page.evaluate(() => {
    const { __mcBoardDebug } = window as unknown as {
      __mcBoardDebug: { paymentView(): { sources: { kind: string; optionId: string }[] } };
    };
    return __mcBoardDebug.paymentView().sources.find((source) => source.kind === "resourceAbility")!.optionId;
  });
  const payer = await waitFor(() => focusRect(page, `payer:${identity}`), "Peter Parker in the row of what can pay");
  return { card, identity, payer };
}

/** Web-Shooter is paid for with Peter Parker's own resource, picked from the row of cards that can pay. */
export async function payWithIdentity(page: Page, keepLayout: (page: Page) => Promise<unknown>, phone: boolean) {
  const errors = trackPageErrors(page);
  const { card, payer } = await payForWebShooter(page, keepLayout, phone);
  await press(page, phone, payer.x + payer.width / 2, payer.y + payer.height / 2);
  await settle(page);

  if (!phone) {
    await page.mouse.move(3, 300);
    await page.mouse.move(payer.x + payer.width / 2, payer.y + payer.height / 2, { steps: 4 });
    const popover = await waitFor(() => hoverRect(page), "the card at the mouse");
    for (const button of ["payment:pay", "payment:cancel"])
      expect(apart(popover, (await focusRect(page, button))!), `the card is clear of ${button}`).toBe(true);
  }

  const pay = (await focusRect(page, "payment:pay"))!;
  await press(page, phone, pay.x + pay.width / 2, pay.y + pay.height / 2);
  await waitFor(
    async () =>
      (await gameFacts<boolean>(
        page,
        `(s) => !s.game.players[0].hand.includes("${card}") && !s.game.players[0].discard.includes("${card}")`,
      )) || null,
    "Web-Shooter in play",
  );
  expect(await gameFacts<number>(page, "(s) => s.game.players[0].hand.length"), "no card was spent").toBe(5);
  expect(errors).toEqual([]);
}

/** A swipe of a phone's hand that lifts over the row picks nothing, however it comes to it. */
export async function swipeOntoTheRow(page: Page, keepLayout: (page: Page) => Promise<unknown>) {
  const errors = trackPageErrors(page);
  const { card, identity, payer } = await payForWebShooter(page, keepLayout, true);
  const [spare] = (await gameFacts<string[]>(page, "(s) => s.game.players[0].hand")).filter((id) => id !== card);
  const lies = (await focusRect(page, `card:${spare}`))!;
  const from = { x: lies.x + 12, y: lies.y + lies.height / 2 };
  const to = { x: payer.x + payer.width / 2, y: payer.y + payer.height / 2 };
  const finger = await pointer(page, true);
  for (const first of [
    { x: from.x + 60, y: from.y },
    { x: from.x, y: from.y + 20 },
  ]) {
    await finger.down(from);
    await finger.move(first);
    for (let step = 1; step <= 8; step++)
      await finger.move({ x: first.x + ((to.x - first.x) * step) / 8, y: first.y + ((to.y - first.y) * step) / 8 });
    await finger.up();
    await settle(page);
    expect(await spentSources(page), "nothing picked by a swipe").toEqual([]);
  }
  const still = (await focusRect(page, `payer:${identity}`))!;
  await press(page, true, still.x + still.width / 2, still.y + still.height / 2);
  await settle(page);
  expect(await spentSources(page), "a press still picks it").toEqual([identity]);
  expect(errors).toEqual([]);
}

/** Pay comes into a phone's box once the cost is covered: the ring stays on the card it was on, and presses that. */
export async function ringStaysOnThePayer(page: Page, keepLayout: (page: Page) => Promise<unknown>) {
  const errors = trackPageErrors(page);
  const { identity } = await payForWebShooter(page, keepLayout, true);
  const ringed = async () => {
    const [at, payer] = [await focusRect(page, await focusedKey(page)), await focusRect(page, `payer:${identity}`)];
    return at !== null && payer !== null && at.x === payer.x && at.y === payer.y;
  };
  for (let step = 0; step < 20 && !(await ringed()); step++) await pressKey(page, "Tab");
  expect(await ringed(), "the ring on Peter Parker").toBe(true);
  for (const spent of [[identity], [], [identity]]) {
    await pressKey(page, "Enter");
    await settle(page);
    expect(await spentSources(page)).toEqual(spent);
    expect((await focusRect(page, "payment:pay")) !== null, "Pay is there once the cost is covered").toBe(
      spent.length > 0,
    );
    expect(await ringed(), "the ring has not moved").toBe(true);
  }
  expect(errors).toEqual([]);
}

/** Speed Cyclone, "Stun X Enemies": a card printed with an X cost, beside cards to pay for it with. */
const SPEED_CYCLONE = "14006";
/** Jubilee pays with her own [wild] in hero form ("Like, totally!"). Resources make up the rest of the deck. */
const JUBILEE = {
  identityCardId: "47001a",
  deck: [SPEED_CYCLONE, ...["01088", "01089", "01090"].flatMap((code) => Array<string>(13).fill(code))],
  aspects: [],
};

const payerStops = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { allFocusRects(): [string, Rect][] } }).__mcBoardDebug
      .allFocusRects()
      .map(([key]) => key)
      .filter((key) => key.startsWith("payer:")),
  );

/** Opens the payment of an X cost as Jubilee and finds her in what can pay. */
async function payForSpeedCyclone(page: Page, keepLayout: (page: Page) => Promise<unknown>, phone: boolean) {
  await installWave6Helpers(page);
  await keepLayout(page);
  await openApp(page, "unlock=all");
  await page.evaluate(
    async ([player, first]) => {
      const { appSession } = (await import("/src/session.ts" as string)) as {
        appSession: () => { store: { start: (config: unknown) => Promise<void> } };
      };
      await appSession().store.start({
        scenarioId: "rhino",
        difficulty: "standard",
        players: [player],
        seed: 3,
        stack: { players: { 0: [first] } },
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
    [JUBILEE, SPEED_CYCLONE] as const,
  );
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 20_000);
  await declineMulligans(page);
  await settle(page);
  const flip = await waitFor(() => focusRect(page, "basic:changeForm"), "the form button");
  await press(page, phone, flip.x + flip.width / 2, flip.y + flip.height / 2);
  await settle(page);
  const card = (await handInstanceFor(page, SPEED_CYCLONE))!;
  await playFromHand(page, phone, card, async () => (await focusRect(page, "payment:cancel")) !== null);
  await settle(page);
  expect(
    await gameFacts<boolean>(page, "() => window.__mcBoardDebug.paymentView().xPicker !== null"),
    "an X to choose",
  ).toBe(true);
  const identity = await page.evaluate(() => {
    const { __mcBoardDebug } = window as unknown as {
      __mcBoardDebug: { paymentView(): { sources: { kind: string; optionId: string }[] } };
    };
    return __mcBoardDebug.paymentView().sources.find((source) => source.kind === "resourceAbility")!.optionId;
  });
  await waitFor(() => focusRect(page, `payer:${identity}`), "Jubilee in the box of what can pay");
  return { identity };
}

const centreOf = (rect: Rect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });

/**
 * An X cost's box has the hero in it, and a row too short for every payer ends in a tile that brings the others, by
 * finger or mouse, and by the keyboard with the ring staying on it.
 */
export async function xCostKeepsTheHero(page: Page, keepLayout: (page: Page) => Promise<unknown>, phone: boolean) {
  const errors = trackPageErrors(page);
  const { identity } = await payForSpeedCyclone(page, keepLayout, phone);
  const hero = `payer:${identity}`;
  const screen = page.viewportSize()!;
  const at = async (key: string): Promise<Rect> => {
    const rect = await waitFor(() => focusRect(page, key), key);
    expect(rect.x, `${key} on screen`).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width, `${key} on screen`).toBeLessThanOrEqual(screen.width);
    expect(rect.y + rect.height, `${key} on screen`).toBeLessThanOrEqual(screen.height);
    for (const button of ["payment:pay", "payment:cancel", "bar:0", "xMore"]) {
      const other = await focusRect(page, button);
      // Pay is not drawn on a phone until the cost is met, and a payer may itself be the box's first bar stop.
      if (other && !(other.x === rect.x && other.y === rect.y))
        expect(apart(rect, other), `${key} clear of ${button}`).toBe(true);
    }
    return rect;
  };
  const tap = async (key: string) => {
    const { x, y } = centreOf(await at(key));
    await press(page, phone, x, y);
    await settle(page);
  };
  await tap(hero);
  expect(await spentSources(page), "the hero's own resource is picked").toEqual([identity]);

  const first = await payerStops(page);
  if (first.includes("payer:more")) {
    // Every card is a page or more away, and the hero is on each.
    const seen = new Set(first);
    for (let turn = 0; turn < 8; turn += 1) {
      await tap("payer:more");
      const shown = await payerStops(page);
      expect(shown, "the hero stays").toContain(hero);
      for (const key of shown) seen.add(key);
    }
    const sources = await page.evaluate(() =>
      (window as unknown as { __mcBoardDebug: { paymentView(): { sources: { optionId: string }[] } } }).__mcBoardDebug
        .paymentView()
        .sources.map((source) => `payer:${source.optionId}`),
    );
    for (const key of sources) expect([...seen], "every payer is reached").toContain(key);

    const before = await payerStops(page);
    const more = centreOf(await at("payer:more"));
    if (phone) {
      // A swipe that comes from the hand and lifts over the tile turns nothing.
      const finger = await pointer(page, true);
      await finger.down({ x: more.x, y: screen.height - 40 });
      for (let step = 1; step <= 8; step++)
        await finger.move({ x: more.x, y: screen.height - 40 + ((more.y - screen.height + 40) * step) / 8 });
      await finger.up();
      await settle(page);
      expect(await payerStops(page), "nothing turned by a swipe").toEqual(before);
    }
    for (let step = 0; step < 30 && (await focusedKey(page)) !== "payer:more"; step++) {
      const rect = await focusRect(page, await focusedKey(page));
      if (rect && Math.abs(rect.x - (await at("payer:more")).x) < 1 && Math.abs(rect.y + rect.height / 2 - more.y) < 1)
        break;
      await pressKey(page, "Tab");
    }
    await pressKey(page, "Enter");
    await settle(page);
    expect(await payerStops(page), "Enter turns the row too").not.toEqual(before);
  }
  expect(errors).toEqual([]);
  return { paged: first.includes("payer:more") };
}
