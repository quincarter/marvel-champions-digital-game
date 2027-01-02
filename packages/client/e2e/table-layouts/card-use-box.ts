/**
 * Using a card in play, and choosing a number, in the yellow box with the table in view: neither opens a screen of its
 * own. Each layout's own specs call these with its way of opening the app.
 */
import { expect, type Page } from "@playwright/test";
import {
  activeScenes,
  findText,
  focusRect,
  isSceneUp,
  routeStops,
  settle,
  trackPageErrors,
  waitFor,
  warnedInBox,
  warningTakesAPress,
} from "../helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import type { Layout } from "./asked-box.js";
import { pickBehind } from "./layout-helpers.js";
import { cardRect, centre, finger } from "./shared.js";

type Hand = "mouse" | "finger";

const presser = async (page: Page, hand: Hand): Promise<(rect: Rect) => Promise<void>> => {
  if (hand === "mouse") return (rect) => page.mouse.click(centre(rect).x, centre(rect).y);
  const { tap } = await finger(page);
  return (rect) => tap(centre(rect));
};

/** The prepared game's one copy of `code`: an upgrade on the hero is attached to the identity, not in the play area. */
const inPlay = (page: Page, code: string) =>
  waitFor(
    () =>
      gameFacts<string | undefined>(
        page,
        `(s) => Object.keys(s.game?.instances ?? {}).find((i) => s.game.instances[i].cardId === "${code}")`,
      ),
    `${code} in the game`,
  );
const exhausted = (page: Page, id: string) => gameFacts<boolean>(page, `(s) => s.game.instances["${id}"].exhausted`);

const wordsAt = async (page: Page, words: string, scene: string): Promise<Rect | null> => {
  const found = (await findText(page, words, scene))[0];
  // A match is given by its middle.
  return found ? { x: found.x - found.w / 2, y: found.y - found.h / 2, width: found.w, height: found.h } : null;
};
const focusRectOf = (page: Page, key: string) => waitFor(() => focusRect(page, key), `${key} on the table`);
const words = (page: Page, text: string, scene = "Board") =>
  waitFor(() => wordsAt(page, text, scene), `"${text}" on the table`);

/** Presses the card until the box asks: on a phone a press first brings it out from among its neighbors. */
async function askAbout(page: Page, press: (rect: Rect) => Promise<void>, id: string): Promise<void> {
  for (let presses = 0; presses < 4 && !(await wordsAt(page, "READ THE CARD", "Board")); presses++) {
    await press(await cardRect(page, id));
    await settle(page);
  }
  await words(page, "READ THE CARD");
  expect(await activeScenes(page)).not.toContain("InspectOverlay");
}

/** The Gauntlets ask what to do with the table in view: put away, read, and then used on the minion. */
export async function usesACardFromTheBox(page: Page, layout: Layout, hand: Hand): Promise<void> {
  const errors = trackPageErrors(page);
  await layout.keep(page);
  await openApp(page, "screen=board&unlock=all&fixture=ability-drag", { landing: "Board" });
  const press = await presser(page, hand);
  const gauntlets = await inPlay(page, "01038");
  await settle(page);

  await askAbout(page, press, gauntlets);
  await press(await words(page, "CANCEL"));
  await waitFor(async () => !(await wordsAt(page, "READ THE CARD", "Board")) || null, "the box to go");
  expect(await exhausted(page, gauntlets)).toBe(false);

  await askAbout(page, press, gauntlets);
  await press(await words(page, "READ THE CARD"));
  await waitFor(async () => (await isSceneUp(page, "InspectOverlay")) || null, "the card to open");
  await page.keyboard.press("Escape");
  await waitFor(async () => !(await isSceneUp(page, "InspectOverlay")) || null, "the card to close");
  await settle(page);

  await askAbout(page, press, gauntlets);
  await press(await words(page, "ACTION · EXHAUST"));
  // Hydra Mercenary guards Rhino: the warning is asked in the same box, and Cancel spends nothing.
  await press(await words(page, "CANCEL"));
  await waitFor(async () => !(await warnedInBox(page)) || null, "the warning to go");
  expect(await exhausted(page, gauntlets)).toBe(false);
  await settle(page);

  // It warns once for each guard minion.
  await askAbout(page, press, gauntlets);
  await press(await words(page, "ACTION · EXHAUST"));
  await waitFor(() => exhausted(page, gauntlets), "the Gauntlets to be used");
  expect(await activeScenes(page)).not.toContain("EndTurnConfirmOverlay");
  expect(await activeScenes(page)).not.toContain("InspectOverlay");
  expect(errors).toEqual([]);
}

/** A finger that swipes from a card in play and lifts over the box's first answer leaves the question as it was. */
export async function swipesOntoTheBox(page: Page, layout: Layout): Promise<void> {
  await layout.keep(page);
  await openApp(page, "screen=board&unlock=all&fixture=ability-drag", { landing: "Board" });
  const gauntlets = await inPlay(page, "01038");
  await settle(page);
  await askAbout(page, await presser(page, "finger"), gauntlets);
  const { swipe } = await finger(page);
  await swipe(centre(await cardRect(page, gauntlets)), centre(await focusRectOf(page, "bar:0")), 16);
  await page.waitForTimeout(500);
  expect(await exhausted(page, gauntlets)).toBe(false);
  expect(await warnedInBox(page), "no warning about paying for it").toBe(false);
  await words(page, "READ THE CARD");
}

/**
 * From the sheet of all your cards: the sheet goes and the table asks. A heading opens it where the table has no room
 * to fan a group out: in a small window with the log open beside it.
 */
export async function usesACardFromTheSheet(page: Page, layout: Layout): Promise<void> {
  await page.setViewportSize({ width: 860, height: 760 });
  await layout.keep(page);
  await openApp(page, "screen=board&unlock=all&fixture=ability-drag", { landing: "Board" });
  const gauntlets = await inPlay(page, "01038");
  await settle(page);
  const debug = (read: "logTickerRect" | "logRect") =>
    page.evaluate(
      (name) => (window as unknown as { __mcBoardDebug: Record<string, () => Rect | null> }).__mcBoardDebug[name]!(),
      read,
    );
  const click = (rect: Rect) => page.mouse.click(centre(rect).x, centre(rect).y);
  await click(await waitFor(() => debug("logTickerRect"), "the log's ticker"));
  await waitFor(() => debug("logRect"), "the log to open");
  await settle(page);
  await click(await focusRectOf(page, "playGroup:upgrade"));
  await waitFor(async () => (await isSceneUp(page, "PlaySheetOverlay")) || null, "the sheet to open");
  await settle(page);
  const sheet = await routeStops(page, "PlaySheetOverlay");
  await click(sheet!.stops.find(({ key }) => key === `card:${gauntlets}`)!.rect);
  await words(page, "READ THE CARD");
  expect(await activeScenes(page)).not.toContain("PlaySheetOverlay");
  expect(await activeScenes(page)).not.toContain("InspectOverlay");
}

/** The same layout picked again keeps the question; the classic table, which has no box for it, comes in without it. */
export async function questionGoesWithTheLayout(page: Page, layout: Layout): Promise<void> {
  await layout.keep(page);
  await openApp(page, "screen=board&unlock=all&fixture=ability-drag", { landing: "Board" });
  const gauntlets = await inPlay(page, "01038");
  await settle(page);
  const press = await presser(page, "mouse");
  await askAbout(page, press, gauntlets);
  await pickBehind(page, layout.name);
  await settle(page);
  await words(page, "READ THE CARD");
  await pickBehind(page, "classic");
  await waitFor(async () => !(await wordsAt(page, "READ THE CARD", "Board")) || null, "the question to go");
  await settle(page);
  await press(await cardRect(page, gauntlets));
  await waitFor(async () => (await isSceneUp(page, "InspectOverlay")) || null, "the card to open to be read");
}

/** The same with the keys alone: Enter asks about the card, and its number uses it. */
export async function usesACardByKeyboard(page: Page, layout: Layout): Promise<void> {
  await layout.keep(page);
  await openApp(page, "screen=board&unlock=all&fixture=ability-drag", { landing: "Board" });
  const gauntlets = await inPlay(page, "01038");
  await settle(page);
  const focused = () =>
    page.evaluate(() =>
      (window as unknown as { __mcBoardDebug: { focusedKey(): string | null } }).__mcBoardDebug.focusedKey(),
    );
  for (let i = 0; i < 40 && (await focused()) !== `card:${gauntlets}`; i++) await page.keyboard.press("Tab");
  expect(await focused()).toBe(`card:${gauntlets}`);
  await page.keyboard.press("Enter");
  await words(page, "READ THE CARD");
  await page.keyboard.press("1");
  await waitFor(async () => (await warnedInBox(page)) || null, "the guard warning in the box");
  await warningTakesAPress(page);
  await page.keyboard.press("p");
  await waitFor(() => exhausted(page, gauntlets), "the Gauntlets to be used");
}

/** Throw de Card asks how many counters in the box beside Gambit, and one press answers. */
export async function choosesANumberInTheBox(page: Page, layout: Layout, hand: Hand): Promise<void> {
  const errors = trackPageErrors(page);
  await layout.keep(page);
  await openApp(page, "screen=board&unlock=all&fixture=asked-box&pick=number", { landing: "Board" });
  const asking = () => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");
  const counters = () =>
    gameFacts<number>(page, "(s) => s.game.instances[s.game.players[0].identity.instanceId].counters.charge ?? 0");
  await waitFor(async () => (await asking()) === "chooseCostCounters" || null, "the question", 60_000);
  const box = () =>
    page.evaluate(() =>
      (window as unknown as { __mcChoiceDebug: { askedBox(): Rect | null } }).__mcChoiceDebug.askedBox(),
    );
  await waitFor(box, "the yellow box");
  const before = await counters();
  // A question answers no press for its first moment.
  await settle(page);
  await page.waitForTimeout(600);
  const press = await presser(page, hand);
  await press(await words(page, "Remove 1 charge counter", "ChoiceOverlay"));
  await waitFor(async () => (await counters()) === before - 1 || null, "one counter to go");
  expect(errors).toEqual([]);
}
