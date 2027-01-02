import { expect, test, type Page } from "@playwright/test";
import { findText, installPageHelpers, pressAt, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { hook, type Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";
import { installPad, PAD, padHold, padRelease, padTap, padWake } from "./pad-e2e-helpers.js";

/**
 * Issue #1511 (@GarethMagi): Elektra's attack turns up her villainous boost card (Weapons Runner) and offers Killer
 * Instinct. The decision's card panel showed Elektra, so the player could not see the card they were deciding on, and
 * peeking at the table to open the log showed an empty log panel. The panel now shows the boost card, hover and all,
 * and the log reads while the sheet peeks. The `killer-instinct` dev fixture replays the reported game to that offer
 * (`store/dev-killer-instinct-game.ts`).
 */

interface ChoiceDebug {
  hoverRects(): [string, Rect][];
  hoverShown(): string | null;
  allRects(): [string, Rect | null][];
}

const hoverRects = (page: Page): Promise<[string, Rect][]> =>
  page.evaluate(() => (window as unknown as { __mcChoiceDebug?: ChoiceDebug }).__mcChoiceDebug?.hoverRects() ?? []);
const hoverShown = (page: Page): Promise<string | null> =>
  page.evaluate(() => (window as unknown as { __mcChoiceDebug?: ChoiceDebug }).__mcChoiceDebug?.hoverShown() ?? null);
const sheetRect = (page: Page, key: string): Promise<Rect | null> =>
  page.evaluate(
    (wanted) =>
      (window as unknown as { __mcChoiceDebug?: ChoiceDebug }).__mcChoiceDebug
        ?.allRects()
        .find(([k]) => k === wanted)?.[1] ?? null,
    key,
  );

/** The instance id of the card named `name` in the running game. */
const instanceNamed = (page: Page, name: string): Promise<string | null> =>
  page.evaluate(async (wanted) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game: { instances: Record<string, { cardId: string }> } } } };
    };
    const { gameCardsById } = (await import("/src/content/game-deps.ts")) as unknown as {
      gameCardsById: () => Map<string, { name: string }>;
    };
    const { instances } = appSession().store.state.game;
    const cards = gameCardsById();
    return Object.keys(instances).find((id) => cards.get(instances[id]!.cardId)?.name === wanted) ?? null;
  }, name);

/** A tap on a phone, a click on desktop. */
async function press(page: Page, phone: boolean, x: number, y: number): Promise<void> {
  if (phone) await page.touchscreen.tap(x, y);
  else await pressAt(page, x, y);
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test("Killer Instinct's decision shows the boost card being turned up, and the log reads while peeking", async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=killer-instinct");
  await waitFor(
    async () => (await findText(page, "Being turned up as a boost card ·", "ChoiceOverlay"))[0] ?? null,
    "the boost card's panel on the Killer Instinct decision",
    120_000,
  );
  await settle(page, { quietMs: 600, maxMs: 6000 });
  expect(await findText(page, "SOURCE CARD", "ChoiceOverlay"), "Elektra's panel is gone").toEqual([]);

  // The boost card's picture opens the hover popover on desktop (the standing card-hover rule).
  const runner = await instanceNamed(page, "Weapons Runner");
  expect(runner).not.toBeNull();
  const rect = (await hoverRects(page)).find(([id]) => id === runner)?.[1];
  expect(rect, "the sheet registers the boost card with the popover").toBeDefined();
  if (!phone) {
    await page.mouse.move(rect!.x + rect!.width / 2, rect!.y + rect!.height / 2);
    await page.mouse.move(rect!.x + rect!.width / 2 + 4, rect!.y + rect!.height / 2 + 4, { steps: 4 });
    await waitFor(async () => ((await hoverShown(page)) === runner ? true : null), "the popover on the boost card");
  }
  const name = `killer-instinct-boost-card-${phone ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });
  await page.mouse.move(2, 2);

  // PEEK AT TABLE, then the log: its lines are there, not an empty panel.
  const peek = (await findText(page, phone ? "Peek" : "PEEK AT TABLE", "ChoiceOverlay"))[0];
  expect(peek, "the sheet offers PEEK AT TABLE").toBeDefined();
  await press(page, phone, peek!.x + peek!.w / 2, peek!.y + peek!.h / 2);
  await settle(page);
  const ticker = await waitFor(
    () => hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect"),
    "the log's line in the title bar",
  );
  await press(page, phone, ticker.x + ticker.width / 2, ticker.y + ticker.height / 2);
  await settle(page);
  expect(await hook<boolean>(page, "__mcBoardDebug", "logOpen"), "the log opens while the sheet peeks").toBe(true);
  const log = page.locator("#mc-ui [data-scene=Board] mc-game-log");
  await expect(log.getByText("GAME LOG")).toBeVisible();
  await expect(log.locator(".text .card", { hasText: "Weapons Runner" }).first()).toBeVisible();

  // The banner keeps clear of the log, so BACK is still there to press.
  const back = await sheetRect(page, "peek-back");
  const panel = await hook<Rect | null>(page, "__mcBoardDebug", "logRect");
  expect(back, "the peek banner's BACK").toBeTruthy();
  expect(panel).not.toBeNull();
  expect(overlaps(back!, panel!), "the open log does not cover the banner's BACK").toBe(false);
  const peekName = `killer-instinct-peek-log-${phone ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(peekName) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${peekName}` });

  // Back to the decision: the sheet covers the table again, and the log's panel with it.
  await press(page, phone, back!.x + back!.width / 2, back!.y + back!.height / 2);
  await settle(page);
  await waitFor(
    async () => (await findText(page, "Being turned up as a boost card ·", "ChoiceOverlay"))[0] ?? null,
    "the decision sheet back",
  );
  await expect(log).toBeHidden();
  expect(errors).toEqual([]);
});

/**
 * Issue #1514: under the full decision sheet the log's key and the title bar's log line did nothing, though the line
 * showed the key's glyph. Each now opens the log beside the table, the sheet stepping aside as PEEK AT TABLE does, and
 * shutting the log brings the decision back.
 */
test("the log's key and the title bar's log line open the log while a decision is up", async ({ page }, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=killer-instinct");
  const sheetUp = (): Promise<unknown> =>
    waitFor(
      async () => (await findText(page, "Being turned up as a boost card ·", "ChoiceOverlay"))[0] ?? null,
      "the Killer Instinct decision sheet",
      120_000,
    );
  await sheetUp();
  await settle(page, { quietMs: 600, maxMs: 6000 });
  const logOpen = (): Promise<boolean> => hook<boolean>(page, "__mcBoardDebug", "logOpen");
  const log = page.locator("#mc-ui [data-scene=Board] mc-game-log");

  // The title bar's line, pressed through the sheet's scrim.
  const ticker = await waitFor(
    () => hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect"),
    "the log's line in the title bar",
  );
  // The whole line shows above the sheet (a portrait phone gives it a row of its own): the press is on what is seen.
  const sheetText = await findText(page, "rigger", "ChoiceOverlay");
  expect(sheetText.length, "the sheet's question").toBeGreaterThan(0);
  expect(Math.min(...sheetText.map((m) => m.y)), "the sheet starts below the log line").toBeGreaterThanOrEqual(
    ticker.y + ticker.height,
  );
  await press(page, phone, ticker.x + ticker.width / 2, ticker.y + ticker.height / 2);
  await settle(page);
  expect(await logOpen(), "the log line opens the log over a decision").toBe(true);
  await expect(log.locator(".text .card", { hasText: "Weapons Runner" }).first()).toBeVisible();
  expect(await sheetRect(page, "peek-back"), "the sheet stepped aside to its banner").toBeTruthy();
  const name = `log-over-decision-${phone ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });

  // The line again shuts the log, and the decision is back.
  const open = await hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect");
  await press(page, phone, open!.x + open!.width / 2, open!.y + open!.height / 2);
  await settle(page);
  expect(await logOpen(), "the line shuts the log").toBe(false);
  await sheetUp();
  await expect(log).toBeHidden();

  // The log's CLOSE brings the decision back too.
  const reopen = await hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect");
  await press(page, phone, reopen!.x + reopen!.width / 2, reopen!.y + reopen!.height / 2);
  await settle(page);
  expect(await logOpen()).toBe(true);
  // Pressed where it is, as a player would: its hit area lies over the button.
  const close = await log.getByRole("button", { name: "Close", exact: true }).boundingBox();
  expect(close).not.toBeNull();
  await press(page, phone, close!.x + close!.width / 2, close!.y + close!.height / 2);
  await settle(page);
  expect(await logOpen(), "CLOSE shuts the log").toBe(false);
  await sheetUp();
  await expect(log).toBeHidden();

  // BACK to the decision shuts that log with the peek, so it is not left open under the sheet.
  const again = await hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect");
  await press(page, phone, again!.x + again!.width / 2, again!.y + again!.height / 2);
  await settle(page);
  expect(await logOpen()).toBe(true);
  const back = await sheetRect(page, "peek-back");
  await press(page, phone, back!.x + back!.width / 2, back!.y + back!.height / 2);
  await settle(page);
  await sheetUp();
  expect(await logOpen(), "BACK shuts the log the line opened").toBe(false);

  if (phone) {
    // A table tab picked over the log shows that tab: the sheet stays stepped aside, as it does after PEEK AT TABLE.
    const line = await hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect");
    await press(page, phone, line!.x + line!.width / 2, line!.y + line!.height / 2);
    await settle(page);
    expect(await logOpen()).toBe(true);
    const tab = await waitFor(async () => (await findText(page, "ENEMIES", "Board"))[0] ?? null, "the Enemies tab");
    await press(page, phone, tab.x + tab.w / 2, tab.y + tab.h / 2);
    await settle(page);
    expect(await logOpen(), "the tab shuts the log").toBe(false);
    expect(await sheetRect(page, "peek-back"), "the sheet stays stepped aside for the tab").toBeTruthy();
  }

  if (!phone) {
    // The log's key (Shift+B under the left hand) does the same, both ways.
    await page.keyboard.press("Shift+KeyB");
    await settle(page);
    expect(await logOpen(), "the log's key opens the log over a decision").toBe(true);
    await expect(log.getByText("GAME LOG")).toBeVisible();
    expect(await sheetRect(page, "peek-back")).toBeTruthy();
    await page.keyboard.press("Shift+KeyB");
    await settle(page);
    expect(await logOpen(), "the log's key shuts it").toBe(false);
    await sheetUp();
    await expect(log).toBeHidden();
    // Escape shuts it too, as on the table.
    await page.keyboard.press("Shift+KeyB");
    await settle(page);
    expect(await logOpen()).toBe(true);
    await page.keyboard.press("Escape");
    await settle(page);
    expect(await logOpen(), "Escape shuts the log over a decision").toBe(false);
    await sheetUp();
    // After a manual PEEK AT TABLE, Escape shuts the log the key opened and the peek stays.
    const peekAt = (await findText(page, "PEEK AT TABLE", "ChoiceOverlay"))[0];
    await press(page, phone, peekAt!.x + peekAt!.w / 2, peekAt!.y + peekAt!.h / 2);
    await settle(page);
    await page.keyboard.press("Shift+KeyB");
    await settle(page);
    expect(await logOpen()).toBe(true);
    await page.keyboard.press("Escape");
    await settle(page);
    expect(await logOpen(), "Escape shuts the log after a manual peek").toBe(false);
    expect(await sheetRect(page, "peek-back"), "the manual peek stays").toBeTruthy();
    // A log opened during a manual peek shuts with BACK too.
    await page.keyboard.press("Shift+KeyB");
    await settle(page);
    expect(await logOpen()).toBe(true);
    const manualBack = await sheetRect(page, "peek-back");
    await press(page, phone, manualBack!.x + manualBack!.width / 2, manualBack!.y + manualBack!.height / 2);
    await settle(page);
    await sheetUp();
    expect(await logOpen(), "BACK shuts a log opened during a manual peek").toBe(false);
  }
  if (!phone) {
    // A log the player kept open from the table (open when the decision came up) stays open through PEEK AT TABLE
    // and BACK: only a log opened during the peek shuts with it.
    await page.evaluate(() =>
      (window as unknown as { __mcGame: { scene: { getScene(key: string): { toggleLog(): void } } } }).__mcGame.scene
        .getScene("Board")
        .toggleLog(),
    );
    await settle(page);
    expect(await logOpen()).toBe(true);
    const peekAt = (await findText(page, "PEEK AT TABLE", "ChoiceOverlay"))[0];
    await press(page, phone, peekAt!.x + peekAt!.w / 2, peekAt!.y + peekAt!.h / 2);
    await settle(page);
    const keptBack = await sheetRect(page, "peek-back");
    await press(page, phone, keptBack!.x + keptBack!.width / 2, keptBack!.y + keptBack!.height / 2);
    await settle(page);
    await sheetUp();
    expect(await logOpen(), "BACK leaves a log kept open from the table").toBe(true);
    // The key over that kept log steps the sheet aside to show it; the key again shuts it and the decision is back.
    await page.keyboard.press("Shift+KeyB");
    await settle(page);
    expect(await sheetRect(page, "peek-back"), "the kept log shows beside the table").toBeTruthy();
    expect(await logOpen()).toBe(true);
    await page.keyboard.press("Shift+KeyB");
    await settle(page);
    expect(await logOpen()).toBe(false);
    await sheetUp();
  }
  expect(errors).toEqual([]);
});

/** Issue #1514 on a controller: over a decision View tapped steps the sheet aside, View held opens the log. */
test("a held View opens the log over a decision, and a tap of it is still Peek at table", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "a controller is a desktop matter");
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPad(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=killer-instinct");
  const sheetUp = (): Promise<unknown> =>
    waitFor(
      async () => (await findText(page, "Being turned up as a boost card ·", "ChoiceOverlay"))[0] ?? null,
      "the Killer Instinct decision sheet",
      120_000,
    );
  await sheetUp();
  await settle(page, { quietMs: 600, maxMs: 6000 });
  const logOpen = (): Promise<boolean> => hook<boolean>(page, "__mcBoardDebug", "logOpen");
  await padWake(page);

  // A tap: PEEK AT TABLE, the log left shut.
  await padTap(page, PAD.view);
  await settle(page);
  expect(await sheetRect(page, "peek-back"), "a tap of View peeks").toBeTruthy();
  expect(await logOpen()).toBe(false);
  // A tap again: BACK.
  await padTap(page, PAD.view);
  await settle(page);
  await sheetUp();

  // Back by a doubled A, the clock held so that the second comes at once: it is not the answer.
  await padTap(page, PAD.view);
  await settle(page);
  // Past the half second in which the ring on Back takes no A itself.
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const clock = Date.now;
    const now = clock();
    Date.now = () => now;
    (window as unknown as { __clock: () => number }).__clock = clock;
  });
  await padTap(page, PAD.a);
  await padTap(page, PAD.a);
  await page.evaluate(() => {
    Date.now = (window as unknown as { __clock: () => number }).__clock;
  });
  await settle(page);
  await sheetUp();

  // A hold: the log, beside the table.
  await padHold(page, PAD.view);
  await page.waitForTimeout(700);
  await padRelease(page, PAD.view);
  await settle(page);
  expect(await logOpen(), "a held View opens the log over a decision").toBe(true);
  expect(await sheetRect(page, "peek-back")).toBeTruthy();
  // A is the log's here: it opens the marked card, and answers nothing.
  const opensName = async (): Promise<void> => {
    await padTap(page, PAD.a);
    await expect.poll(() => activeScenes(page), { message: "A opens the marked name" }).toContain("InspectOverlay");
    await padTap(page, PAD.b);
    await expect.poll(() => activeScenes(page)).not.toContain("InspectOverlay");
    await settle(page);
  };
  await opensName();
  // Held again: the log shuts and the decision is back.
  await padHold(page, PAD.view);
  await page.waitForTimeout(700);
  await padRelease(page, PAD.view);
  await settle(page);
  expect(await logOpen(), "a second hold shuts the log").toBe(false);
  await sheetUp();

  // Looked past first, with the ring on Back, and then the log: A is the log's all the same.
  const stop = (): Promise<string | null> => hook<string>(page, "__mcChoiceDebug", "focusKey");
  await padTap(page, PAD.down);
  const moved = await stop();
  expect(moved).not.toBeNull();
  await padTap(page, PAD.view);
  await settle(page);
  expect(await stop()).toBe("peek-back");
  await padHold(page, PAD.view);
  await page.waitForTimeout(700);
  await padRelease(page, PAD.view);
  await settle(page);
  expect(await logOpen()).toBe(true);
  await opensName();
  await padTap(page, PAD.view);
  await settle(page);
  await sheetUp();
  expect(await stop(), "back on the stop the player had moved to").toBe(moved);
  expect(errors).toEqual([]);
});

const activeScenes = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    (
      window as unknown as {
        __mcGame: { scene: { getScenes(active: boolean): { sys: { settings: { key: string } } }[] } };
      }
    ).__mcGame.scene
      .getScenes(true)
      .map((scene) => scene.sys.settings.key),
  );

/** Which of the table log's card names is marked for the controller, by its place among them (-1: none). */
const cuedIndex = (page: Page): Promise<number> =>
  page
    .locator("#mc-ui [data-scene=Board] mc-game-log .text .card")
    .evaluateAll((all) => all.findIndex((link) => link.hasAttribute("data-cued")));

/**
 * Issue #1516: with the log open beside a peeking decision, its card names are stepped and opened as on the table
 * (#1340), by the keyboard, a controller, the mouse and a tap, and the banner's own controls are still reached.
 */
test("the log's card names open from beside a peeking decision", async ({ page }, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  if (!phone) await installPad(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=killer-instinct");
  const sheetUp = (): Promise<unknown> =>
    waitFor(
      async () => (await findText(page, "Being turned up as a boost card ·", "ChoiceOverlay"))[0] ?? null,
      "the Killer Instinct decision sheet",
      120_000,
    );
  await sheetUp();
  await settle(page, { quietMs: 600, maxMs: 6000 });
  const logOpen = (): Promise<boolean> => hook<boolean>(page, "__mcBoardDebug", "logOpen");
  const log = page.locator("#mc-ui [data-scene=Board] mc-game-log");
  const inspectUp = (message: string): Promise<void> =>
    expect.poll(() => activeScenes(page), { message }).toContain("InspectOverlay");
  const shutInspect = async (): Promise<void> => {
    await page.keyboard.press("Escape");
    await settle(page);
    expect(await activeScenes(page)).not.toContain("InspectOverlay");
    // Inspect's Escape is its own: the log and the peek stay.
    expect(await logOpen(), "the log stays open under Inspect's Escape").toBe(true);
    expect(await sheetRect(page, "peek-back")).toBeTruthy();
  };

  // Open the log over the decision with the title bar's line: the sheet steps aside to its banner.
  const ticker = await waitFor(
    () => hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect"),
    "the log's line in the title bar",
  );
  await press(page, phone, ticker.x + ticker.width / 2, ticker.y + ticker.height / 2);
  await settle(page);
  expect(await logOpen()).toBe(true);
  expect(await sheetRect(page, "peek-back")).toBeTruthy();

  // A click or a tap on a card name opens it in Inspect, over the banner.
  const name = log.locator(".text .card", { hasText: "Weapons Runner" }).last();
  await expect(name).toBeVisible();
  // The middle of the name's first line: a name wrapped over two lines has no text at the middle of its whole box.
  const box = await name.evaluate((link) => {
    const first = link.getClientRects()[0]!;
    return { x: first.left + first.width / 2, y: first.top + first.height / 2 };
  });
  await press(page, phone, box.x, box.y);
  await inspectUp("a click or tap on a card name in the log opens Inspect");
  const shot = `log-card-over-decision-inspect-${phone ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(shot) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${shot}` });
  if (phone) {
    await page.keyboard.press("Escape");
    await settle(page);
    expect(errors).toEqual([]);
    return;
  }
  await shutInspect();

  // Opened by a press of the line, the log has no mark: as on the table, a name is marked only for a key or the pad.
  const cued = log.locator(".text .card[data-cued]");
  await expect(cued, "no name is marked for the mouse").toHaveCount(0);

  // The first arrow only shows the mark, on the newest name; it does not also step past it.
  await page.keyboard.press("ArrowLeft");
  await expect(cued, "the first arrow marks a name").toHaveCount(1);
  const marked = await cuedIndex(page);
  await expect(log.locator(".text .card").nth(marked)).toHaveText("Weapons Runner");

  // The keyboard: the Inspect key opens the marked name, Left and Right step the mark, Enter opens it.
  await page.keyboard.press("e");
  await inspectUp("the Inspect key opens the marked name");
  await shutInspect();
  await expect(cued, "one card name is marked beside the decision").toHaveCount(1);
  // The table's own focus legend steps aside: its Inspect would promise a card the log's Inspect does not open.
  expect(await findText(page, "hold to zoom", "Board"), "no table legend over the marked log").toEqual([]);
  const markShot = "log-card-over-decision-marked-desktop.png";
  await page.screenshot({ path: info.outputPath(markShot) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${markShot}` });
  const newest = await cuedIndex(page);
  expect(newest).toBeGreaterThan(0);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => cuedIndex(page), { message: "Left marks the name before" }).toBe(newest - 1);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => cuedIndex(page), { message: "Right marks the next one" }).toBe(newest);
  await page.keyboard.press("Enter");
  await inspectUp("Enter opens the marked name");
  await shutInspect();

  // Past the newest name Right reaches the banner's controls; a step off the banner's edge is back on the log's names.
  const bannerFocus = (): Promise<string | null> =>
    page.evaluate(
      () =>
        (window as unknown as { __mcChoiceDebug?: { focusKey(): string | null } }).__mcChoiceDebug?.focusKey() ?? null,
    );
  await page.keyboard.press("ArrowRight");
  await settle(page);
  expect(await cuedIndex(page), "the mark stays on the newest name").toBe(newest);
  expect(await bannerFocus(), "Right past the newest name focuses a banner control").not.toBeNull();
  // Left across the banner's controls, then off its edge: the focus leaves the banner before the mark moves.
  // Up or Down on the banner keeps its focus: only a sideways step off its edge goes back to the log.
  await page.keyboard.press("ArrowUp");
  await settle(page);
  expect(await bannerFocus(), "Up keeps the banner's focus").not.toBeNull();
  for (let step = 0; step < 4 && (await bannerFocus()) !== null; step++) {
    expect(await cuedIndex(page), "the mark holds while the banner has the focus").toBe(newest);
    await page.keyboard.press("ArrowLeft");
    await settle(page);
  }
  expect(await bannerFocus(), "a step off the banner's edge gives the focus back to the log").toBeNull();
  expect(await cuedIndex(page)).toBe(newest);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => cuedIndex(page), { message: "Left steps the log's names again" }).toBe(newest - 1);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => cuedIndex(page)).toBe(newest);
  await page.keyboard.press("Enter");
  await inspectUp("back on the log, Enter opens the marked name, not a banner control");
  await shutInspect();

  // A controller: Left on the D-pad steps the mark, Y opens it, A opens it.
  await padWake(page);
  await padTap(page, PAD.left);
  await expect.poll(() => cuedIndex(page), { message: "the D-pad's Left marks the name before" }).toBe(newest - 1);
  await padTap(page, PAD.y);
  await inspectUp("Y opens the marked name");
  await shutInspect();
  await padTap(page, PAD.right);
  await expect.poll(() => cuedIndex(page), { message: "the D-pad's Right marks the next one" }).toBe(newest);
  await padTap(page, PAD.a);
  await inspectUp("A opens the marked name");
  await shutInspect();

  // The banner is still the decision's: Escape shuts the log and the decision comes back, unmarked.
  await page.keyboard.press("Escape");
  await settle(page);
  expect(await logOpen()).toBe(false);
  await sheetUp();
  expect(errors).toEqual([]);
});
