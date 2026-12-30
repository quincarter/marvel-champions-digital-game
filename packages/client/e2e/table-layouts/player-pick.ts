/**
 * A question that picks players on a table of loose cards: the hero cards fly out over the table, a tap picks and
 * numbers them, and the held hand's panel sends the answer. No sheet covers the table. Each layout's own specs call
 * these with its way of opening the app.
 */
import { expect, test, type Page } from "@playwright/test";
import { clickText, hasText, settle, trackPageErrors, waitFor } from "../helpers.js";
import { frames, installPad, PAD, padTap, padWake, setButton } from "../pad-e2e-helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import type { Layout } from "./held-pick.js";
import { centre, expectOnScreen, finger } from "./shared.js";

type Size = { readonly width: number; readonly height: number };

/** A question answers no press for its first moment (`INLINE_ARM_MS`), and the cards take theirs to come out. */
const ready = async (page: Page) => {
  await settle(page);
  await page.waitForTimeout(700);
};
const pending = (page: Page) => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");
const decider = (page: Page) => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.playerId ?? null");
const hands = (page: Page) => gameFacts<number[]>(page, "(s) => s.game.players.map((each) => each.hand.length)");

const stop = (page: Page, key: string) =>
  page.evaluate((name) => {
    const hook = window as unknown as { __mcChoiceDebug: { allRects(): [string, Rect | null][] } };
    return hook.__mcChoiceDebug.allRects().find(([each]) => each === name)?.[1] ?? null;
  }, key);
const cardOf = async (page: Page, player: string) =>
  waitFor(() => stop(page, `option:${player}`), `the hero card of ${player}`);
const picked = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcChoiceDebug: { selected(): string[] } }).__mcChoiceDebug.selected());
const focused = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcChoiceDebug: { focusKey(): string | null } }).__mcChoiceDebug.focusKey(),
  );

const press = async (page: Page, key: string) => {
  const at = centre(await waitFor(() => stop(page, key), `the control ${key}`));
  await page.mouse.click(at.x, at.y);
  await settle(page);
};

const shot = async (page: Page, layout: string, name: string) => {
  const { width, height } = page.viewportSize()!;
  if (process.env.SHOT_DIR)
    await page.screenshot({ path: `${process.env.SHOT_DIR}/${layout}-players-${name}-${width}x${height}.png` });
};

/** `order`: Assault on NORAD in the villain phase. `one`: Commander on the hero's own turn. */
async function open(page: Page, pick: "order" | "one", seats: number): Promise<void> {
  await openApp(page, `screen=board&unlock=all&fixture=player-pick&pick=${pick}&seats=${seats}`, { landing: "Board" });
  const kind = pick === "order" ? "orderPlayers" : "choosePlayer";
  await waitFor(async () => (await pending(page)) === kind, "the question", 60_000);
  await waitFor(() => stop(page, "option:p1"), "the hero cards over the table", 60_000);
  await ready(page);
}

const seatIds = (seats: number): string[] => Array.from({ length: seats }, (_, i) => `p${i + 1}`);

/** Every hero card and its View stand on the screen at once, clear of each other and large enough to press. */
async function laidOut(page: Page, seats: number): Promise<void> {
  const cards: Rect[] = [];
  for (const player of seatIds(seats)) {
    const card = await cardOf(page, player);
    expectOnScreen(page, card, `the hero card of ${player}`);
    const view = (await stop(page, `option:view-table:${player}`))!;
    expectOnScreen(page, view, `View table under ${player}`);
    expect(card.width).toBeGreaterThanOrEqual(56);
    cards.push(card);
  }
  cards.forEach((a, i) =>
    cards.slice(i + 1).forEach((b) => {
      const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
      expect(apart, "no card lies on another").toBe(true);
    }),
  );
}

const caption = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcChoiceDebug: { playersCaption(): Rect | null } }).__mcChoiceDebug.playersCaption(),
  );

/** The narration caption, where it shows: on screen and over nothing that is picked, read or pressed. */
async function captionClear(page: Page): Promise<Rect | null> {
  const rect = await caption(page);
  expect(rect, "there is room for the narration caption").not.toBeNull();
  if (!rect) return null;
  expectOnScreen(page, rect, "the narration caption");
  const others = await page.evaluate(() =>
    (window as unknown as { __mcChoiceDebug: { allRects(): [string, Rect | null][] } }).__mcChoiceDebug.allRects(),
  );
  for (const [key, other] of others) {
    if (!other) continue;
    const apart =
      rect.x + rect.width <= other.x ||
      other.x + other.width <= rect.x ||
      rect.y + rect.height <= other.y ||
      other.y + other.height <= rect.y;
    expect(apart, `the caption clears ${key}`).toBe(true);
  }
  return rect;
}

/** Assault on NORAD: numbered as tapped, renumbered on a second tap, sent in that order. */
function orderAt(layout: Layout, seats: number, size: Size) {
  test(`${seats} players are ordered on their hero cards at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await open(page, "order", seats);
    await laidOut(page, seats);
    expect(await hasText(page, `Pick ${seats} players in order`), "what is missing").toBe(true);
    expect(await hasText(page, "resolves Assault on NORAD"), "why it asks").toBe(true);
    expect(await stop(page, "confirm"), "the button waits for the whole order").toBeNull();
    const narration = await captionClear(page);
    await shot(page, layout.name, `order${seats}`);

    const order = seatIds(seats).reverse();
    await press(page, `option:${order[0]}`);
    await press(page, `option:${order[1]}`);
    // A second tap takes it out, and the later numbers move up.
    await press(page, `option:${order[0]}`);
    expect(await picked(page)).toEqual([order[1]]);
    await press(page, `option:${order[1]}`);
    for (const player of order) await press(page, `option:${player}`);
    expect(await picked(page)).toEqual(order);
    expect(await hasText(page, seats > 2 ? ", +" : ", then "), "the button says what it does").toBe(true);
    expect(await captionClear(page), "it stands still through the picking").toEqual(narration);
    await shot(page, layout.name, `order${seats}-picked`);
    await press(page, "confirm");
    await waitFor(async () => (await caption(page)) === null, "the caption gone with the cards");
    // The first in the order is asked first.
    await waitFor(async () => (await pending(page)) === "chooseOption", "the first player's own choice");
    expect(await decider(page)).toBe(order[0]);
    expect(errors).toEqual([]);
  });
}

/** Commander: one player, chosen and sent. */
function oneAt(layout: Layout, seats: number, size: Size) {
  test(`one of ${seats} players is chosen on the hero cards at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await open(page, "one", seats);
    await laidOut(page, seats);
    const before = await hands(page);
    await press(page, "option:p1");
    await press(page, "option:p2");
    expect(await picked(page), "one pick only: the next takes its place").toEqual(["p2"]);
    expect(await hasText(page, "Choose Spider-Man")).toBe(true);
    await captionClear(page);
    await shot(page, layout.name, `one${seats}-picked`);
    await press(page, "confirm");
    await waitFor(async () => (await pending(page)) === null, "the player chosen");
    expect((await hands(page))[1]).toBe(before[1]! + 1);
    expect(errors).toEqual([]);
  });
}

/** What the sheet's View table did: the other seat's table is looked at and the picks are kept. */
function viewAt(layout: Layout, size: Size) {
  test(`a player's table is looked at before choosing at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await open(page, "order", 2);
    await press(page, "option:p2");
    await press(page, "option:view-table:p2");
    await waitFor(() => stop(page, "peek-back"), "the table, with the way back");
    expect(await pending(page), "looking answers nothing").toBe("orderPlayers");
    expect(await gameFacts<string>(page, "(s) => s.peekSeat")).toBe("p2");
    await shot(page, layout.name, "view");
    await press(page, "peek-back");
    await ready(page);
    await cardOf(page, "p1");
    expect(await picked(page)).toEqual(["p2"]);
    expect(errors).toEqual([]);
  });
}

const RETURN = "PlayersPickReturnOverlay";

interface Flights {
  /** Frames a card of the question was seen short of its place, and the cards still short right after a redraw. */
  out: number;
  afterRedraw: number;
  /** Frames a card was seen on its way home. */
  home: number;
  /** Frames the narration caption was on screen with a card on its way out, and with the cards going home. */
  captionOut: number;
  captionHome: number;
}

/**
 * Counts, frame by frame, the cards seen in the air: a flight that never ran counts nothing. With `redraw`, the question
 * is drawn again on the first such frame, as a picture coming in late draws it. Counts too the frames the narration
 * caption was on screen with a card still on its way out, or with the cards flying home.
 */
const watchFlights = (page: Page, redraw = false) =>
  page.addInitScript((again) => {
    const seen = { out: 0, afterRedraw: 0, home: 0, captionOut: 0, captionHome: 0 };
    (window as unknown as { __flights: typeof seen }).__flights = seen;
    let redrawn = false;
    type Drawn = { type: string; name: string; visible: boolean; scale: number };
    const tick = (): void => {
      const manager = (window as unknown as { __mcGame?: { scene?: unknown } }).__mcGame?.scene as
        | { isActive(key: string): boolean; getScene(key: string): { children: { list: Drawn[] }; refresh(): void } }
        | undefined;
      // The caption pops by its scale too: it is no card.
      const moving = (key: string): number =>
        manager?.isActive(key)
          ? manager
              .getScene(key)
              .children.list.filter(
                (c) =>
                  c.type === "Container" && c.name !== "players-caption" && c.visible && Math.abs(c.scale - 1) > 0.01,
              ).length
          : 0;
      const hook = (window as unknown as { __mcChoiceDebug?: { playersCaption(): unknown } }).__mcChoiceDebug;
      const captioned = () => manager?.isActive("ChoiceOverlay") === true && hook?.playersCaption() != null;
      if (manager?.isActive("PlayersPickReturnOverlay") && captioned()) seen.captionHome++;
      if (moving("ChoiceOverlay") > 0) {
        seen.out++;
        if (captioned()) seen.captionOut++;
        if (again && !redrawn) {
          redrawn = true;
          manager!.getScene("ChoiceOverlay").refresh();
          // Counted before the clock moves: a redraw that landed the cards leaves none short of its place.
          seen.afterRedraw = moving("ChoiceOverlay");
        }
      }
      if (moving("PlayersPickReturnOverlay") > 0) seen.home++;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, redraw);
const flights = (page: Page) => page.evaluate(() => (window as unknown as { __flights: Flights }).__flights);
const returning = (page: Page) => page.evaluate((key) => window.__mcGame!.scene.isActive(key), RETURN);

/** How much of each seat's hero card the table is drawing: the parts of it shown, and hidden. */
const tableCards = (page: Page) =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts" as string)) as {
      appSession: () => { store: { state: { game: { players: { identity: { instanceId: string } }[] } } } };
    };
    const board = window.__mcGame!.scene.getScene("Board") as unknown as {
      drawnCard(id: string): { parts: { visible: boolean }[] };
    };
    return appSession().store.state.game.players.map((player) => {
      const { parts } = board.drawnCard(player.identity.instanceId);
      return {
        shown: parts.filter((part) => part.visible).length,
        hidden: parts.filter((part) => !part.visible).length,
      };
    });
  });
const allHome = async (page: Page) =>
  waitFor(
    async () => !(await returning(page)) && (await tableCards(page)).every((card) => card.hidden === 0),
    "every card back on the table",
  );

/** Undo, as the store takes it: back over the last command. */
const undoOne = (page: Page) =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts" as string)) as {
      appSession: () => { store: { state: { commandTrail: unknown[] }; rewindTo(count: number): Promise<boolean> } };
    };
    const { store } = appSession();
    await store.rewindTo(store.state.commandTrail.length - 1);
  });

/** Answers the decision before the pick on the sheet or the table, as a player presses it. */
async function answerOffer(page: Page): Promise<void> {
  await waitFor(async () => {
    const kind = await pending(page);
    return kind !== null && kind !== "choosePlayer";
  }, "the decision before the pick");
  await ready(page);
  // A single Response comes up already picked.
  if ((await picked(page)).length === 0)
    await press(page, `option:${await gameFacts<string>(page, "(s) => s.game.pendingChoice.options[0].optionId")}`);
  await press(page, "confirm");
  await waitFor(async () => (await pending(page)) === "choosePlayer", "the pick of a player");
}

async function openManifold(page: Page): Promise<void> {
  await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=manifold", { landing: "Board" });
  await answerOffer(page);
  await waitFor(() => stop(page, "option:p1"), "the hero cards over the table", 60_000);
  await ready(page);
}

/** Manifold: the pick comes after another decision in one command, is refused once, and is then taken. */
function afterAnotherAt(layout: Layout, size: Size) {
  test.describe("behind another decision", () => {
    test.use({ reducedMotion: "no-preference" });
    refusedOnceAt(layout, size);
  });
}

function refusedOnceAt(layout: Layout, size: Size) {
  test(`a pick behind another decision takes presses, and again after a refusal, at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await openManifold(page);
    await laidOut(page, 2);
    // A key before anything is chosen answers nothing: the last question's ask is gone from the table.
    await page.keyboard.press("Enter");
    await settle(page);
    expect(await pending(page)).toBe("choosePlayer");
    for (const each of await picked(page)) await press(page, `option:${each}`);
    await press(page, "option:p2");
    expect(await picked(page)).toEqual(["p2"]);
    await shot(page, layout.name, "manifold");
    await page.evaluate(async () => {
      const { appSession } = (await import("/src/session.ts" as string)) as {
        appSession: () => { store: { resolveChoice?: unknown } };
      };
      const store = appSession().store as { resolveChoice?: unknown };
      // The next answer is held, then refused, once: the own property goes and the store's own method answers again.
      store.resolveChoice = () =>
        new Promise<boolean>((resolve) => {
          (window as unknown as { __refuse: () => void }).__refuse = () => {
            delete store.resolveChoice;
            resolve(false);
          };
        });
    });
    const confirm = centre((await stop(page, "confirm"))!);
    await page.mouse.click(confirm.x, confirm.y);
    await waitFor(() => returning(page), "the cards waiting for the answer");
    // Longer than the whole flight home, and short of the sheet taking itself for stuck: held, they have not left.
    await page.waitForTimeout(900);
    expect(await returning(page), "held until the answer is taken").toBe(true);
    await page.evaluate(() => (window as unknown as { __refuse: () => void }).__refuse());
    await waitFor(async () => !(await returning(page)), "refused: nothing flies home");
    await ready(page);
    expect(await pending(page), "refused: the question stands").toBe("choosePlayer");
    await press(page, "option:p1");
    expect(await picked(page), "the cards still take a press").toEqual(["p1"]);
    await press(page, "confirm");
    await waitFor(async () => (await pending(page)) !== "choosePlayer", "the pick taken");
    await allHome(page);
    expect(errors).toEqual([]);
  });
}

/** Whether the villain phase's panel holds part of the table. */
const dockUp = (page: Page) =>
  page.evaluate(
    () =>
      (window.__mcGame!.scene.getScene("Board") as unknown as { villainDockRects(): unknown }).villainDockRects() !==
      null,
  );
const seatPeeked = (page: Page) =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts" as string)) as {
      appSession: () => { store: { state: { peekSeat: string | null } } };
    };
    return appSession().store.state.peekSeat;
  });

/** A teammate looked at while the phase still holds the decision: the pick comes up as hero cards all the same. */
function lookedBeforeDueAt(layout: Layout, size: Size) {
  test(`a teammate looked at before the pick is due does not replace it, at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await page.addInitScript(() => {
      const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
      localStorage.setItem("mc-settings", JSON.stringify({ ...settings, villainAutoAdvance: "off" }));
    });
    await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=order&seats=2", { landing: "Board" });
    await waitFor(async () => (await pending(page)) === "orderPlayers", "the question", 60_000);
    await waitFor(
      async () => (await hasText(page, "START VILLAIN PHASE")) || (await hasText(page, "ANSWER")),
      "a gate",
    );
    await page.evaluate(async () => {
      const { appSession } = (await import("/src/session.ts" as string)) as {
        appSession: () => { store: { peekAtSeat(player: string): void } };
      };
      appSession().store.peekAtSeat("p2");
    });
    await settle(page);
    await waitFor(
      async () => {
        if (await stop(page, "option:p1")) return true;
        for (const gate of ["START VILLAIN PHASE", "ANSWER"])
          if (await hasText(page, gate)) await clickText(page, gate);
        return null;
      },
      "the hero cards over the table",
      60_000,
    );
    await ready(page);
    expect(await stop(page, "peek-back"), "no banner in place of the cards").toBeNull();
    expect(await seatPeeked(page)).toBeNull();
    await cardOf(page, "p2");
    expect(errors).toEqual([]);
  });
}

const logOpen = (page: Page) =>
  page.evaluate(() =>
    (window.__mcGame!.scene.getScene("Board") as unknown as { tableLogOpen(): boolean }).tableLogOpen(),
  );
/** The same log in the villain phase's own panel, while the phase has the screen. */
const phaseLogShown = (page: Page) =>
  page.evaluate(() =>
    (window.__mcGame!.scene.getScene("VillainPhaseOverlay") as unknown as { logShown(): boolean }).logShown(),
  );
const toggleLog = async (page: Page, open: boolean, shown: (page: Page) => Promise<boolean>) => {
  await page.keyboard.press("Shift+B");
  await waitFor(async () => (await shown(page)) === open, open ? "the log open" : "the log shut");
  await ready(page);
};

/** The log opened while the villain phase is peeked past: it is shown, and shutting it brings the question back. */
function logOverPeekAt(layout: Layout, size: Size) {
  test(`the log over a peeked pick shows and shuts again, at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=order&seats=2", { landing: "Board" });
    await waitFor(async () => (await pending(page)) === "orderPlayers", "the question", 60_000);
    await waitFor(() => stop(page, "option:p1"), "the hero cards over the table", 60_000);
    await ready(page);
    await clickText(page, "PEEK", { until: async () => (await stop(page, "peek-back")) !== null });
    await waitFor(async () => (await dockUp(page)) === false, "the whole table");
    await toggleLog(page, true, phaseLogShown);
    await waitFor(() => dockUp(page), "the log in the phase's panel");
    await shot(page, layout.name, "peek-log");
    await toggleLog(page, false, phaseLogShown);
    await waitFor(
      async () => (await stop(page, "peek-back")) !== null || (await stop(page, "option:p1")) !== null,
      "the question again, as its banner or its cards",
    );
    if (await stop(page, "peek-back")) await press(page, "peek-back");
    await ready(page);
    await cardOf(page, "p1");
    expect(errors).toEqual([]);
  });
}

/** How far apart two pictures of the screen are: the mean difference of a colour channel, of 255. */
const pictureGap = (page: Page, pictures: readonly Buffer[]) =>
  page.evaluate(
    async (sources) => {
      const [one, two] = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = `data:image/png;base64,${source}`;
          await image.decode();
          const context = Object.assign(document.createElement("canvas"), { width: 96, height: 96 }).getContext("2d")!;
          context.drawImage(image, 0, 0, 96, 96);
          return context.getImageData(0, 0, 96, 96).data;
        }),
      );
      return one!.reduce((sum, value, at) => sum + Math.abs(value - two![at]!), 0) / one!.length;
    },
    pictures.map((picture) => picture.toString("base64")),
  );

/** The phone turned while the log lies over a pick: with the log shut, the cards stand over the table again. */
function turnedUnderLog(layout: Layout) {
  test("a phone turned with the log open over a pick shows the table under the cards after", async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 412, height: 924 });
    await layout.keep(page);
    await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=order&seats=2", { landing: "Board" });
    await waitFor(async () => (await pending(page)) === "orderPlayers", "the question", 60_000);
    await waitFor(() => stop(page, "option:p1"), "the hero cards over the table", 60_000);
    await ready(page);
    await toggleLog(page, true, phaseLogShown);
    await page.setViewportSize({ width: 860, height: 360 });
    await ready(page);
    await toggleLog(page, false, phaseLogShown);
    await cardOf(page, "p1");
    const after = await page.screenshot();
    // Drawn anew at the same size, it is the same picture.
    await page.setViewportSize({ width: 850, height: 360 });
    await ready(page);
    await page.setViewportSize({ width: 860, height: 360 });
    await ready(page);
    expect(await pictureGap(page, [after, await page.screenshot()])).toBeLessThan(2);
    expect(errors).toEqual([]);
  });
}

/** Whether the open log's panel is on the table, not only kept open. */
const logDrawn = (page: Page) =>
  page.evaluate(() =>
    (window.__mcGame!.scene.getScene("Board") as unknown as { tableLogDrawn(): boolean }).tableLogDrawn(),
  );

/** Manifold's pick, asked with the table's log already open and kept by the player: the cards come out over it. */
async function pickOverKeptLog(page: Page): Promise<void> {
  await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=manifold", { landing: "Board" });
  await waitFor(async () => {
    const kind = await pending(page);
    return kind !== null && kind !== "choosePlayer";
  }, "the decision before the pick");
  await ready(page);
  // Opened from the table itself, then the sheet steps aside for it by the log's key: the log is one the player keeps.
  await page.evaluate(() => (window.__mcGame!.scene.getScene("Board") as unknown as { toggleLog(): void }).toggleLog());
  await ready(page);
  await toggleLog(page, true, logOpen);
  await waitFor(() => stop(page, "peek-back"), "the sheet stepped aside");
  await press(page, "peek-back");
  await ready(page);
  expect(await logOpen(page), "kept open from the table").toBe(true);
  await answerOffer(page);
  // The log hides under the cards, as under any sheet: the question does not step aside for it.
  await cardOf(page, "p2");
  await ready(page);
  expect(await stop(page, "peek-back"), "no banner").toBeNull();
  expect(await logDrawn(page), "its panel is off the table under the cards").toBe(false);
  const scheme = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts" as string)) as {
      appSession: () => { store: { state: { game: { mainScheme: { instanceId: string } } } } };
    };
    const board = window.__mcGame!.scene.getScene("Board") as unknown as { drawnCard(id: string): { rect: unknown } };
    return board.drawnCard(appSession().store.state.game.mainScheme.instanceId).rect;
  });
  expect(scheme, "the table is drawn under them").not.toBeNull();
}

/** A log the player keeps open stays theirs through a pick: the cards come out over it, and it is there after. */
function logLeftOpenAt(layout: Layout, size: Size) {
  test.describe("with motion and a log kept open", () => {
    test.use({ reducedMotion: "no-preference" });
    test(`a log kept open hides under the pick and is there after, at ${size.width}x${size.height}`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      const errors = trackPageErrors(page);
      await page.setViewportSize(size);
      await layout.keep(page);
      await pickOverKeptLog(page);
      await press(page, "option:p2");
      // Every frame of the flight home, whether the panel is back already.
      await page.evaluate((flight) => {
        const board = window.__mcGame!.scene.getScene("Board") as unknown as { tableLogDrawn(): boolean };
        const home: boolean[] = [];
        (window as unknown as { __logHome: boolean[] }).__logHome = home;
        const note = (): void => {
          if (window.__mcGame!.scene.isActive(flight)) home.push(board.tableLogDrawn());
          requestAnimationFrame(note);
        };
        note();
      }, RETURN);
      await press(page, "confirm");
      await waitFor(async () => (await pending(page)) !== "choosePlayer", "the pick answered");
      await waitFor(async () => (await logDrawn(page)) && !(await returning(page)), "the log's panel back");
      const home = await page.evaluate(() => (window as unknown as { __logHome: boolean[] }).__logHome);
      expect(home.length, "cards seen flying home").toBeGreaterThan(0);
      expect(home.slice(0, -1), "no panel over the flight").not.toContain(true);
      expect(await logOpen(page), "the player's log is still there").toBe(true);
      expect(errors).toEqual([]);
    });
  });
}

/** An Undo back to the pick leaves a log opened since the pick was answered where it is, and asks on the cards. */
function logAfterUndoAt(layout: Layout, size: Size) {
  test(`a log opened after a pick stays open through an Undo to it, at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await open(page, "one", 2);
    await press(page, "option:p2");
    await press(page, "confirm");
    await waitFor(async () => (await pending(page)) === null, "the player chosen");
    await ready(page);
    await toggleLog(page, true, logOpen);
    await undoOne(page);
    await waitFor(async () => (await pending(page)) === "choosePlayer", "the question again");
    await cardOf(page, "p1");
    await ready(page);
    expect(await stop(page, "peek-back"), "no banner").toBeNull();
    expect(await logOpen(page), "the log is still the player's").toBe(true);
    expect(errors).toEqual([]);
  });
}

/** A kept log shut and opened again while peeked past: BACK brings the cards back, and they stay. */
function logReopenedInPeekAt(layout: Layout, size: Size) {
  test(`a kept log reopened during a peek does not put the pick aside again, at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await pickOverKeptLog(page);
    await clickText(page, "PEEK", { until: async () => (await stop(page, "peek-back")) !== null });
    await ready(page);
    await toggleLog(page, false, logOpen);
    await toggleLog(page, true, logOpen);
    await press(page, "peek-back");
    await ready(page);
    await cardOf(page, "p2");
    expect(await stop(page, "peek-back"), "no banner again").toBeNull();
    expect(await logOpen(page), "the player's log is still there").toBe(true);
    expect(errors).toEqual([]);
  });
}

/** A campaign battle's mission card beside the table is still there after a pick and its flight home. */
function missionCardAt(layout: Layout, size: Size) {
  test.describe("with motion and a mission card", () => {
    test.use({ reducedMotion: "no-preference" });
    test(`the mission card is there after a pick, at ${size.width}x${size.height}`, async ({ page }) => {
      test.setTimeout(180_000);
      const errors = trackPageErrors(page);
      await page.setViewportSize(size);
      await layout.keep(page);
      await page.addInitScript(() => {
        const settings = JSON.parse(localStorage.getItem("mc-settings") ?? '{"version":1}') as object;
        localStorage.setItem("mc-settings", JSON.stringify({ ...settings, missionCard: true }));
      });
      await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=mission", { landing: "Board" });
      // Its buttons are told only while it is drawn: a card open but left off the screen has none.
      const drawn = () =>
        page.evaluate(() => {
          const hook = window as unknown as { __mcBoardDebug?: { missionCard(): { stops: unknown[] } | null } };
          return hook.__mcBoardDebug?.missionCard()?.stops.length ?? 0;
        });
      await waitFor(async () => (await drawn()) > 0, "the mission card", 60_000);
      await page.evaluate(async () => {
        const { appSession } = (await import("/src/session.ts" as string)) as { appSession: () => { store: unknown } };
        const { useCommander } = (await import("/src/store/dev-player-pick-game.ts" as string)) as {
          useCommander: (store: unknown) => Promise<void>;
        };
        await useCommander(appSession().store);
      });
      await cardOf(page, "p2");
      await ready(page);
      await press(page, "option:p2");
      await press(page, "confirm");
      await waitFor(async () => (await pending(page)) === null, "the player chosen");
      await allHome(page);
      await settle(page);
      expect(await drawn(), "the mission card is drawn").toBeGreaterThan(0);
      await expect(page.locator("mc-mission-card")).toBeVisible();
      await shot(page, layout.name, "mission-after");
      expect(errors).toEqual([]);
    });
  });
}

/**
 * In an online room a pick another seat holds is not asked here: the villain phase keeps its panel beside the table,
 * or on the screen with "Show the table beside it" off.
 */
function heldSeatAt(layout: Layout, size: Size, dockTable: boolean) {
  test(`another seat's pick keeps the phase panel, table ${dockTable ? "beside it" : "off"}`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await page.addInitScript((beside) => {
      const settings = JSON.parse(localStorage.getItem("mc-settings") ?? '{"version":1}') as object;
      localStorage.setItem("mc-settings", JSON.stringify({ ...settings, villainDockTable: beside }));
    }, dockTable);
    await open(page, "order", 2);
    // A room in which both heroes are other people's, as the room worker would say it.
    const seatsOf = (mine: boolean) =>
      page.evaluate(async (mine) => {
        const { roomLobbyFixture } = (await import("/src/view/room-lobby-fixture.ts" as string)) as {
          roomLobbyFixture: (as: string, variant: string) => { seats: object[] };
        };
        const { previewRoomState } = (await import("/src/platform/room.ts" as string)) as {
          previewRoomState: (state: object) => void;
        };
        const room = roomLobbyFixture("guest", "decks");
        const seats = ["p1", "p2"].map((player, i) => ({ ...room.seats[0], id: `s${i + 1}`, player, mine }));
        previewRoomState({ ...room, seats });
      }, mine);
    await seatsOf(false);
    await waitFor(
      () => page.evaluate(() => !window.__mcGame!.scene.isActive("ChoiceOverlay")),
      "no question of this device's",
    );
    await ready(page);
    await shot(page, layout.name, `held-seat-${dockTable ? "beside" : "full"}`);
    // Beside the table the panel has its way to hide; with the whole screen, its way past.
    expect(await hasText(page, dockTable ? "HIDE" : "SKIP"), "the phase's panel is up").toBe(true);
    // The seat is taken over here: the question comes, and a phase with the whole screen steps off it.
    await seatsOf(true);
    await waitFor(() => stop(page, "option:p2"), "the hero cards");
    await ready(page);
    if (!dockTable) expect(await hasText(page, "SKIP"), "the phase stepped off").toBe(false);
    if (dockTable) expect(await hasText(page, "HIDE"), "the panel offers no hide over the pick").toBe(false);
    // And given back during a look past the question.
    await clickText(page, "PEEK", { until: async () => (await stop(page, "peek-back")) !== null });
    await seatsOf(false);
    await waitFor(() => page.evaluate(() => !window.__mcGame!.scene.isActive("ChoiceOverlay")), "the question gone");
    await ready(page);
    expect(await hasText(page, dockTable ? "HIDE" : "SKIP"), "the phase's panel is back").toBe(true);
    expect(errors).toEqual([]);
  });
}

/** With no table beside the phase ("Show the table beside it" off), the phase steps off it for the pick. */
function fullPhaseAt(layout: Layout, size: Size) {
  test.describe("with motion and the phase full screen", () => {
    test.use({ reducedMotion: "no-preference" });
    test(`the table is in view under the pick, at ${size.width}x${size.height}`, async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await page.setViewportSize(size);
      await layout.keep(page);
      await page.addInitScript(() => {
        const settings = JSON.parse(localStorage.getItem("mc-settings") ?? '{"version":1}') as object;
        localStorage.setItem("mc-settings", JSON.stringify({ ...settings, villainDockTable: false }));
      });
      await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=order&seats=2", { landing: "Board" });
      await waitFor(async () => (await pending(page)) === "orderPlayers", "the question", 60_000);
      await watchTable(page);
      await cardOf(page, "p1");
      await ready(page);
      await press(page, "option:p2");
      await press(page, "option:p1");
      await press(page, "confirm");
      await waitFor(async () => (await watched(page)).some((each) => each.cards === "home"), "the flight home");
      await waitFor(async () => !(await returning(page)), "the cards home");
      const samples = (await watched(page)).filter((each) => each.cards !== null);
      expect(samples.some((each) => each.cards === "landed")).toBe(true);
      expect(Math.max(...samples.map((each) => each.phase)), "nothing of the phase under the cards").toBe(0);
      expect(errors).toEqual([]);
    });
  });
}

interface Still {
  /** The cards lie in their places over the table, or fly home. */
  readonly cards: "landed" | "home" | null;
  readonly scheme: string;
  readonly panel: string;
  /** The cards flying home are drawn over the sheet and the phase's panel. */
  readonly onTop: boolean;
  /** How many things the villain phase is showing. */
  readonly phase: number;
}

/** Notes, every frame from now on, where the main scheme and the phase's panel are and what the hero cards do. */
const watchTable = (page: Page) =>
  page.evaluate(async (flight) => {
    const { appSession } = (await import("/src/session.ts" as string)) as {
      appSession: () => { store: { state: { game: { mainScheme: { instanceId: string } } } } };
    };
    const game = window.__mcGame!;
    const board = game.scene.getScene("Board") as unknown as {
      drawnCard(id: string): { rect: Rect | null };
      villainDockRects(): { panel: Rect | null } | null;
    };
    const words = (rect: Rect | null | undefined) =>
      rect ? [rect.x, rect.y, rect.width, rect.height].map(Math.round).join(",") : "";
    const samples: Still[] = [];
    (window as unknown as { __still: Still[] }).__still = samples;
    const note = () => {
      const home = game.scene.isActive(flight);
      const hook = (window as unknown as { __mcChoiceDebug?: { playersLanded(): boolean } }).__mcChoiceDebug;
      const landed = game.scene.isActive("ChoiceOverlay") && hook?.playersLanded() === true;
      const phase = game.scene.isActive("VillainPhaseOverlay")
        ? (game.scene.getScene("VillainPhaseOverlay") as unknown as { children: { list: { visible: boolean }[] } })
        : null;
      samples.push({
        phase: phase?.children.list.filter((each) => each.visible).length ?? 0,
        cards: home ? "home" : landed ? "landed" : null,
        scheme: words(board.drawnCard(appSession().store.state.game.mainScheme.instanceId).rect),
        panel: words(board.villainDockRects()?.panel),
        onTop:
          !home ||
          ["ChoiceOverlay", "VillainPhaseOverlay"].every(
            (key) => !game.scene.isActive(key) || game.scene.getIndex(key) < game.scene.getIndex(flight),
          ),
      });
      requestAnimationFrame(note);
    };
    note();
  }, RETURN);
const watched = (page: Page) => page.evaluate(() => (window as unknown as { __still: Still[] }).__still);

/** Nothing under the hero cards moves while they are picked from and fly home, and they stay whole as they fly. */
function stillTableAt(layout: Layout, size: Size) {
  test(`the table keeps still under the pick and the flight home, at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=order&seats=2", { landing: "Board" });
    await waitFor(async () => (await pending(page)) === "orderPlayers", "the question", 60_000);
    await watchTable(page);
    await waitFor(() => stop(page, "option:p1"), "the hero cards over the table", 60_000);
    await ready(page);
    // The phase's panel as it stood when the question was asked, before the cards came out.
    const before = (await watched(page)).find((each) => each.panel !== "")!;
    await press(page, "option:p2");
    await press(page, "option:p1");
    await press(page, "confirm");
    await waitFor(async () => (await watched(page)).some((each) => each.cards === "home"), "the flight home");
    await waitFor(async () => !(await returning(page)), "the cards home");
    const samples = (await watched(page)).filter((each) => each.cards !== null);
    expect(samples.some((each) => each.cards === "landed")).toBe(true);
    expect([...new Set(samples.map((each) => each.scheme))], "one place for the scheme").toHaveLength(1);
    expect([...new Set(samples.map((each) => each.panel))], "one height for the panel").toEqual([before.panel]);
    expect(samples.every((each) => each.onTop)).toBe(true);
    expect(errors).toEqual([]);
  });
}

/** Outside a villain phase the turn's own arrangement stays. */
function stillTurnAt(layout: Layout, size: Size) {
  test(`a turn's table keeps still under the pick, at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=manifold", { landing: "Board" });
    await waitFor(async () => {
      const kind = await pending(page);
      return kind !== null && kind !== "choosePlayer";
    }, "the decision before the pick");
    await ready(page);
    await watchTable(page);
    const before = (await watched(page))[0]!;
    await answerOffer(page);
    await cardOf(page, "p2");
    await ready(page);
    await captionClear(page);
    expect(await hasText(page, "Choose a player"), "what to do").toBe(true);
    expect(await hasText(page, "Meanwhile"), "not on your own turn").toBe(false);
    await shot(page, layout.name, "turn-caption");
    await press(page, "option:p2");
    await press(page, "confirm");
    await waitFor(async () => (await watched(page)).some((each) => each.cards === "home"), "the flight home");
    await waitFor(async () => !(await returning(page)), "the cards home");
    const samples = (await watched(page)).filter((each) => each.cards !== null);
    expect([...new Set(samples.map((each) => each.scheme))]).toEqual([before.scheme]);
    expect(samples.every((each) => each.onTop)).toBe(true);
    expect(errors).toEqual([]);
  });
}

/** Neither the phase's EXPAND nor its HIDE stands beside the pick; the peek is the panel's. */
function phaseControlsAt(layout: Layout, size: Size, auto: "on" | "off") {
  test(`the phase offers no expand or hide over the pick, auto-advance ${auto}, at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await layout.keep(page);
    await page.addInitScript((villainAutoAdvance) => {
      const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
      localStorage.setItem("mc-settings", JSON.stringify({ ...settings, villainAutoAdvance }));
    }, auto);
    await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=order&seats=2", { landing: "Board" });
    await waitFor(async () => (await pending(page)) === "orderPlayers", "the question", 60_000);
    // With Auto off the phase holds the decision behind ANSWER first.
    await waitFor(
      async () => {
        if (await stop(page, "option:p1")) return true;
        for (const gate of ["START VILLAIN PHASE", "ANSWER"])
          if (await hasText(page, gate)) await clickText(page, gate);
        return null;
      },
      "the hero cards over the table",
      60_000,
    );
    await ready(page);
    const phase = () =>
      page.evaluate(() => {
        const debug = (
          window as unknown as {
            __mcVillainPhaseDebug?: { expandRect?(): Rect | null; tuckRect?(): Rect | null };
          }
        ).__mcVillainPhaseDebug;
        return [debug?.expandRect?.() ?? null, debug?.tuckRect?.() ?? null];
      });
    expect(await phase()).toEqual([null, null]);
    // The phase's expand keys do nothing.
    for (const key of ["f", "Semicolon"]) await page.keyboard.press(key);
    await settle(page);
    await cardOf(page, "p1");
    expect(await pending(page)).toBe("orderPlayers");
    // The panel's peek shows the table and comes back.
    await clickText(page, "PEEK", { until: async () => (await stop(page, "peek-back")) !== null });
    await ready(page);
    await waitFor(async () => (await dockUp(page)) === false, "the whole table, with no panel over it");
    await shot(page, layout.name, "peek");
    await press(page, "peek-back");
    await ready(page);
    await cardOf(page, "p1");
    expect(await dockUp(page), "the phase's panel is back with the question").toBe(true);
    await press(page, "option:view-table:p2");
    await waitFor(async () => (await stop(page, "peek-back")) !== null, "the look at a teammate");
    await ready(page);
    expect(await seatPeeked(page), "the teammate stays in view").toBe("p2");
    await press(page, "peek-back");
    await ready(page);
    await cardOf(page, "p1");
    expect(await seatPeeked(page)).toBeNull();
    expect(errors).toEqual([]);
  });
}

/**
 * Presses a pad button from inside the page on the first frame a flight is under way, and says how many milliseconds
 * the flight then had left: left alone, four cards take well over half a second.
 */
const padIntoFlight = (page: Page, button: number, flight: "out" | "home") =>
  page.evaluate(
    ([index, which, home]) =>
      new Promise<number>((resolve) => {
        const pad = (window as unknown as { __fakePad: { buttons: unknown[] } }).__fakePad;
        const flying = (): boolean => {
          const { scene } = window.__mcGame!;
          if (which === "home") return scene.isActive(home);
          if (!scene.isActive("ChoiceOverlay")) return false;
          const list = scene.getScene("ChoiceOverlay").children.list as unknown as {
            type: string;
            name: string;
            visible: boolean;
            scale: number;
          }[];
          return list.some(
            (each) =>
              each.type === "Container" && each.name !== "players-caption" && each.visible && each.scale < 0.999,
          );
        };
        let pressedAt: number | null = null;
        const tick = (now: number): void => {
          if (pressedAt === null && flying()) {
            pressedAt = now;
            pad.buttons[index as number] = { pressed: true, touched: true, value: 1 };
          } else if (pressedAt !== null && !flying()) return resolve(now - pressedAt);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    [button, flight, RETURN] as const,
  );
/** Under this a flight was cut short. */
const CUT_SHORT_MS = 300;

function flightInputTests(layout: Layout): void {
  test.describe("with motion", () => {
    test.use({ reducedMotion: "no-preference" });

    test("a pad press lands the cards on their way out", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await installPad(page);
      await layout.keep(page);
      await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=one&seats=4", { landing: "Board" });
      expect(await padIntoFlight(page, PAD.lb, "out")).toBeLessThan(CUT_SHORT_MS);
      expect(errors).toEqual([]);
    });

    test("the A held from Confirm leaves the flight home alone, and the next pad press ends it", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await installPad(page);
      await layout.keep(page);
      await open(page, "one", 4);
      await padWake(page);
      const choose = async () => {
        for (const each of await picked(page)) await press(page, `option:${each}`);
        await press(page, "option:p2");
      };
      // A first flight, so the scene that flies them knows the pad already: the case a held button reads as a press.
      await choose();
      await press(page, "confirm");
      await waitFor(async () => (await pending(page)) === null, "the player chosen");
      await allHome(page);
      await undoOne(page);
      await waitFor(async () => (await pending(page)) === "choosePlayer", "the question again");
      await cardOf(page, "p1");
      await ready(page);
      await choose();
      await setButton(page, PAD.a, true);
      await waitFor(() => returning(page), "the flight home");
      await frames(page, 12);
      expect(await returning(page), "A still down: the cards fly on").toBe(true);
      expect(await padIntoFlight(page, PAD.lb, "home")).toBeLessThan(CUT_SHORT_MS);
      await setButton(page, PAD.a, false);
      await setButton(page, PAD.lb, false);
      expect(errors).toEqual([]);
    });

    test("cards still waiting to set off take no key and show no ring", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await layout.keep(page);
      await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=manifold", { landing: "Board" });
      // A phase band that never clears holds them at their places for as long as they wait for one.
      await page.evaluate(() => {
        const board = window.__mcGame!.scene.getScene("Board") as unknown as { phaseBandShowing(): boolean };
        board.phaseBandShowing = () => true;
      });
      await answerOffer(page);
      await waitFor(() => stop(page, "option:p1"), "the question drawn");
      const ring = () =>
        page.evaluate(() =>
          (window as unknown as { __mcChoiceDebug: { ringShown(): boolean } }).__mcChoiceDebug.ringShown(),
        );
      for (const key of ["Tab", "ArrowRight"]) await page.keyboard.press(key);
      await frames(page, 4);
      expect(await focused(page), "nothing takes the focus").toBeNull();
      expect(await ring()).toBe(false);
      expect(await caption(page), "no caption either").toBeNull();
      await waitFor(async () => (await caption(page)) !== null, "the cards landed", 30_000);
      await page.keyboard.press("Tab");
      await waitFor(ring, "the ring once they are out");
      expect(errors).toEqual([]);
    });
  });
}

/** Back out of the pick, reached and pressed without the pointer. */
function backOutTests(layout: Layout): void {
  const backedOut = async (page: Page) =>
    waitFor(async () => (await pending(page)) !== "choosePlayer", "the play taken back");

  test("Back out of a pick is reached by Tab and pressed by Enter", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await layout.keep(page);
    await openManifold(page);
    for (let i = 0; i < 12 && (await focused(page)) !== "option:back-out"; i++) await page.keyboard.press("Tab");
    expect(await focused(page)).toBe("option:back-out");
    await page.keyboard.press("Enter");
    await backedOut(page);
    expect(errors).toEqual([]);
  });

  test("Back out of a pick is reached and pressed with a controller", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await installPad(page);
    await layout.keep(page);
    await openManifold(page);
    await padWake(page);
    for (let i = 0; i < 12 && (await focused(page)) !== "option:back-out"; i++) {
      await padTap(page, i < 6 ? PAD.down : PAD.right);
    }
    expect(await focused(page)).toBe("option:back-out");
    await padTap(page, PAD.a);
    await backedOut(page);
    expect(errors).toEqual([]);
  });
}

export function playerPickTests(layout: Layout): void {
  orderAt(layout, 2, { width: 1440, height: 900 });
  test.describe("with motion", () => {
    test.use({ reducedMotion: "no-preference" });
    stillTableAt(layout, { width: 1440, height: 900 });
    stillTurnAt(layout, { width: 1440, height: 900 });
  });
  orderAt(layout, 4, { width: 1024, height: 768 });
  orderAt(layout, 4, { width: 768, height: 1024 });
  oneAt(layout, 2, { width: 1440, height: 900 });
  viewAt(layout, { width: 1440, height: 900 });

  test("the players are ordered and sent with the keys", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await layout.keep(page);
    await open(page, "order", 2);
    const tabTo = async (key: string) => {
      for (let i = 0; i < 12 && (await focused(page)) !== key; i++) await page.keyboard.press("Tab");
      expect(await focused(page)).toBe(key);
    };
    await tabTo("option:view-table:p2");
    for (const player of ["p2", "p1"]) {
      await tabTo(`option:${player}`);
      await page.keyboard.press("Enter");
      await settle(page);
    }
    expect(await picked(page)).toEqual(["p2", "p1"]);
    await tabTo("confirm");
    await page.keyboard.press("Enter");
    await waitFor(async () => (await pending(page)) === "chooseOption", "the order sent");
    expect(await decider(page)).toBe("p2");
    expect(errors).toEqual([]);
  });

  test("a player is chosen and sent with a controller", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await installPad(page);
    await layout.keep(page);
    await open(page, "one", 2);
    await padWake(page);
    await padTap(page, PAD.right);
    await settle(page);
    const first = await focused(page);
    expect(first, "the ring lands on a hero card").toMatch(/^option:p[12]$/);
    await padTap(page, PAD.a);
    await waitFor(async () => (await picked(page)).length === 1, "the card picked");
    await padTap(page, PAD.start);
    await waitFor(async () => (await pending(page)) === null, "the player chosen");
    expect(errors).toEqual([]);
  });

  logOverPeekAt(layout, { width: 1440, height: 900 });
  logLeftOpenAt(layout, { width: 1440, height: 900 });
  logAfterUndoAt(layout, { width: 1440, height: 900 });
  missionCardAt(layout, { width: 1440, height: 900 });
  heldSeatAt(layout, { width: 1440, height: 900 }, true);
  heldSeatAt(layout, { width: 1440, height: 900 }, false);
  flightInputTests(layout);
  backOutTests(layout);
  fullPhaseAt(layout, { width: 1440, height: 900 });
  lookedBeforeDueAt(layout, { width: 1440, height: 900 });
  afterAnotherAt(layout, { width: 1440, height: 900 });
  phaseControlsAt(layout, { width: 1440, height: 900 }, "on");
  phaseControlsAt(layout, { width: 1024, height: 768 }, "off");

  test.describe("with motion", () => {
    test.use({ reducedMotion: "no-preference" });

    test("the cards fly out, through a redraw, and home, and the table draws none of them meanwhile", async ({
      page,
    }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await layout.keep(page);
      await watchFlights(page, true);
      await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=one&seats=4", { landing: "Board" });
      await waitFor(() => stop(page, "option:p4"), "the hero cards", 60_000);
      await ready(page);
      const seen = await flights(page);
      expect(seen.out, "they flew").toBeGreaterThan(0);
      expect(seen.captionOut, "no caption while a card is on its way").toBe(0);
      expect(await captionClear(page), "the caption stands once they have landed").not.toBeNull();
      expect(seen.afterRedraw, "a redraw did not land them").toBeGreaterThan(0);
      const out = await tableCards(page);
      expect(out[0]!.hidden, "the asker's card has left the table").toBeGreaterThan(0);
      expect(out.every((card) => card.shown === 0)).toBe(true);
      await press(page, "option:p2");
      await press(page, "confirm");
      await waitFor(async () => (await pending(page)) === null, "the player chosen");
      await waitFor(async () => (await flights(page)).home > 0, "cards seen flying home");
      await allHome(page);
      expect((await flights(page)).captionHome, "the caption left before the cards set off").toBe(0);
      expect(errors).toEqual([]);
    });

    test("a press during the flight lands the cards and picks", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await layout.keep(page);
      await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=one&seats=4", { landing: "Board" });
      const card = centre(await waitFor(() => stop(page, "option:p4"), "the hero card", 60_000));
      /** How many of the question's cards are still short of their places. */
      const flying = () =>
        page.evaluate(
          () =>
            (
              window.__mcGame!.scene.getScene("ChoiceOverlay").children.list as unknown as {
                type: string;
                name: string;
                visible: boolean;
                scale: number;
              }[]
            ).filter(
              (each) =>
                each.type === "Container" && each.name !== "players-caption" && each.visible && each.scale < 0.999,
            ).length,
        );
      // Past the moment a new question takes no press (`INLINE_ARM_MS`), with the last card still on its way.
      await page.waitForTimeout(520);
      await page.mouse.click(card.x, card.y);
      await waitFor(async () => (await picked(page)).length === 1, "the press picked the card");
      expect(await flying(), "the press landed the cards").toBe(0);
      expect(errors).toEqual([]);
    });

    test("an Undo while the cards fly home stops them, and the next pick is asked and taken", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await layout.keep(page);
      await open(page, "one", 2);
      await press(page, "option:p2");
      const confirm = centre((await stop(page, "confirm"))!);
      await page.mouse.click(confirm.x, confirm.y);
      await waitFor(async () => (await pending(page)) === null, "the player chosen");
      await undoOne(page);
      await waitFor(async () => (await pending(page)) === "choosePlayer", "the question again");
      await waitFor(async () => !(await returning(page)), "the flight home stopped");
      await ready(page);
      await laidOut(page, 2);
      expect((await tableCards(page))[0]!.shown, "no second copy on the table").toBe(0);
      // Whatever the sheet still holds of the last answer is taken out first.
      for (const each of await picked(page)) await press(page, `option:${each}`);
      await press(page, "option:p1");
      await press(page, "confirm");
      await waitFor(async () => (await pending(page)) === null, "the second pick taken");
      await allHome(page);
      expect(errors).toEqual([]);
    });
  });
}

export function playerPickPhoneTests(layout: Layout): void {
  orderAt(layout, 4, { width: 375, height: 667 });
  orderAt(layout, 4, { width: 412, height: 720 });
  orderAt(layout, 4, { width: 667, height: 375 });
  orderAt(layout, 2, { width: 412, height: 924 });
  test.describe("with motion", () => {
    test.use({ reducedMotion: "no-preference" });
    stillTableAt(layout, { width: 412, height: 924 });
    stillTurnAt(layout, { width: 412, height: 924 });
  });
  oneAt(layout, 4, { width: 375, height: 667 });
  viewAt(layout, { width: 375, height: 667 });

  test("a pick asked on the table leaves nothing of itself for the pick of a player", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    // A phone's table asks for a card in play itself, one press the whole answer.
    await page.setViewportSize({ width: 375, height: 667 });
    await layout.keep(page);
    await open(page, "one", 2);
    /** Puts a pick of a card in play in the question's place, as the table asks one, or puts the question back. */
    const stage = (staged: boolean) =>
      page.evaluate(async (on) => {
        const { appSession } = (await import("/src/session.ts" as string)) as {
          appSession: () => {
            store: {
              state: {
                game: {
                  pendingChoice: { playerId: string };
                  players: { playerId: string; identity: { instanceId: string } }[];
                };
              };
            };
          };
        };
        const { game } = appSession().store.state;
        const kept = window as unknown as { __asked?: typeof game.pendingChoice };
        if (on) {
          kept.__asked = game.pendingChoice;
          game.pendingChoice = {
            ...game.pendingChoice,
            choiceId: "staged",
            prompt: { kind: "chooseTarget", slot: "staged", purpose: "choose" },
            ordered: false,
            minSelections: 1,
            maxSelections: 1,
            options: game.players.map(({ identity: { instanceId } }) => ({
              optionId: instanceId,
              ref: { kind: "card", instanceId },
              label: instanceId,
            })),
          } as typeof game.pendingChoice;
        } else game.pendingChoice = kept.__asked!;
        (window.__mcGame!.scene.getScene("ChoiceOverlay") as unknown as { refresh(): void }).refresh();
      }, staged);
    await stage(true);
    await waitFor(async () => (await stop(page, "option:p1")) === null, "the pick asked on the table");
    await ready(page);
    await stage(false);
    await waitFor(() => stop(page, "option:p1"), "the hero cards again");
    await ready(page);
    for (let i = 0; i < 12 && (await focused(page)) !== "option:p1"; i++) await page.keyboard.press("Tab");
    expect(await focused(page)).toBe("option:p1");
    await page.keyboard.press("Enter");
    await ready(page);
    expect(await pending(page), "Enter picks and answers nothing").toBe("choosePlayer");
    expect(await picked(page)).toEqual(["p1"]);
    expect(errors).toEqual([]);
  });

  logOverPeekAt(layout, { width: 412, height: 924 });
  turnedUnderLog(layout);
  logReopenedInPeekAt(layout, { width: 412, height: 924 });
  logLeftOpenAt(layout, { width: 412, height: 924 });
  fullPhaseAt(layout, { width: 412, height: 924 });
  lookedBeforeDueAt(layout, { width: 667, height: 375 });
  afterAnotherAt(layout, { width: 375, height: 667 });
  phaseControlsAt(layout, { width: 412, height: 924 }, "on");

  test.describe("turned mid-flight", () => {
    test.use({ reducedMotion: "no-preference" });

    test("the screen turns while the cards are on their way, and they land in the new places", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await page.setViewportSize({ width: 375, height: 667 });
      await layout.keep(page);
      await watchFlights(page);
      await openApp(page, "screen=board&unlock=all&fixture=player-pick&pick=one&seats=4", { landing: "Board" });
      await waitFor(async () => (await flights(page))?.out > 0, "a card in the air", 60_000);
      await page.setViewportSize({ width: 667, height: 375 });
      await ready(page);
      await laidOut(page, 4);
      expect((await tableCards(page)).every((card) => card.shown === 0)).toBe(true);
      await press(page, "option:p3");
      await press(page, "confirm");
      await waitFor(async () => (await pending(page)) === null, "the player chosen");
      await allHome(page);
      expect(errors).toEqual([]);
    });
  });

  test("a swipe across the hero cards picks nothing and a tap picks", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 375, height: 667 });
    await layout.keep(page);
    await open(page, "one", 4);
    const { swipe, tap } = await finger(page);
    // Lifted over another card, and over View table.
    await swipe(centre(await cardOf(page, "p1")), centre(await cardOf(page, "p4")), 16);
    await swipe(centre(await cardOf(page, "p3")), centre((await stop(page, "option:view-table:p3"))!), 16);
    await ready(page);
    expect(await picked(page)).toEqual([]);
    expect(await stop(page, "peek-back"), "no table was looked at").toBeNull();
    await tap(centre(await cardOf(page, "p3")));
    await waitFor(async () => (await picked(page)).length === 1, "the card picked");
    expect(errors).toEqual([]);
  });

  test.describe("in Spanish", () => {
    test.use({ locale: "es-ES" });

    test("the question is asked in Spanish", async ({ page }) => {
      test.setTimeout(150_000);
      await page.setViewportSize({ width: 412, height: 924 });
      await layout.keep(page);
      await open(page, "order", 2);
      expect(await hasText(page, "Elige 2 jugadores en orden")).toBe(true);
      await press(page, "option:p2");
      await press(page, "option:p1");
      expect(await hasText(page, "luego")).toBe(true);
      expect(await hasText(page, "Mientras tanto")).toBe(true);
      expect(await hasText(page, "Elige el orden en que ocurre esto")).toBe(true);
      await shot(page, layout.name, "es");
    });
  });
}
