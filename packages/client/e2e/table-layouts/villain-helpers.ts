import { expect, type Page } from "@playwright/test";
import { activeScenes, clickFocus, findText, pressEndTurn, settle, waitFor, zoneRect } from "../helpers.js";
import { interruptArmed, villainDebugRect } from "../overlay-helpers.js";
import { answerChoiceSheet, installWave6Helpers } from "../wave6-helpers-a.js";
import { gameFacts, type Rect } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";
import { cardRect, cast, centre } from "./shared.js";

/** The villain phase on a table of loose cards (#659): a real Rhino game taken to its START gate, and what a spec reads. */

export const SCENE = "VillainPhaseOverlay";

/** Every visit: `layout`, and a phase that waits for each press. */
export async function manualPhase(page: Page, layout: string, extra: Record<string, unknown> = {}): Promise<void> {
  await installWave6Helpers(page);
  await keepLayoutIn(page, layout);
  await page.addInitScript((more) => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    // A reload keeps what the app has saved since (the Auto toggle), so only a first visit is set.
    if (sessionStorage.getItem("phase-settings")) return;
    sessionStorage.setItem("phase-settings", "1");
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({
        ...settings,
        villainAutoAdvance: "off",
        flipEncounterCards: false,
        holdEncounterCards: false,
        ...more,
      }),
    );
  }, extra);
}

export const facts = (page: Page) =>
  gameFacts<{
    version: number;
    round: number;
    phase: string;
    threat: number;
    damage: number;
    hand: number;
    asks: string | null;
  }>(
    page,
    `(s) => ({
      version: s.version,
      round: s.game.round,
      phase: s.game.step.phase,
      threat: s.game.instances[s.game.mainScheme.instanceId].threat,
      damage: s.game.instances[s.game.players[0].identity.instanceId].damage,
      hand: s.game.players[0].hand.length,
      asks: s.game.pendingChoice?.prompt.kind ?? null,
    })`,
  );

export const rect = (page: Page, name: string): Promise<Rect | null> => villainDebugRect(page, name);

export const shown = (page: Page, name: string): Promise<Rect> =>
  waitFor(() => rect(page, name), `the phase's ${name}`, 20_000);

export const gone = (page: Page, name: string): Promise<true> =>
  waitFor(async () => ((await rect(page, name)) ? null : true), `${name} to leave`, 20_000);

/**
 * The interrupt window is up and takes an answer: a window just opened ignores a press for a moment, so that one meant
 * for the window before it is not spent on it (#253, `INLINE_ARM_MS`).
 */
export async function interruptOpen(page: Page): Promise<void> {
  await shown(page, "resolveRect");
  await settle(page);
  await interruptArmed(page);
}

/** Who defends is asked on the table, and the question has been up long enough to take a press. */
export async function defenderAsked(page: Page): Promise<void> {
  await waitFor(
    () =>
      page.evaluate(
        () =>
          ((
            window as unknown as { __mcVillainPhaseDebug?: { defendOptionIds?(): string[] } }
          ).__mcVillainPhaseDebug?.defendOptionIds?.().length ?? 0) > 1 || null,
      ),
    "the question who defends",
  );
  await settle(page);
  await page.waitForTimeout(600);
}

/** A real click on a control of the phase, once it has stopped sliding. */
export async function click(page: Page, name: string): Promise<void> {
  await shown(page, name);
  await settle(page);
  const at = centre((await rect(page, name))!);
  await page.mouse.click(at.x, at.y);
  await settle(page);
}

/** A real click on a card of the table, high on it, where the card itself is. */
export async function clickCard(page: Page, id: string): Promise<void> {
  await settle(page);
  const card = await cardRect(page, id);
  await page.mouse.click(card.x + card.width / 2, card.y + card.height * 0.35);
  await settle(page);
}

/** Changes to hero form, ends the turn with the mouse, and stops at START VILLAIN PHASE. */
export async function toStart(page: Page): Promise<void> {
  await clickFocus(page, "basic:changeForm");
  await waitFor(async () => ((await facts(page)).version > 0 ? true : null), "the change of form");
  await settle(page);
  await pressEndTurn(page);
  await waitFor(async () => {
    if (await rect(page, "startRect")) return true;
    const scenes = await activeScenes(page);
    // The hand is over its size in hero form: the sheet's first card goes.
    if (scenes.includes("ChoiceOverlay") && !scenes.includes(SCENE)) await answerChoiceSheet(page);
    return null;
  }, "START VILLAIN PHASE");
  await settle(page);
}

/** The main scheme's threat as the table writes it. */
export async function drawnThreat(page: Page): Promise<number> {
  return barNumber(page, 7, on(await cardRect(page, (await cast(page)).scheme)));
}

/** The hero's hit points as written on the card: the number beside "/ 10". -1 with none drawn. */
export async function drawnHp(page: Page, hero: string): Promise<number> {
  const card = await cardRect(page, hero);
  return barNumber(page, 10, on(card));
}

/** On a card, or on the lines just under it. */
const on =
  (card: Rect) =>
  (at: { x: number; y: number }): boolean =>
    at.x > card.x - 4 && at.x < card.x + card.width + 4 && at.y > card.y - 4 && at.y < card.y + card.height + 30;

/** What a bar counts: the number drawn at the left of its "/ max". -1 with none drawn. */
async function barNumber(
  page: Page,
  max: number,
  inside: (at: { x: number; y: number }) => boolean = () => true,
): Promise<number> {
  const texts = (await findText(page, "", "Board")).filter(inside);
  const rest = texts.find(({ text }) => new RegExp(`^\\s*/\\s*${max}\\s*$`).test(text));
  if (!rest) return -1;
  const numbers = texts.filter((t) => /^\d+$/.test(t.text) && Math.abs(t.y - rest.y) < 14 && t.x < rest.x);
  numbers.sort((a, b) => b.x - a.x);
  return numbers[0] ? Number(numbers[0].text) : -1;
}

const TABLE = ["threat", "villain", "enemies", "encounter", "me", "playArea", "myPiles", "hand"];

export async function tableZones(page: Page): Promise<Record<string, Rect | null>> {
  return Object.fromEntries(await Promise.all(TABLE.map(async (name) => [name, await zoneRect(page, name)] as const)));
}

export interface PhaseStop {
  readonly key: string;
  readonly rect: Rect;
  readonly disabled?: true;
}

export const stops = (page: Page): Promise<PhaseStop[]> =>
  page.evaluate(
    (scene) =>
      (window as unknown as { __mcFocusRoutes?: Record<string, (() => PhaseStop[]) | undefined> }).__mcFocusRoutes?.[
        scene
      ]?.() ?? [],
    SCENE,
  );

export const phaseFocus = (page: Page): Promise<string | null> =>
  page.evaluate(
    (scene) =>
      (
        window as unknown as { __mcFocusState?: Record<string, (() => { focus: string | null }) | undefined> }
      ).__mcFocusState?.[scene]?.().focus ?? null,
    SCENE,
  );

export async function clickStop(page: Page, key: string): Promise<void> {
  await settle(page);
  const stop = await waitFor(
    async () => (await stops(page)).find((each) => each.key === key) ?? null,
    `the phase's ${key} control`,
  );
  const at = centre(stop.rect);
  await page.mouse.click(at.x, at.y);
  await settle(page);
}

/** Moves the focus ring along the panel's stops to `target`, one direction press at a time. */
export async function focusStop(
  page: Page,
  target: string,
  press: (way: "right" | "left" | "down" | "up") => Promise<void>,
) {
  const trail: (string | null)[] = [];
  const ways = [
    "right",
    "right",
    "right",
    "down",
    "left",
    "left",
    "up",
    "down",
    "down",
    "left",
    "up",
    "right",
  ] as const;
  for (let i = 0; i < 36; i++) {
    const at = await phaseFocus(page);
    if (at === target) return;
    trail.push(at);
    await press(ways[i % ways.length]!);
  }
  expect(await phaseFocus(page), `the ring reaches ${target}: ${trail.join(", ")}`).toBe(target);
}

export const inspecting = async (page: Page): Promise<boolean> => (await activeScenes(page)).includes("InspectOverlay");

/** Every seat's turn ended by the store, any question on the way answered, until the villain phase is up. */
export async function playToPhase(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts" as string)) as { appSession: () => { store: any } };
    const { store } = appSession();
    const open = () => (window as unknown as { __mcGame: any }).__mcGame.scene.isActive("VillainPhaseOverlay");
    for (let i = 0; i < 14 && !open(); i++) {
      const actions = store.state.legal?.actions;
      if (actions?.kind === "choice") {
        const { choice } = actions;
        await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId));
      } else await store.dispatch({ type: "endTurn", playerId: store.state.game.step.activePlayerId });
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  });
}
