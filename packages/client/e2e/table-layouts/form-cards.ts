/** What the browser tests of a hero's form cards and second decks share: each takes the layout's id and how it is played. */
import { expect, type Page } from "@playwright/test";
import {
  activeScenes,
  clickFocus,
  findText,
  focusRect,
  isPhonePage,
  pressAt,
  settle,
  tapFocus,
  trackPageErrors,
  waitFor,
} from "../helpers.js";
import { installPad, PAD, padHold, padRelease, padTap, padWake } from "../pad-e2e-helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import { armed, energyForms } from "./form-box.js";
import { keepLayoutIn, padTo } from "./layout-helpers.js";
import { cardRect, centre, expectOnScreen, finger, hoverShown } from "./shared.js";

export type How = "mouse" | "finger" | "pad";

const GAMMA = "21002";
const PHOTON = "21003";
const FORMS = [GAMMA, PHOTON, "21004"];

async function openHero(page: Page, layout: string, how: How, query: string): Promise<void> {
  if (how === "pad") await installPad(page);
  await keepLayoutIn(page, layout);
  await openApp(page, `screen=board&fixture=forms&${query}`, { landing: "Board" });
  await settle(page);
  if (how === "pad") await padWake(page);
}

async function pressStop(page: Page, how: How, key: string): Promise<void> {
  await waitFor(() => focusRect(page, key), `${key} on the table`);
  if (how === "mouse") await clickFocus(page, key);
  else if (how === "finger") await tapFocus(page, key);
  else {
    await padTo(page, key);
    await padTap(page, PAD.a);
  }
  await settle(page);
}

/** Each card to choose wears a button of its own, pressed with the right trigger held. */
async function pickWithPad(page: Page, button: number): Promise<void> {
  await padHold(page, PAD.rt);
  await padTap(page, button);
  await padRelease(page, PAD.rt);
  await settle(page);
}

const apart = (a: Rect, b: Rect) =>
  a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1;

const sceneUp = (page: Page, key: string, up: boolean) =>
  waitFor(async () => ((await activeScenes(page)).includes(key) === up ? true : null), `${key} ${up ? "up" : "gone"}`);

/** Spectrum turns to her hero side, which asks for an energy form: the one pressed in the box comes into force. */
export async function changesForm(page: Page, layout: string, how: How): Promise<void> {
  const errors = trackPageErrors(page);
  await openHero(page, layout, how, "hero=spectrum");
  const forms = await gameFacts<Record<string, string>>(
    page,
    `(s) => Object.fromEntries(s.game.players[0].playArea
      .filter((id) => ${JSON.stringify(FORMS)}.includes(s.game.instances[id].cardId))
      .map((id) => [s.game.instances[id].cardId, id]))`,
  );
  const places = await Promise.all(FORMS.map((code) => cardRect(page, forms[code]!)));
  places.forEach((at, index) => {
    expectOnScreen(page, at, `form ${index}`);
    for (const other of places.slice(index + 1)) expect(apart(at, other), "side by side").toBe(true);
  });
  if (how === "mouse") {
    const at = centre(places[1]!);
    await page.mouse.move(at.x, at.y);
    await expect.poll(() => hoverShown(page)).toBe(forms[PHOTON]);
    await page.mouse.move(2, 2);
  }

  await pressStop(page, how, "basic:changeForm");
  await waitFor(() => gameFacts<boolean>(page, "(s) => s.game.pendingChoice !== null || null"), "which form is asked");
  await armed(page);
  if (how === "pad") {
    // Photon is the second.
    await pickWithPad(page, PAD.b);
  } else {
    const at = centre((await energyForms(page))[PHOTON]!);
    if (how === "mouse") await page.mouse.click(at.x, at.y);
    else await (await finger(page)).tap(at);
  }
  const inForce = () =>
    gameFacts<string[]>(
      page,
      `(s) => ${JSON.stringify(Object.values(forms))}.filter((id) => s.game.instances[id].faceup)`,
    );
  await expect.poll(inForce).toEqual([forms[PHOTON]]);
  await settle(page);

  // Photon's own response has nothing to do yet, which a notice says.
  await sceneUp(page, "OptionNoticeOverlay", true);
  if (how === "pad") await padTap(page, PAD.a);
  else if (how === "finger") await (await finger(page)).tap({ x: 2, y: 2 });
  else await page.mouse.click(2, 2);
  await sceneUp(page, "OptionNoticeOverlay", false);

  // At rest a press reads it.
  await pressStop(page, how, `card:${forms[PHOTON]}`);
  await sceneUp(page, "InspectOverlay", true);
  expect(errors).toEqual([]);
}

/** The top card of Doctor Strange's Invocation deck is played from the deck, and ends on the deck's own used pile. */
export async function playsTheTop(page: Page, layout: string, how: How): Promise<void> {
  const errors = trackPageErrors(page);
  await openHero(page, layout, how, "hero=strange&side=hero");
  const deck = () =>
    gameFacts<{ deck: string[]; discard: string[] }>(page, "(s) => s.game.players[0].separateDecks.Invocation");
  const top = (await deck()).deck[0]!;
  await pressStop(page, how, `card:${top}`);
  await sceneUp(page, "InspectOverlay", true);
  await settle(page);
  if (how === "pad") await padTap(page, PAD.a);
  else {
    const [play] = await waitFor(async () => {
      const found = await findText(page, "Play it (", "InspectOverlay");
      return found.length > 0 ? found : null;
    }, "a way to play it");
    if (how === "mouse") await pressAt(page, play!.x, play!.y);
    else await (await finger(page)).tap(play!);
  }
  await sceneUp(page, "InspectOverlay", false);
  await settle(page);

  // It costs one, which the last card in hand pays, and asks who gets a tough status card.
  const hand = await gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
  await pressStop(page, how, how === "pad" ? `card:${hand.at(-1)}` : `payer:hand:${hand.at(-1)}`);
  if (how === "pad") await padTap(page, PAD.start);
  else await pressStop(page, how, "payment:pay");
  const [target] = await waitFor(
    () =>
      gameFacts<string[] | null>(page, "(s) => s.game.pendingChoice?.options.map((option) => option.optionId) ?? null"),
    "who it is for",
  );
  await settle(page);
  if (how === "pad") {
    await pickWithPad(page, PAD.a);
    await padTap(page, PAD.start);
  } else {
    await pressStop(page, how, `card:${target}`);
    // Confirm.
    await pressStop(page, how, "bar:0");
  }
  await expect.poll(async () => (await deck()).discard).toEqual([top]);
  await settle(page);

  // The used pile lies where it can be pressed, and opens.
  await pressStop(page, how, `card:${top}`);
  await sceneUp(page, "PileViewOverlay", true);
  expect(errors).toEqual([]);
}

/** Daredevil looks through his Sense deck: a press reads its top card, and the sheet steps on through it in order (#1834). */
export async function looksThroughTheDeck(page: Page, layout: string, how: How): Promise<void> {
  const errors = trackPageErrors(page);
  await openHero(page, layout, how, "hero=daredevil&side=hero");
  const deck = await gameFacts<string[]>(page, "(s) => s.game.players[0].separateDecks.Sense.deck");
  const names = await gameFacts<string[]>(
    page,
    "(s) => s.game.players[0].separateDecks.Sense.deck.map((id) => s.game.cardPool[s.game.instances[id].cardId].name)",
  );
  await pressStop(page, how, `card:${deck[0]}`);
  await sceneUp(page, "InspectOverlay", true);
  const shows = (index: number) =>
    waitFor(
      async () => {
        const [position, title] = await Promise.all([
          findText(page, `Card ${index + 1} of ${names.length}`, "InspectOverlay"),
          findText(page, names[index]!, "InspectOverlay"),
        ]);
        return position.length > 0 && title.length > 0 ? true : null;
      },
      `${names[index]} as card ${index + 1}`,
    );
  for (const index of names.keys()) {
    await shows(index);
    await settle(page);
    if (how === "pad") await padTap(page, PAD.right);
    else {
      // By its stop: Enhanced Olfaction's own text says "next card" too.
      const box = await page.locator('mc-inspect-page [data-stop="step:next"]').first().boundingBox();
      const next = centre(box!);
      if (how === "mouse") await pressAt(page, next.x, next.y);
      else await (await finger(page)).tap(next);
    }
  }
  // Past the last card, back at the top.
  await shows(0);
  expect(errors).toEqual([]);
}

/**
 * Hercules with one Labor on Rhino and one in the victory display: the pad reaches the second at his decks, where a
 * press lays out both, and the first where it lies, on Rhino.
 */
export async function reachesLaborsOut(page: Page, layout: string): Promise<void> {
  const errors = trackPageErrors(page);
  await openHero(page, layout, "pad", "hero=hercules&side=hero&labors=out");
  const { won, held, decks } = await gameFacts<{ won: string; held: string; decks: string[] }>(
    page,
    `(s) => {
      const decks = s.game.players[0].separateDecks;
      const [villain] = s.game.villains;
      return {
        won: s.game.victoryDisplay[0],
        held: s.game.instances[villain.instanceId].attachments[0],
        decks: [decks.Labor.deck[0], decks.Gift.deck[0]],
      };
    }`,
  );
  const [out, onRhino, labor, gift] = await Promise.all(
    [won, held, ...decks].map((id) => waitFor(() => focusRect(page, `card:${id}`), `${id} on the table`)),
  );
  // Its tile lies in the row of his decks, and the attached one far from it.
  const [from, to] = [centre(labor!), centre(gift!)];
  const at = centre(out!);
  expect(Math.min(Math.abs(at.y - from.y), Math.abs(at.x - from.x))).toBeLessThan(2);
  expect(Math.hypot(at.x - from.x, at.y - from.y)).toBeLessThanOrEqual(Math.hypot(to.x - from.x, to.y - from.y));
  expect(apart(onRhino!, out!)).toBe(true);
  expect(Math.abs(centre(onRhino!).y - at.y)).toBeGreaterThan(100);

  await padTo(page, `card:${held}`);
  await pressStop(page, "pad", `card:${won}`);
  await sceneUp(page, "PileViewOverlay", true);
  expect(errors).toEqual([]);
}

/** A finger that comes up the table and lifts over a form card presses nothing. */
export async function swipeOverForms(page: Page, layout: string): Promise<void> {
  expect(isPhonePage(page)).toBe(true);
  await openHero(page, layout, "finger", "hero=spectrum&cards=14");
  const [form] = await gameFacts<string[]>(
    page,
    `(s) => s.game.players[0].playArea.filter((id) => s.game.instances[id].cardId === "${GAMMA}")`,
  );
  const to = centre(await cardRect(page, form!));
  const hand = await gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
  const from = centre(await cardRect(page, hand[2]!));
  await (await finger(page)).swipe(from, to, 20);
  await settle(page);
  expect(await activeScenes(page)).not.toContain("InspectOverlay");
}
