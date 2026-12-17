import { expect, test, type Page } from "@playwright/test";
import { activeScenes, pressAt, pressKey, settle, waitFor } from "./helpers.js";
import { continueRect, villainDebugRect } from "./overlay-helpers.js";
import { PAD, installPad, padTap, padWake } from "./pad-e2e-helpers.js";
import { answerChoiceSheet, installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { declineMulligans, openApp, type Rect } from "./wave6-helpers-b.js";
import { swipeOver } from "./global-stats-helpers.js";
import {
  inspectClosed,
  inspectOpen,
  inspectShows,
  spotlightInspectRect,
  spotlightInspectShown,
} from "./spotlight-inspect-helpers.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1531: revealed encounter cards went by faster than a player could read them (a Discord report), most of all
 * where the villain phase never holds a card: the full-screen phase (a phone held sideways, "Show the table beside it"
 * off). With "Spotlight encounter cards" on (Click to continue, the default), each revealed card comes facedown out of
 * its pile on the table (from the bottom of the screen on a phone) under an "Encounter card" heading, turns over at a
 * press and goes at the next: a click, a real tap, Enter, or A on a pad. A Rhino game ended at once reveals three cards
 * in its first villain phase: "Shadow of the Past", Vulture and Highway Robbery (seed 11).
 */

// The suite runs with motion off; the spotlight is motion.
test.use({ reducedMotion: "no-preference" });

interface EncounterDebug {
  readonly key: string;
  readonly card: string;
  readonly name: string;
  readonly heading: string;
  readonly tag: string;
  readonly line: string;
  readonly faceUp: boolean;
  readonly from: "dealt" | "deck";
  readonly presentation: string;
  readonly pileRect: Rect | null;
  readonly cardRect: Rect;
}

/** Whether the spotlit card has turned over yet (null with none up). */
const turned = (page: Page): Promise<boolean | null> =>
  page.evaluate(
    () =>
      (
        window as unknown as { __mcEncounterSpotlightDebug?: { turned(): boolean | null } | null }
      ).__mcEncounterSpotlightDebug?.turned() ?? null,
  );

/** Waits until the spotlit card has turned over. */
const faceShown = (page: Page): Promise<true> =>
  waitFor(async () => ((await turned(page)) ? true : null), "the card turns over", 5000);

const spotlight = (page: Page): Promise<EncounterDebug | null> =>
  page.evaluate(
    () =>
      (window as unknown as { __mcEncounterSpotlightDebug?: EncounterDebug | null }).__mcEncounterSpotlightDebug ??
      null,
  );

async function startAndEndTurn(page: Page, settings: Record<string, unknown>, pad = false, end = true): Promise<void> {
  await page.addInitScript((extra) => {
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({
        version: 1,
        villainAutoAdvance: "off",
        boostSpotlight: "off",
        flipEncounterCards: false,
        encounterSpotlight: "click",
        ...extra,
      }),
    );
  }, settings);
  if (pad) await installPad(page);
  await installWave6Helpers(page);
  await openApp(page);
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { start: (cfg: unknown) => Promise<void> } };
    };
    await appSession().store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 11,
    });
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
  });
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 20000);
  await settle(page);
  await declineMulligans(page);
  await settle(page);
  if (!end) return;
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          dispatch: (c: unknown) => Promise<void>;
          state: { legal?: { actions: { legal?: { action: { kind: string }; example: unknown }[] } } };
        };
      };
    };
    const { store } = appSession();
    const end = store.state.legal?.actions.legal?.find((e) => e.action.kind === "endTurn");
    if (end) await store.dispatch(end.example);
  });
  await settle(page);
}

/** A press the way a player makes it: a real tap on a phone, a click elsewhere. */
async function press(page: Page, phone: boolean, rect: Rect): Promise<void> {
  await settle(page);
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  if (phone) await page.touchscreen.tap(x, y);
  else await pressAt(page, x, y);
}

/** The middle of the screen, where the spotlit card sits: a press there sends it on. */
const middle = async (page: Page): Promise<Rect> => {
  const size = page.viewportSize()!;
  return { x: size.width / 2 - 1, y: size.height / 2 - 1, width: 2, height: 2 };
};

/**
 * Moves the phase on (START, ANSWER, Next card, a choice sheet) until an encounter card is in the spotlight, the recap
 * is up, or the time runs out; returns the spotlight, or null at the recap.
 */
async function untilSpotlight(page: Page, phone: boolean, skip: ReadonlySet<string>): Promise<EncounterDebug | null> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const spot = await spotlight(page);
    if (spot && !skip.has(spot.key)) return spot;
    if (await continueRect(page)) return null;
    let pressed = false;
    for (const name of ["startRect", "answerRect", "nextRect"]) {
      const rect = await villainDebugRect(page, name);
      if (rect && !(await spotlight(page))) {
        await press(page, phone, rect);
        pressed = true;
        break;
      }
    }
    if (!pressed && !(await spotlight(page)) && (await activeScenes(page)).includes("ChoiceOverlay")) {
      await answerChoiceSheet(page);
    }
    await page.waitForTimeout(150);
  }
  throw new Error("no encounter card came into the spotlight");
}

/** Waits until the spotlight with `key` has gone. */
const gone = (page: Page, key: string): Promise<true> =>
  waitFor(async () => ((await spotlight(page))?.key === key ? null : true), "the spotlight goes", 5000);

test("each revealed encounter card waits in the spotlight for a press, by mouse or tap, Enter and the pad", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await startAndEndTurn(page, {}, true);

  const seen = new Set<string>();
  const first = (await untilSpotlight(page, phone, seen))!;
  expect(first, "the first revealed card comes up").not.toBeNull();
  expect(first.heading).toMatch(/^Encounter card/);
  // The heading names no type while the card is facedown; the tag, for once it has turned, may.
  expect(first.tag.startsWith(first.heading)).toBe(true);
  expect(first.line).toMatch(/revealed/);
  expect(first.faceUp).toBe(false);
  // Step 3 dealt it facedown to the hero: it comes out of the hero's pile on the table, or up from the bottom on a phone.
  expect(first.from).toBe("dealt");
  if (phone) expect(first.pileRect).toBeNull();
  else expect(first.pileRect).not.toBeNull();
  // Click to continue: it waits, facedown.
  await page.waitForTimeout(2500);
  expect((await spotlight(page))?.key, "still waiting on the press").toBe(first.key);
  expect(await turned(page)).toBe(false);
  if (SHOT) await page.screenshot({ path: `${SHOT}/encounter-spotlight-facedown-${info.project.name}.png` });

  // A click (a real tap on a phone) turns it over, and it waits again, face up.
  await press(page, phone, await middle(page));
  await faceShown(page);
  await page.waitForTimeout(1500);
  expect((await spotlight(page))?.key, "still waiting on the second press").toBe(first.key);
  if (SHOT) await page.screenshot({ path: `${SHOT}/encounter-spotlight-${info.project.name}.png` });
  // The next sends it on.
  await press(page, phone, await middle(page));
  await gone(page, first.key);
  seen.add(first.key);

  // "Shadow of the Past" does nothing more after its reveal: no Next card for it, the next card comes straight up.
  const second = (await untilSpotlight(page, phone, seen))!;
  expect(second.card).not.toBe(first.card);
  await settle(page);
  await pressKey(page, "Enter");
  await faceShown(page);
  await pressKey(page, "Enter");
  await gone(page, second.key);
  seen.add(second.key);

  const third = (await untilSpotlight(page, phone, seen))!;
  expect(third.card).not.toBe(second.card);
  await padWake(page);
  await padTap(page, PAD.a);
  await faceShown(page);
  await padTap(page, PAD.a);
  await gone(page, third.key);
  seen.add(third.key);

  // The phase plays out to its recap, with no card left in the spotlight.
  expect(await untilSpotlight(page, phone, seen)).toBeNull();
  expect(errors).toEqual([]);
});

test("the full-screen phase (docked table off), which never holds a card, spotlights each card too", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await startAndEndTurn(page, { villainDockTable: false });

  const seen = new Set<string>();
  const first = (await untilSpotlight(page, phone, seen))!;
  expect(first.presentation).toBe("full");
  // No table beside the phase: the card comes up from the bottom of the screen.
  expect(first.pileRect).toBeNull();
  await page.waitForTimeout(2000);
  expect((await spotlight(page))?.key, "still waiting on the press").toBe(first.key);
  if (SHOT) await page.screenshot({ path: `${SHOT}/encounter-spotlight-full-${info.project.name}.png` });
  let spot: EncounterDebug | null = first;
  while (spot) {
    seen.add(spot.key);
    await press(page, phone, await middle(page));
    await faceShown(page);
    await press(page, phone, await middle(page));
    await gone(page, spot.key);
    spot = await untilSpotlight(page, phone, seen);
  }
  expect(seen.size).toBe(3);
  expect(errors).toEqual([]);
});

test("on Auto each card turns over and goes on by itself", async ({ page }, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  await startAndEndTurn(page, { encounterSpotlight: "auto", encounterSpotlightTime: "1.5s" });
  const seen = new Set<string>();
  const first = (await untilSpotlight(page, phone, seen))!;
  // Nobody presses: it turns over and goes on its own.
  await faceShown(page);
  await gone(page, first.key);
  seen.add(first.key);
  expect(await untilSpotlight(page, phone, seen)).not.toBeNull();
});

test("with Spotlight encounter cards off, the phase reaches its recap with no spotlight", async ({ page }, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  await startAndEndTurn(page, { encounterSpotlight: "off" });
  expect(await untilSpotlight(page, phone, new Set())).toBeNull();
});

test("a card the player turned over with Flip Encounter Card opens on its face", async ({ page }, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  await startAndEndTurn(page, { flipEncounterCards: true });
  const deadline = Date.now() + 60_000;
  let spot: EncounterDebug | null = null;
  while (!spot && Date.now() < deadline) {
    const flip = await villainDebugRect(page, "flipRect");
    if (flip) await press(page, phone, flip);
    else if ((await activeScenes(page)).includes("ChoiceOverlay")) await answerChoiceSheet(page);
    else {
      for (const name of ["startRect", "answerRect"]) {
        const rect = await villainDebugRect(page, name);
        if (rect) {
          await press(page, phone, rect);
          break;
        }
      }
    }
    await page.waitForTimeout(150);
    spot = await spotlight(page);
  }
  expect(spot, "the flipped card comes into the spotlight").not.toBeNull();
  expect(spot!.faceUp).toBe(true);
  // It comes in on its face, and once it is in, one press sends it on.
  await faceShown(page);
  await press(page, phone, await middle(page));
  await gone(page, spot!.key);
});

test("the spotlit card opens the card hover popover under a mouse once it is face up", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "the hover popover is a mouse's");
  test.setTimeout(180_000);
  await startAndEndTurn(page, {});
  const spot = (await untilSpotlight(page, false, new Set()))!;
  await press(page, false, await middle(page));
  await faceShown(page);
  const rect = spot.cardRect;
  await page.mouse.move(4, 4);
  await page.waitForTimeout(150);
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2, { steps: 4 });
  await waitFor(
    () =>
      page.evaluate(
        () =>
          (
            window as unknown as { __mcVillainHoverDebug?: { shown(): string | null } }
          ).__mcVillainHoverDebug?.shown() ?? null,
      ),
    "the hover popover opens",
    5000,
  );
  if (SHOT) await page.screenshot({ path: `${SHOT}/encounter-spotlight-hover-${info.project.name}.png` });
});

/**
 * A card revealed on a player's turn plays over the table (`TurnBoostSpotlightOverlay`), which the Board starts with the
 * command's reveals (`turnCardSpotlightsOf`, unit tested for its order among the boost flips). Started here with a card
 * from Rhino's encounter deck: it comes facedown off the encounter deck (the scrim leaves the deck showing) or up from
 * the bottom on a phone, turns over at the first press and goes at the second; the table has its input back after.
 */
test("a card revealed on a player's turn comes off the encounter deck over the table and takes two presses", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  // The player's own turn, the table up.
  await startAndEndTurn(page, {}, false, false);
  const card = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game: { encounterDecks: Record<string, { deck: string[] }> } } } };
    };
    const decks = Object.values(appSession().store.state.game.encounterDecks ?? {});
    return decks[0]?.deck[0] ?? null;
  });
  expect(card, "a card on the encounter deck").not.toBeNull();
  await page.evaluate((id) => {
    const scenes = (window as unknown as { __mcGame: { scene: { start: (k: string, d: unknown) => void } } }).__mcGame
      .scene;
    scenes.start("TurnBoostSpotlightOverlay", {
      spots: [
        {
          kind: "encounter",
          key: "encounter:turn:e2e",
          card: id,
          heading: "Encounter card",
          tag: "Encounter card",
          line: "You revealed a card.",
          faceUp: false,
          from: "deck",
          seat: "p1",
        },
      ],
    });
  }, card);
  const up = await waitFor(() => spotlight(page), "the turn spotlight is up", 5000);
  if (phone) expect(up.pileRect).toBeNull();
  else expect(up.pileRect, "it comes off the encounter deck").not.toBeNull();
  await page.waitForTimeout(1500);
  expect(await turned(page)).toBe(false);
  if (SHOT) await page.screenshot({ path: `${SHOT}/encounter-spotlight-turn-${info.project.name}.png` });
  await press(page, phone, await middle(page));
  await faceShown(page);
  await press(page, phone, await middle(page));
  await waitFor(
    async () => ((await activeScenes(page)).includes("TurnBoostSpotlightOverlay") ? null : true),
    "the overlay closes",
    5000,
  );
  expect(errors).toEqual([]);
});

const ENCOUNTER = "__mcEncounterSpotlightDebug" as const;

test("issue #1549: once the card is face up, Inspect opens its sheet, and Auto waits until the sheet closes", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await startAndEndTurn(page, { encounterSpotlight: "auto", encounterSpotlightTime: "5s" });
  const first = (await untilSpotlight(page, phone, new Set()))!;
  // Facedown, there is no Inspect: it would show the card before it is turned.
  expect(await turned(page)).toBe(false);
  expect(await spotlightInspectRect(page, ENCOUNTER), "no Inspect while facedown").toBeNull();
  await faceShown(page);
  const button = await spotlightInspectShown(page, ENCOUNTER);
  if (SHOT) await page.screenshot({ path: `${SHOT}/spotlight-inspect-button-${info.project.name}.png` });
  // A real tap on a phone, a click elsewhere: the sheet for this card opens over the spotlight.
  await press(page, phone, button);
  await inspectShows(page, first.name);
  if (SHOT) await page.screenshot({ path: `${SHOT}/spotlight-inspect-sheet-${info.project.name}.png` });
  // Well past the 5s Auto time, the card is still in the spotlight under the sheet.
  await page.waitForTimeout(6000);
  expect((await spotlight(page))?.key, "Auto stopped while inspecting").toBe(first.key);
  await pressKey(page, "Escape");
  await inspectClosed(page);
  // Escape closed the sheet, not the spotlight: the card waits for the player now.
  await page.waitForTimeout(1500);
  expect((await spotlight(page))?.key, "still waiting on the press").toBe(first.key);
  await press(page, phone, await middle(page));
  await gone(page, first.key);
  expect(errors).toEqual([]);
});

test("issue #1549: the Inspect key and a pad's Y open the spotlit card's sheet", async ({ page }, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await startAndEndTurn(page, {}, true);
  const first = (await untilSpotlight(page, phone, new Set()))!;
  // Facedown, the key does nothing yet.
  await settle(page);
  await page.keyboard.press("e");
  await settle(page);
  expect(await inspectOpen(page), "no Inspect while facedown").toBe(false);
  await pressKey(page, "Enter");
  await faceShown(page);
  await spotlightInspectShown(page, ENCOUNTER);
  await pressKey(page, "e");
  await inspectShows(page, first.name);
  await pressKey(page, "Escape");
  await inspectClosed(page);
  expect((await spotlight(page))?.key).toBe(first.key);
  await padWake(page);
  await padTap(page, PAD.y);
  await inspectShows(page, first.name);
  await pressKey(page, "Escape");
  await inspectClosed(page);
  expect((await spotlight(page))?.key, "the sheet closing left the spotlight up").toBe(first.key);
  await pressKey(page, "Enter");
  await gone(page, first.key);
  expect(errors).toEqual([]);
});

test("issue #1549: on a phone, a swipe that lifts over Inspect, or starts on it, opens nothing", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "a touch swipe");
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await startAndEndTurn(page, {});
  const first = (await untilSpotlight(page, true, new Set()))!;
  await press(page, true, await middle(page));
  await faceShown(page);
  const button = await spotlightInspectShown(page, ENCOUNTER);
  const top: Rect = { x: button.x, y: 8, width: button.width, height: 4 };
  await swipeOver(page, top, button);
  await settle(page);
  expect(await inspectOpen(page), "a swipe that lifts over Inspect opens nothing").toBe(false);
  await swipeOver(page, button, top);
  await settle(page);
  expect(await inspectOpen(page), "a swipe that starts on Inspect opens nothing").toBe(false);
  expect((await spotlight(page))?.key, "and neither sends the card on").toBe(first.key);
  // A real tap on it does open it.
  await press(page, true, button);
  await inspectShows(page, first.name);
  expect(errors).toEqual([]);
});

test("issue #1549: a card spotlit on a player's turn has Inspect too", async ({ page }, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await startAndEndTurn(page, {}, true, false);
  const card = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game: { encounterDecks: Record<string, { deck: string[] }> } } } };
    };
    const decks = Object.values(appSession().store.state.game.encounterDecks ?? {});
    return decks[0]?.deck[0] ?? null;
  });
  expect(card, "a card on the encounter deck").not.toBeNull();
  await page.evaluate((id) => {
    const scenes = (window as unknown as { __mcGame: { scene: { start: (k: string, d: unknown) => void } } }).__mcGame
      .scene;
    scenes.start("TurnBoostSpotlightOverlay", {
      spots: [
        {
          kind: "encounter",
          key: "encounter:turn:e2e",
          card: id,
          heading: "Encounter card",
          tag: "Encounter card",
          line: "You revealed a card.",
          faceUp: false,
          from: "deck",
          seat: "p1",
        },
      ],
    });
  }, card);
  const up = await waitFor(() => spotlight(page), "the turn spotlight is up", 5000);
  expect(await spotlightInspectRect(page, ENCOUNTER), "no Inspect while facedown").toBeNull();
  await press(page, phone, await middle(page));
  await faceShown(page);
  const button = await spotlightInspectShown(page, ENCOUNTER);
  if (SHOT) await page.screenshot({ path: `${SHOT}/spotlight-inspect-turn-${info.project.name}.png` });
  // The card is still facedown in the game the table draws, so the spotlight's own name for it is "a facedown card":
  // the sheet shows the printed card.
  const printed = await page.evaluate(async (id) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game: { instances: Record<string, { cardId: string }> } } } };
    };
    const { currentCardsById } = (await import("/src/content/pool.ts")) as unknown as {
      currentCardsById: () => ReadonlyMap<string, { name: string }>;
    };
    const cardId = appSession().store.state.game.instances[id as string]!.cardId;
    return currentCardsById().get(cardId)!.name;
  }, card);
  await press(page, phone, button);
  await inspectShows(page, printed);
  await pressKey(page, "Escape");
  await inspectClosed(page);
  // Past the card's 400 ms outro: Escape closed the sheet and did not send the card on.
  await page.waitForTimeout(1000);
  expect((await spotlight(page))?.key, "the spotlight is still up").toBe(up.key);
  // This overlay's own Inspect key and pad Y open it too.
  await pressKey(page, "e");
  await inspectShows(page, printed);
  await pressKey(page, "Escape");
  await inspectClosed(page);
  await padWake(page);
  await padTap(page, PAD.y);
  await inspectShows(page, printed);
  await pressKey(page, "Escape");
  await inspectClosed(page);
  await page.waitForTimeout(1000);
  expect((await spotlight(page))?.key, "still up after the key and Y").toBe(up.key);
  await press(page, phone, await middle(page));
  await waitFor(
    async () => ((await activeScenes(page)).includes("TurnBoostSpotlightOverlay") ? null : true),
    "the overlay closes",
    5000,
  );
  expect(errors).toEqual([]);
});
