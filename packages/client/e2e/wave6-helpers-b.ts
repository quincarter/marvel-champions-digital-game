import type { Page } from "@playwright/test";
import {
  type TextMatch,
  activeScenes,
  clickFocus,
  clickHandCard,
  clickText,
  findText,
  focusRect,
  handInstanceFor,
  installPageHelpers,
  pressAt,
  settle,
  waitFor,
  waitForTitleDrawn,
} from "./helpers.js";
import { routeStops } from "./wave6-helpers-a.js";

/**
 * Shared driving code for the wave 6 e2e specs (`teamup`, `how-to-play`, `mojo-setup`, `deck-import`,
 * `wave6-misc`). Imports from `helpers.ts` and never changes it. Same rules as the guided-mode suite: real pointer
 * events, state read back only through the dev `__mc*Debug` hooks and the text on screen, fixed seeds.
 */

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Guide off and the chooser marked seen, set before the app's own script runs and only when nothing is saved yet (so a
 * reload keeps what the app wrote). Without it the first-run tip toasts sit over the table and cover the rings.
 */
export async function quietGuide(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (!localStorage.getItem("mc-guide")) {
      localStorage.setItem("mc-guide", JSON.stringify({ version: 1, level: "off", chooserSeen: true }));
    }
  });
}

/**
 * Opens the app and waits for `landing` (Title by default; a `?screen=` dev jump lands elsewhere). `query` is the URL
 * query without the `?` (for example `unlock=all`).
 */
export async function openApp(
  page: Page,
  query = "unlock=all",
  options: { quiet?: boolean; landing?: string } = {},
): Promise<void> {
  await installPageHelpers(page);
  if (options.quiet !== false) await quietGuide(page);
  await page.goto(query ? `/?${query}` : "/");
  const landing = options.landing ?? "Title";
  await waitFor(
    async () => ((await activeScenes(page)).includes(landing) ? true : null),
    `boot lands on ${landing}`,
    30000,
  );
  // The Title scene is active before its page has drawn the menu (#1154).
  if (landing === "Title") await waitForTitleDrawn(page);
}

/**
 * Starts a real game through the store (the same `store.start` call Table setup makes) and jumps to the Board, the
 * way the `?screen=board` dev jump does. Returns once the Board is up. The mulligan sheet, if any, is left open.
 */
export async function startGame(
  page: Page,
  config: { scenarioId: string; decks: readonly string[]; seed: number; difficulty?: string },
): Promise<void> {
  await page.evaluate(async (c) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { start: (cfg: unknown) => Promise<void> } };
    };
    await appSession().store.start({
      scenarioId: c.scenarioId,
      difficulty: c.difficulty ?? "standard",
      players: c.decks.map((starterDeckId) => ({ starterDeckId })),
      seed: c.seed,
    });
    const game = (
      window as unknown as {
        __mcGame: {
          scene: {
            getScenes: (a: boolean) => { sys: { settings: { key: string } } }[];
            stop: (k: string) => void;
            start: (k: string) => void;
          };
        };
      }
    ).__mcGame;
    for (const s of game.scene.getScenes(true)) game.scene.stop(s.sys.settings.key);
    game.scene.start("Board");
  }, config);
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 20000);
  await settle(page);
}

/** True while the game is still in setup, which includes the mulligans (the engine's phase, not what is on screen). */
async function inSetup(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game?: { step: { phase: string } } } } };
    };
    return appSession().store.state.game?.step.phase === "setup";
  });
}

/**
 * Declines every mulligan sheet (one per seat) by real clicks on "Decline", until the game leaves setup. It waits on
 * the engine's phase, not on a sheet being drawn: on a slow runner a seat's sheet is a moment behind the last one's
 * answer, and "no sheet on screen" is then not "no mulligans left". A game that stays in setup with no sheet for
 * `idleMs` has none to decline (some other setup step is pending) and is left to the caller.
 */
/** `decline`: the sheet's Decline button in the game's language ("Rechazar" in a Spanish game, #1579). */
export async function declineMulligans(page: Page, decline = "Decline"): Promise<void> {
  // The sheet, or on a phone's table of loose cards the hand itself, whose box the Board draws.
  const askedBy = async (): Promise<string | null> => {
    if (!(await activeScenes(page)).includes("ChoiceOverlay")) return null;
    if ((await findText(page, "Mulligan", "ChoiceOverlay")).length > 0) return "ChoiceOverlay";
    return (await findText(page, decline, "Board")).length > 0 ? "Board" : null;
  };
  const idleMs = 20_000;
  let lastSheet = Date.now();
  while (await inSetup(page)) {
    const sceneKey = await askedBy();
    if (!sceneKey) {
      if (Date.now() - lastSheet > idleMs) return;
      await new Promise((r) => setTimeout(r, 200));
      continue;
    }
    lastSheet = Date.now();
    await settle(page);
    try {
      await clickText(page, decline, { sceneKey, timeoutMs: 6000 });
    } catch (error) {
      // The sheet answered the previous press and left while this one looked for its button.
      if (await askedBy()) throw error;
    }
    await settle(page);
  }
}

/** Text that is really showing, Phaser's and the Lit panels': the shared `findText` also matches hidden Phaser ones (a hover label, say). */
export async function findVisibleText(page: Page, substr: string, sceneKey?: string): Promise<TextMatch[]> {
  return page.evaluate(
    ({ substr, sceneKey }) => {
      const game = (window as unknown as { __mcGame?: { scene: { scenes: unknown[] } } }).__mcGame;
      type Obj = {
        type?: string;
        text?: unknown;
        visible?: boolean;
        alpha?: number;
        list?: Obj[];
        getBounds?: () => { x: number; y: number; width: number; height: number };
      };
      const out: TextMatch[] = [];
      const scenes = (game?.scene.scenes ?? []) as {
        sys: { isActive: () => boolean; settings: { key: string } };
        children: { list: Obj[] };
      }[];
      for (const scene of scenes) {
        if (!scene.sys.isActive() || (sceneKey && scene.sys.settings.key !== sceneKey)) continue;
        const walk = (o: Obj, shown: boolean): void => {
          const visible = shown && o.visible !== false && (o.alpha ?? 1) > 0;
          if (
            o.type === "Text" &&
            visible &&
            typeof o.text === "string" &&
            o.text.toLowerCase().includes(substr.toLowerCase())
          ) {
            const b = o.getBounds!();
            out.push({
              scene: scene.sys.settings.key,
              text: o.text,
              x: b.x + b.width / 2,
              y: b.y + b.height / 2,
              w: b.width,
              h: b.height,
            });
          }
          for (const child of o.list ?? []) walk(child, visible);
        };
        for (const child of scene.children.list) walk(child, true);
      }
      // The Lit panels over the canvas (`src/dom/dom-region.ts`), by the scene each names in `data-scene`: an element's
      // own text, when the panel is showing and the element is inside it and every scrolling box it sits in.
      const running = new Set(scenes.filter((s) => s.sys.isActive()).map((s) => s.sys.settings.key));
      const wraps = [
        ...Array.from(document.getElementById("mc-ui")?.children ?? []),
        ...Array.from(document.getElementById("mc-outlet")?.children ?? []),
      ] as HTMLElement[];
      for (const wrap of wraps) {
        const key = wrap.dataset.scene;
        if (!key || !running.has(key) || (sceneKey && key !== sceneKey)) continue;
        if (wrap.style.visibility === "hidden" || wrap.style.opacity === "0") continue;
        const view = wrap.getBoundingClientRect();
        const inside = (box: DOMRect, clip: DOMRect): boolean =>
          box.right > clip.left && box.left < clip.right && box.bottom > clip.top && box.top < clip.bottom;
        const visit = (node: Element | ShadowRoot): void => {
          for (const child of Array.from(node.children)) {
            const own = Array.from(child.childNodes)
              .filter((n) => n.nodeType === Node.TEXT_NODE)
              .map((n) => n.textContent ?? "")
              .join("")
              .trim();
            if (own && own.toLowerCase().includes(substr.toLowerCase())) {
              const box = child.getBoundingClientRect();
              let shown = box.width > 0 && box.height > 0 && inside(box, view);
              for (let at: Node | null = child.parentNode; at && at !== wrap && shown;) {
                if (at instanceof Element && ["auto", "scroll", "hidden"].includes(getComputedStyle(at).overflowY))
                  shown = inside(box, at.getBoundingClientRect());
                at = at instanceof ShadowRoot ? at.host : at.parentNode;
              }
              if (shown && getComputedStyle(child).visibility !== "hidden")
                out.push({
                  scene: key,
                  text: own,
                  x: box.x + box.width / 2,
                  y: box.y + box.height / 2,
                  w: box.width,
                  h: box.height,
                });
            }
            if (child.shadowRoot) visit(child.shadowRoot);
            visit(child);
          }
        };
        visit(wrap);
      }
      return out;
    },
    { substr, sceneKey },
  );
}

/** Shape of the `__mcBoardDebug` hooks this suite adds on top of `helpers.ts`'s `BoardDebug`. */
export interface BoardDebugB {
  hitRect(id: string): Rect | null;
  teamUpRings(): { key: string; x: number; y: number; width: number; height: number; labelShown: boolean }[];
}

export async function teamUpRings(page: Page): Promise<ReturnType<BoardDebugB["teamUpRings"]>> {
  return page.evaluate(
    () => (window as unknown as { __mcBoardDebug?: BoardDebugB }).__mcBoardDebug?.teamUpRings() ?? [],
  );
}

/** One seat's game facts, read from the session store (the same state the screen draws from). */
export async function gameFacts<T>(page: Page, read: string): Promise<T> {
  return page.evaluate(async (body) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: unknown } };
    };
    // eslint-disable-next-line no-new-func
    return new Function("state", `return (${body})(state)`)(appSession().store.state);
  }, read) as Promise<T>;
}

export { clickFocus };

/** Taps the card in the hand, then taps hand cards as payment until the engine accepts, then taps Pay. */
export async function playHandCardByClicks(page: Page, code: string): Promise<void> {
  await clickHandCard(page, code);
  for (let step = 0; step < 8; step++) {
    await settle(page);
    // A paid card's own interrupt (Molecular Acceleration, say) asks first: decline it and carry on.
    if ((await activeScenes(page)).includes("ChoiceOverlay")) {
      await clickText(page, "Decline", { sceneKey: "ChoiceOverlay" });
      await settle(page);
    }
    const view = await page.evaluate(() => {
      const v = (
        window as unknown as {
          __mcBoardDebug?: {
            paymentView(): { command: unknown; sources: { instanceId: string | null; spent: boolean }[] } | null;
          };
        }
      ).__mcBoardDebug?.paymentView();
      if (!v) return null;
      return {
        canPay: v.command !== null,
        free: v.sources.filter((s) => !s.spent && s.instanceId).map((s) => s.instanceId!),
      };
    });
    if (!view) {
      // Payment closed: the card was played, or a spent card's own interrupt (Molecular Acceleration's) is asking
      // first. That sheet is a moment behind the payment on a slow runner, so give it one before calling it done.
      const waited = Date.now();
      while (Date.now() - waited < 4000 && !(await activeScenes(page)).includes("ChoiceOverlay")) {
        await new Promise((r) => setTimeout(r, 150));
      }
      if (!(await activeScenes(page)).includes("ChoiceOverlay")) return;
      continue;
    }
    if (view.canPay) {
      await clickFocus(page, "payment:pay");
      continue;
    }
    let tapped = false;
    for (const id of view.free) {
      const rect = await focusRect(page, `card:${id}`);
      if (!rect) continue;
      // Not a verified press: its repeat is not harmless once the press has landed. The spend can open the card's own
      // interrupt sheet under the pointer, and a press made again then would select that sheet's option. So wait for
      // what the press produced (the source spent, the payment closed, a sheet up); it is pressed once, never again.
      const tookIt = async (): Promise<boolean> => {
        if ((await activeScenes(page)).includes("ChoiceOverlay")) return true;
        const now = await page.evaluate((card) => {
          const v = (
            window as unknown as {
              __mcBoardDebug?: { paymentView(): { sources: { instanceId: string | null; spent: boolean }[] } | null };
            }
          ).__mcBoardDebug?.paymentView();
          return v ? v.sources.some((s) => s.instanceId === card && s.spent) : true;
        }, id);
        return now;
      };
      if (!(await tookIt())) {
        // Left of the middle: a fanned hand lays the next card over the right half.
        await pressAt(page, rect.x + rect.width * 0.2, rect.y + rect.height / 2, { verify: false });
        const waited = Date.now();
        while (Date.now() - waited < 6000 && !(await tookIt())) await new Promise((r) => setTimeout(r, 150));
        if (!(await tookIt())) throw new Error(`the press on hand source ${id} had no effect`);
      }
      tapped = true;
      break;
    }
    if (!tapped) throw new Error("payment is open, not payable, and no hand source can be tapped");
  }
  throw new Error("payment never closed");
}

/** A hand card's rect from the board's hit map, by card code. */
export async function handRectFor(page: Page, code: string): Promise<Rect> {
  const id = await handInstanceFor(page, code);
  if (!id) throw new Error(`Card ${code} not in the perspective hand`);
  const rect = await page.evaluate(
    (i) => (window as unknown as { __mcBoardDebug?: BoardDebugB }).__mcBoardDebug?.hitRect(i) ?? null,
    id,
  );
  if (!rect) throw new Error(`No hit rect for ${code}`);
  return rect;
}

/** Opens Inspect on a rect by right-click, or by press-and-hold (a held left button, as a finger does). */
export async function inspectAt(page: Page, rect: Rect, how: "right" | "hold"): Promise<void> {
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  await page.mouse.move(x, y);
  if (how === "right") {
    await page.mouse.click(x, y, { button: "right" });
  } else {
    // The hold fires Inspect from a timer while the button is still down: keep it down until the sheet is up.
    await page.mouse.down();
    await waitFor(
      async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null),
      "Inspect opens on a hold",
      8000,
    );
    await page.mouse.up();
  }
  await waitFor(
    async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null),
    "Inspect opens",
    8000,
  );
  await settle(page);
}

/** Calls a dev debug hook on `window` (an `__mc*Debug` object's method) and returns its plain-data result. */
export async function hook<T>(page: Page, name: string, method: string, ...args: unknown[]): Promise<T | null> {
  return page.evaluate(
    ([n, m, a]) => {
      const target = (window as unknown as Record<string, Record<string, (...x: unknown[]) => unknown> | undefined>)[
        n as string
      ];
      const fn = target?.[m as string];
      return fn ? (fn(...(a as unknown[])) as T) : null;
    },
    [name, method, args] as const,
  );
}

/**
 * Scrolls the mouse wheel over `viewport` until `rectOf()` is fully inside it, then returns that rect. For a row of a
 * scrolled list (the How to play hub, a New in box page).
 */
export async function scrollRectIntoView(
  page: Page,
  viewport: Rect,
  rectOf: () => Promise<Rect | null>,
  label: string,
): Promise<Rect> {
  for (let i = 0; i < 30; i++) {
    const rect = await rectOf();
    if (!rect) throw new Error(`no rect for ${label}`);
    // A row flush with the viewport's edge is wholly visible: a short docked sheet's first card row starts exactly at
    // the top of its option region, with nothing to scroll.
    const inside = rect.y >= viewport.y - 0.5 && rect.y + rect.height <= viewport.y + viewport.height + 0.5;
    if (inside) return rect;
    await page.mouse.move(viewport.x + viewport.width / 2, viewport.y + viewport.height / 2);
    await page.mouse.wheel(0, rect.y < viewport.y ? -300 : 300);
    await settle(page, { quietMs: 200 });
  }
  throw new Error(
    `could not scroll ${label} into view (rect ${JSON.stringify(await rectOf())}, viewport ${JSON.stringify(viewport)})`,
  );
}

export interface HubRow extends Rect {
  readonly id: string;
  readonly title?: string;
}

/** Opens a New in box page from the How to play hub by its row title, by real clicks (scrolling to the row first). */
export async function openBoxPage(page: Page, rowTitle: string): Promise<void> {
  const viewport = (await hook<Rect>(page, "__mcHowToPlayDebug", "viewport"))!;
  const find = async (): Promise<HubRow | null> =>
    ((await hook<HubRow[]>(page, "__mcHowToPlayDebug", "boxes")) ?? []).find((b) => b.title === rowTitle) ?? null;
  const rect = await scrollRectIntoView(page, viewport, find, `hub row "${rowTitle}"`);
  await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
  await waitFor(async () => ((await activeScenes(page)).includes("NewInBox") ? true : null), `${rowTitle} opens`, 8000);
  await settle(page);
}

export interface BoxPageRow {
  readonly id: string;
  readonly kind: string;
  readonly name: string;
  readonly link: string | null;
  readonly row: Rect;
  readonly linkRect: Rect | null;
}

export const boxPageRows = async (page: Page): Promise<BoxPageRow[]> =>
  (await hook<BoxPageRow[]>(page, "__mcNewInBoxDebug", "rows")) ?? [];

/** Clicks a New in box page row (or its link line) by id, scrolling it into view first. */
export async function clickBoxPageRow(page: Page, id: string, part: "row" | "link" = "row"): Promise<void> {
  const viewport = (await hook<Rect>(page, "__mcNewInBoxDebug", "viewport"))!;
  const find = async (): Promise<Rect | null> => {
    const row = (await boxPageRows(page)).find((r) => r.id === id);
    return (part === "link" ? row?.linkRect : row?.row) ?? null;
  };
  const rect = await scrollRectIntoView(page, viewport, find, `${part} ${id}`);
  await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
  await settle(page);
}

/** From the Title screen: How to play → New in Mutant Genesis → the named Try-it lesson, ending on the Board. */
export async function startMechanicLesson(page: Page, lessonId: string): Promise<void> {
  await clickText(page, "How to play");
  await waitFor(
    async () => ((await activeScenes(page)).includes("HowToPlay") ? true : null),
    "How to play opens",
    8000,
  );
  await settle(page);
  await openBoxPage(page, "New in Mutant Genesis");
  await clickBoxPageRow(page, lessonId);
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the lesson's Board", 20000);
  await waitFor(async () => (await boardGuideStep(page)) ?? null, "the lesson's first step", 20000);
  await settle(page);
}

export const boardGuideStep = async (page: Page): Promise<string | null> =>
  hook<string>(page, "__mcBoardDebug", "guideStepId");

interface ChoiceInStore {
  readonly minSelections: number;
  readonly maxSelections: number;
  readonly options: readonly { optionId: string }[];
}

/** The decision the sheet draws, from the session store it reads; null before the live store holds the game. */
const choiceInStore = (page: Page): Promise<ChoiceInStore | null> =>
  page.evaluate(async () => {
    const mod = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game?: { pendingChoice?: unknown } } } };
    };
    return (mod.appSession().store.state.game?.pendingChoice ?? null) as ChoiceInStore | null;
  });

/**
 * Picks options on the open sheet until it holds as many as the decision needs (its `minSelections`, at least one):
 * option `index` first, then the ones after it, then the ones before it, skipping any already picked. Each is
 * scrolled into the sheet's clipped option region before the press, and a pick the sheet did not take fails here,
 * not as a disabled Confirm later. (Sentinel's Setup puts all four Components into play: "select 4" of 4.)
 */
async function pickEnough(page: Page, index: number): Promise<void> {
  const selected = async (): Promise<string[]> => (await hook<string[]>(page, "__mcChoiceDebug", "selected")) ?? [];
  const rectOf = async (key: string): Promise<Rect | null> =>
    ((await hook<[string, Rect][]>(page, "__mcChoiceDebug", "allRects")) ?? []).find(([k]) => k === key)?.[1] ?? null;
  const choice = await choiceInStore(page);
  let ids: string[];
  let need: number;
  if (choice) {
    if (choice.maxSelections === 0 || choice.options.length === 0) return;
    ids = choice.options.map((option) => option.optionId);
    need = Math.min(Math.max(choice.minSelections, 1), ids.length);
  } else {
    // Setup deal can ask before the live store holds the game: only the sheet's own option rects say what it offers.
    ids = ((await hook<[string, Rect][]>(page, "__mcChoiceDebug", "allRects")) ?? [])
      .filter(([key]) => key.startsWith("option:"))
      .map(([key]) => key.slice("option:".length));
    if (ids.length === 0) return;
    need = 1;
  }
  if (!ids[index]) throw new Error(`the decision sheet has no option ${index} (it offers ${ids.length})`);
  const order = [...ids.slice(index), ...ids.slice(0, index)];
  for (const id of order) {
    const have = await selected();
    if (have.length >= need) return;
    if (have.includes(id)) continue;
    const key = `option:${id}`;
    const viewport = await hook<Rect>(page, "__mcChoiceDebug", "optionViewport");
    const rect = viewport
      ? await scrollRectIntoView(page, viewport, () => rectOf(key), `decision option ${id}`)
      : await rectOf(key);
    // The sheet closed under the last press (a pick that was its own answer): nothing is left to pick.
    if (!rect) {
      if (!(await activeScenes(page)).includes("ChoiceOverlay")) return;
      throw new Error(`no rect for decision option ${id}`);
    }
    await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
    await settle(page);
    if (!(await activeScenes(page)).includes("ChoiceOverlay")) return;
    // A one-pick sheet is left to Confirm, as before: some sheets answer a press in their own way (a divide sheet
    // places damage rather than picking). A many-pick sheet must have taken the card.
    if (need === 1) return;
    if (!(await selected()).includes(id)) throw new Error(`pressing decision option ${id} did not pick it`);
  }
  const have = (await selected()).length;
  if (need > 1 && have < need) throw new Error(`the decision needs ${need} picks and the sheet holds ${have}`);
}

/**
 * Answers the open decision sheet: picks as many options as it needs (option `index` first, keeping any already
 * picked), then taps Confirm.
 */
export async function answerChoice(page: Page, index = 0): Promise<void> {
  await waitFor(
    async () => ((await activeScenes(page)).includes("ChoiceOverlay") ? true : null),
    "a decision opens",
    8000,
  );
  await settle(page);
  // Cards from a deck wait behind the privacy cover in a game with more than one seat: tapped, as that player would.
  const cover = (await findVisibleText(page, "Tap to reveal", "ChoiceOverlay"))[0];
  if (cover) {
    await pressAt(page, cover.x, cover.y);
    await settle(page);
  }
  await pickEnough(page, index);
  try {
    await clickText(page, "Confirm", { sceneKey: "ChoiceOverlay" });
  } catch (error) {
    // The sheet can close between the pick above and this press (a pick that is its own answer); only a sheet still
    // open with no Confirm is a failure.
    if ((await activeScenes(page)).includes("ChoiceOverlay")) throw error;
  }
  await settle(page);
}

const holds = (rect: Rect, x: number, y: number): boolean =>
  x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;

/**
 * Uses the perspective hero's identity ability by real clicks: taps the identity card (Inspect opens on it), then taps
 * the red action button at the foot of the Inspect sheet that names the ability.
 */
export async function useIdentityAbility(page: Page, abilityWords: string): Promise<void> {
  const rect = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game: { players: { identity: { instanceId: string } }[] } } } };
    };
    const id = appSession().store.state.game.players[0]!.identity.instanceId;
    return (window as unknown as { __mcBoardDebug: { hitRect(i: string): Rect | null } }).__mcBoardDebug.hitRect(id);
  });
  if (!rect) throw new Error("no identity rect");
  await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
  await waitFor(
    async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null),
    "Inspect opens",
    6000,
  );
  await settle(page);
  // The card's rules text and traits can hold the same words: only those on one of the sheet's ability buttons count.
  const button = await waitFor(
    async () => {
      const buttons = (await routeStops(page, "InspectOverlay"))?.stops.filter((s) => s.key.startsWith("ability:"));
      const words = await findText(page, abilityWords, "InspectOverlay");
      return words.find(({ x, y }) => buttons?.some(({ rect }) => holds(rect, x, y))) ?? null;
    },
    `the "${abilityWords}" button`,
    6000,
  );
  await pressAt(page, button.x, button.y);
  await settle(page);
}

/**
 * From the moment Deal it out is pressed to the first player turn, answering whatever each real state asks: the
 * scenario's one-shot intro (Skip), every opening hand (Keep all, re-pressed until the deal screen is gone, since a
 * press that lands while the hand is still being laid out does nothing), and every hero setup choice until none is
 * pending. Done only when the Board has been up with no decision open for several polls in a row. No fixed sleeps:
 * it polls the scene list, and the budget is generous for the slow CI runner.
 */
export async function dealToFirstTurn(page: Page, opts: { budgetMs?: number } = {}): Promise<void> {
  const budget = opts.budgetMs ?? 90000;
  const start = Date.now();
  let lastKeep = 0;
  let calm = 0;
  let last: string[] = [];
  while (Date.now() - start < budget) {
    last = await activeScenes(page);
    if (last.includes("ChoiceOverlay")) {
      calm = 0;
      await answerChoice(page, 0);
    } else if (last.includes("ScenarioIntro")) {
      calm = 0;
      await clickText(page, "Skip", { sceneKey: "ScenarioIntro", timeoutMs: 5000 }).catch(() => undefined);
    } else if (last.includes("SetupDeal")) {
      calm = 0;
      if (Date.now() - lastKeep > 1500) {
        const keep = (await findVisibleText(page, "Keep all", "SetupDeal"))[0];
        if (keep) {
          await pressAt(page, keep.x, keep.y);
          lastKeep = Date.now();
        }
      }
    } else if (last.includes("Board")) {
      if (++calm >= 8) return;
    } else {
      calm = 0;
    }
    await page.waitForTimeout(150); // loop pacing, not a blind wait
  }
  throw new Error(`dealToFirstTurn: never reached a calm first player turn in ${budget} ms (last scenes: ${last})`);
}
