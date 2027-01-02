import { expect, test, type Page } from "@playwright/test";
import {
  activeScenes,
  findText,
  hasText,
  pressEndTurn,
  pressKey,
  settle,
  trackPageErrors,
  waitFor,
} from "../../helpers.js";
import { answerChoiceSheet } from "../../wave6-helpers-a.js";
import { gameFacts } from "../../wave6-helpers-b.js";
import { picked, press, ready, stop } from "../held-pick.js";
import { centre } from "../shared.js";
import { cast, laidOut, lifted, openGame } from "./helpers.js";
import {
  SCENE,
  click,
  clickCard,
  clickStop,
  defenderAsked,
  drawnHp,
  drawnThreat,
  facts,
  focusStop,
  gone,
  inspecting,
  interruptOpen,
  manualPhase,
  phaseFocus,
  rect,
  shown,
  stops,
  tableZones,
  toStart,
} from "./villain-helpers.js";

/**
 * A whole villain phase beside the two mats (#659), from START to the recap, in a real solo Rhino game: Spider-Sense to
 * answer, a defender to declare, and nothing moving before the player presses.
 */

/** Waits a while and requires that the game did not move. */
async function still(page: Page, what: string): Promise<void> {
  const before = await facts(page);
  await page.waitForTimeout(2000);
  expect(await facts(page), `nothing moves while ${what}`).toEqual(before);
}

const sheetShown = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const game = (
      window as unknown as {
        __mcGame: { scene: { getScene(k: string): { sys: { isActive(): boolean; settings: { visible: boolean } } } } };
      }
    ).__mcGame;
    const sheet = game.scene.getScene("ChoiceOverlay");
    return sheet.sys.isActive() && sheet.sys.settings.visible;
  });

/** Presses on through what is left of the phase to the recap, then starts the player phase. */
async function finish(page: Page, press: (name: string) => Promise<void>): Promise<void> {
  await waitFor(async () => {
    if (await rect(page, "continueRect")) return true;
    for (const name of ["startRect", "answerRect", "nextRect", "flipRect", "resolveRect"])
      if (await rect(page, name)) {
        await press(name);
        return null;
      }
    return null;
  }, "the recap");
  await still(page, "the recap is up");
  await press("continueRect");
  await waitFor(async () => ((await activeScenes(page)).includes(SCENE) ? null : true), "the phase is closed");
  expect(await facts(page)).toMatchObject({ round: 2, phase: "player", asks: null });
  // With the mouse off the hand, the new turn's first card is outlined where it lies, as in round 1.
  await page.mouse.move(5, 5);
  await settle(page);
  expect(await lifted(page)).toEqual([]);
}

for (const size of [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
]) {
  test.describe(`${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test("a villain phase by mouse waits for each press and is answered on the table", async ({ page }) => {
      test.setTimeout(180_000);
      const errors = trackPageErrors(page);
      await manualPhase(page);
      await openGame(page);
      const { hero } = await cast(page);
      await toStart(page);
      const zones = await tableZones(page);
      const sameTable = async (when: string) => {
        // Upright, the dock may grow to hold an answer; on the wide screen the table keeps one size.
        if (size.width === 1440) expect(await tableZones(page), `the table's size ${when}`).toEqual(zones);
      };

      // The game has already placed the villain phase's threat; the table has not said so yet.
      const placed = (await facts(page)).threat;
      expect(placed).toBeGreaterThan(0);
      expect(await drawnThreat(page), "no threat shown before START").toBe(0);
      expect(await sheetShown(page), "no sheet over the cards").toBe(false);
      await still(page, "START waits");
      await click(page, "startRect");
      await waitFor(async () => ((await drawnThreat(page)) === placed ? true : null), "the threat once its step shows");

      await interruptOpen(page);
      await still(page, "the interrupt waits");
      await sameTable("at the interrupt");

      // One interrupt, on the card: the first press only arms it.
      const before = await facts(page);
      await clickCard(page, hero);
      await waitFor(
        async () => ((await findText(page, "Tap again", "Board")).length ? true : null),
        "the card is armed",
      );
      await page.waitForTimeout(800);
      expect(await facts(page), "one press spends nothing").toEqual(before);
      expect(await inspecting(page)).toBe(false);
      await clickCard(page, hero);
      await waitFor(async () => ((await facts(page)).asks === "declareDefender" ? true : null), "Spider-Sense used");
      expect((await facts(page)).hand, "it drew a card").toBe(before.hand + 1);

      await defenderAsked(page);
      expect(await rect(page, "answerRect"), "asked at once").toBeNull();
      await still(page, "the question waits");
      await sameTable("at the defender");
      expect(await rect(page, "confirmRect"), "nothing to confirm before a pick").toBeNull();
      const asked = await facts(page);
      await clickCard(page, hero);
      await shown(page, "confirmRect");
      expect(await facts(page), "a pick on the table answers nothing yet").toEqual(asked);
      expect(await sheetShown(page)).toBe(false);
      await click(page, "confirmRect");
      await waitFor(async () => ((await facts(page)).asks !== "declareDefender" ? true : null), "defender declared");
      await shown(page, "useRect").catch(() => {});
      await sameTable("after the defender");

      await finish(page, (name) => click(page, name));
      expect(errors).toEqual([]);
    });

    test("a villain phase by keyboard alone", async ({ page }) => {
      test.setTimeout(180_000);
      const errors = trackPageErrors(page);
      await manualPhase(page);
      await openGame(page);
      await toStart(page);
      const arrows = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" } as const;
      const walk = (key: string) => focusStop(page, key, (way) => pressKey(page, arrows[way]));
      await still(page, "START waits");
      await pressKey(page, "Enter");
      await interruptOpen(page);
      const before = await facts(page);
      // "Let it resolve" has its own key.
      await pressKey(page, "g");
      await waitFor(async () => ((await facts(page)).asks === "declareDefender" ? true : null), "let it resolve");
      expect((await facts(page)).hand, "nothing was drawn").toBe(before.hand);

      await defenderAsked(page);
      const asked = await facts(page);
      expect(await phaseFocus(page), "the ring is on the question").toBe("option:decline");
      await walk(`option:${await gameFacts<string>(page, "(s) => s.game.players[0].identity.instanceId")}`);
      expect(await facts(page), "moving the ring picks nothing").toEqual(asked);
      await page.keyboard.press("Space");
      await shown(page, "confirmRect");
      expect((await facts(page)).asks).toBe("declareDefender");
      await walk("confirm");
      await page.keyboard.press("Space");
      await waitFor(async () => ((await facts(page)).asks !== "declareDefender" ? true : null), "defender declared");
      expect(await inspecting(page)).toBe(false);

      await finish(page, async () => {
        await settle(page);
        await pressKey(page, "Enter");
        await settle(page);
      });
      expect(errors).toEqual([]);
    });
  });
}

test("Hide and Show, the log and Skip leave the game where it was", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await manualPhase(page);
  await openGame(page);
  await toStart(page);
  await click(page, "startRect");
  await shown(page, "useRect");
  const before = await facts(page);

  await click(page, "hideRect");
  await gone(page, "useRect");
  await still(page, "the panel is hidden");
  await click(page, "showRect");
  await shown(page, "useRect");
  expect(await facts(page)).toEqual(before);

  await clickStop(page, "log");
  await waitFor(async () => ((await rect(page, "useRect")) ? null : true), "the log in the panel");
  expect(await facts(page)).toEqual(before);
  await pressKey(page, "Escape");
  await shown(page, "useRect");
  expect(await facts(page)).toEqual(before);

  await clickStop(page, "skip");
  await waitFor(async () => ((await activeScenes(page)).includes(SCENE) ? null : true), "the phase is skipped");
  // Skip closes the telling of it, not the decision: the question is still open, and the table is up to date.
  expect(await facts(page)).toEqual(before);
  expect(await drawnThreat(page)).toBe(before.threat);
  expect(errors).toEqual([]);
});

test("a reload in the middle of the phase comes back to it", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await manualPhase(page);
  await openGame(page);
  const { hero } = await cast(page);
  await toStart(page);
  await click(page, "startRect");
  await shown(page, "useRect");
  const before = await facts(page);
  await waitFor(async () => ((await page.evaluate(() => location.search)).includes("game=") ? true : null), "?game=");

  await page.reload();
  await waitFor(async () => (((await rect(page, "startRect")) ?? (await rect(page, "useRect"))) ? true : null), "back");
  await laidOut(page);
  if (await rect(page, "startRect")) await click(page, "startRect");
  await shown(page, "useRect");
  expect(await facts(page)).toMatchObject({ round: 1, phase: "villain", asks: before.asks, hand: before.hand });
  await clickCard(page, hero);
  await clickCard(page, hero);
  await waitFor(async () => ((await facts(page)).asks === "declareDefender" ? true : null), "answered on the table");
  expect((await facts(page)).hand).toBe(before.hand + 1);
  expect(errors).toEqual([]);
});

test.describe("with motion", () => {
  // With reduced motion the phase never closes on a timer, whatever Auto says.
  test.use({ reducedMotion: "no-preference" });

  test("with Auto on the phase still stops at each decision, then closes by itself", async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await manualPhase(page);
    await openGame(page);
    const { hero } = await cast(page);
    await toStart(page);
    await clickStop(page, "toggle");
    await click(page, "startRect").catch(() => {});
    await interruptOpen(page);
    await still(page, "Auto waits on the interrupt");
    await click(page, "resolveRect");
    await defenderAsked(page);
    await still(page, "Auto waits on the defender");
    await clickCard(page, hero);
    await click(page, "confirmRect");
    // Enhanced Spider-Sense may answer the revealed card: that is a decision too.
    await waitFor(async () => ((await facts(page)).asks !== "declareDefender" ? true : null), "defender declared");
    if ((await facts(page)).asks !== null) {
      await interruptOpen(page);
      await still(page, "Auto waits on the second interrupt");
      await click(page, "resolveRect");
    }
    await waitFor(
      async () => ((await activeScenes(page)).includes(SCENE) ? null : true),
      "the phase closes with no further press",
      30_000,
    );
    expect(await facts(page)).toMatchObject({ round: 2, phase: "player" });
    expect(errors).toEqual([]);
  });

  test("hit points on the hero's card change only when the hit is shown", async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await manualPhase(page);
    await openGame(page);
    const { hero } = await cast(page);
    await toStart(page);
    await click(page, "startRect");
    await interruptOpen(page);
    await click(page, "resolveRect");
    await defenderAsked(page);
    expect(await drawnHp(page, hero)).toBe(10);
    // Nobody defends, so the hit lands on the hero.
    const decline = await waitFor(
      async () => (await stops(page)).find((each) => each.key === "option:decline") ?? null,
      "No one",
    );
    await page.mouse.click(decline.rect.x + decline.rect.width / 2, decline.rect.y + decline.rect.height / 2);
    await click(page, "confirmRect").catch(() => {});

    // What the card read each time it was looked at, against what the game already held.
    const seen: { hp: number; damage: number }[] = [];
    await waitFor(async () => {
      const { damage } = await facts(page);
      const hp = await drawnHp(page, hero);
      seen.push({ hp, damage });
      return damage > 0 && hp === 10 - damage ? true : null;
    }, "the hit on the card");
    expect(
      seen.some((each) => each.damage > 0 && each.hp === 10),
      `the card held the old hit points while the game was ahead: ${JSON.stringify(seen.slice(0, 6))}`,
    ).toBe(true);
    expect(errors).toEqual([]);
  });
});

/** Two minions engaged with the hero's player before the turn ends: a real game with those two cards moved by hand. */
async function twoMinions(page: Page): Promise<readonly string[]> {
  const ids = await page.evaluate(async () => {
    const session = (await import("/src/session.ts")) as any;
    const { DevStateHost } = (await import("/src/engine/dev-state-host.ts")) as any;
    const { POOL_DEPS } = (await import("/src/content/pool.ts")) as any;
    const { store } = session.appSession();
    const config = store.state.config;
    const game = store.state.game;
    const seat = game.players[0];
    const [deckKey, pile] = Object.entries(game.encounterDecks)[0] as [string, any];
    const minions: string[] = pile.deck
      .filter((id: string) => game.cardPool[game.instances[id].cardId].type === "minion")
      .slice(0, 2);
    const staged = {
      ...game,
      players: game.players.map((player: any) => ({ ...player, playArea: [...player.playArea, ...minions] })),
      encounterDecks: {
        ...game.encounterDecks,
        [deckKey]: { ...pile, deck: pile.deck.filter((id: string) => !minions.includes(id)) },
      },
      instances: {
        ...game.instances,
        ...Object.fromEntries(
          minions.map((id) => [id, { ...game.instances[id], faceup: true, engagedWith: seat.playerId }]),
        ),
      },
    };
    session.useDevHost(new DevStateHost(staged, POOL_DEPS));
    const next = session.appSession().store;
    await next.start(config);
    const scenes = (window as any).__mcGame.scene;
    for (const each of scenes.getScenes(true)) scenes.stop(each.sys.settings.key);
    scenes.start("Board");
    return minions;
  });
  await laidOut(page);
  await settle(page);
  return ids;
}

test("the minion that goes first is picked from the minions out over the table, then confirmed", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await manualPhase(page);
  await openGame(page);
  const minions = await twoMinions(page);
  // In alter-ego form the villain and each minion scheme, with nobody to declare a defender first.
  await pressEndTurn(page);
  await waitFor(async () => {
    if (await rect(page, "startRect")) return true;
    if ((await activeScenes(page)).includes("ChoiceOverlay")) await answerChoiceSheet(page);
    return null;
  }, "START VILLAIN PHASE");
  await click(page, "startRect");
  await click(page, "answerRect");
  // They come out of their places to be picked from (#1829).
  await waitFor(async () => (await hasText(page, "1 more to pick")) || null, "the minions out over the table");
  await ready(page);
  const asked = await facts(page);
  expect(asked.asks).toBe("chooseMinionToActivate");
  await still(page, "the order is asked");

  expect(await stop(page, "confirm"), "the button waits for a pick").toBeNull();
  await press(page, minions[1]!);
  expect(await picked(page)).toEqual([minions[1]]);
  const confirm = centre((await stop(page, "confirm"))!);
  expect(await facts(page), "a tap on a minion orders nothing yet").toEqual(asked);
  // Who activates from here on, in order.
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: { subscribe: (f: (s: { lastEvents: { type: string; enemyInstanceId?: string }[] }) => void) => void };
      };
    };
    const order: string[] = [];
    (window as unknown as { __activated: string[] }).__activated = order;
    appSession().store.subscribe((state) => {
      for (const event of state.lastEvents)
        if (event.type === "enemyActivated" && event.enemyInstanceId) order.push(event.enemyInstanceId);
    });
  });
  await page.mouse.click(confirm.x, confirm.y);
  await waitFor(async () => ((await facts(page)).version > asked.version ? true : null), "the minion goes");
  const order = await page.evaluate(() => (window as unknown as { __activated: string[] }).__activated);
  expect(order.filter((id) => minions.includes(id))[0], "the one tapped goes first").toBe(minions[1]);
  expect(errors).toEqual([]);
});
