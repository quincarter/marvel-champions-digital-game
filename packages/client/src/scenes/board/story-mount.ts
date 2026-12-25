/**
 * The board's mount for a battle's story lines (#1681): words come from `view/battle-story-model.ts`, order, timing and
 * shape from `view/story-bubble-model.ts`, drawing from `ui/story-bubble.ts`. It only reads the game; nothing is
 * dispatched. A replay has no mount at all.
 *
 * Like every surface on the table it is rebuilt on each draw (`scenes/board/tip-mount.ts`'s header). What has been told
 * lives in a queue outside the scene, so leaving the Board and coming back neither repeats a line nor drops one.
 */
import { battleStoryFor } from "../../campaign/battle/index.js";
import { appSession } from "../../session.js";
import type { GameState } from "@mc/engine";
import { gameDeps } from "../../content/game-deps.js";
import type { SessionState } from "../../store/session-store.js";
import { hit } from "../../tokens.js";
import { drawStoryBubble, drawStoryStrip, type DrawnStoryBubble } from "../../ui/story-bubble.js";
import { battleLinesFor, battleOpening, type BattleLine } from "../../view/battle-story-model.js";
import { Reactions } from "../../view/battle-reactions-model.js";
import { faceOf } from "../../view/board-model.js";
import type { Rect } from "../../view/layout.js";
import {
  StoryQueue,
  storyRowOf,
  storyShapeOf,
  stripHasRoom,
  type StorySpot,
  type Weighted,
} from "../../view/story-bubble-model.js";
import { resumedGame } from "../../view/team-up-model.js";
import type { BoardScene } from "../board.js";

const queue = new StoryQueue();
const banter = new Reactions();
/** Where the banter line up now stands, as `StoryQueue.spot` keeps the story's. */
let banterSpot: (StorySpot & { readonly line: string; readonly screen: string }) | null = null;
/** The strip as painted; its tap patch is the reserved row's full height. */
const STRIP_HEIGHT = 40;

/**
 * The e2e suite's switch (`playwright.config.ts`), apart from the setting: a spec that writes its own `mc-settings`
 * must still meet no bubble where it presses. Test builds only.
 */
const quietForTests = (): boolean => __MC_TEST_HOOKS__ && window.localStorage.getItem("mc-e2e-no-banter") === "1";

/** One game: its save's id, else its live room's, else what it was set up from. */
function gameKeyOf(state: SessionState): string | null {
  const config = state.config;
  return config ? (state.gameId ?? state.liveGid ?? `${config.scenarioId}:${config.seed}`) : null;
}

/** The line for the game in the store now, or null: a story beat, else banter. */
function lineNow(): BattleLine | null {
  const state = appSession().store.state;
  const game = gameKeyOf(state);
  return queue.shown({ game, over: !!state.game?.outcome }) ?? banter.lineFor(game);
}

const isBanter = (line: BattleLine): boolean => line.id.startsWith("reaction:");
const openedNow = (line: BattleLine): boolean => (isBanter(line) ? banter.opened : queue.opened);

/** What the board tells the mount on a draw. The two getters are only asked when there is a line to place. */
export interface StoryDraw {
  readonly viewport: Rect;
  readonly tabbed: boolean;
  /** The tab shown on a phone: a line is placed again on another. */
  readonly tab: string | null;
  readonly handRect: Rect;
  readonly playAreaRect: Rect | null;
  /** The title bar's log line this draw, the place a phone's strip takes. */
  readonly logRect: Rect | null;
  readonly keepClear: readonly Rect[];
  readonly cards: () => readonly Weighted[];
  readonly covered: () => boolean;
}

export class BoardStoryMount {
  readonly #scene: BoardScene;
  /** This frame's strip or bubble, or null while nothing is up or something covers the table. */
  #drawn: { readonly line: BattleLine; readonly opened: boolean; readonly bubble: DrawnStoryBubble } | null = null;

  constructor(scene: BoardScene) {
    this.#scene = scene;
  }

  /** Call for each new command's state, with the state before it (null on the first this Board sees). */
  observe(state: SessionState, before: GameState | null): void {
    const game = state.game;
    const config = state.config;
    const key = gameKeyOf(state);
    if (!game || !config || key === null) return;
    queue.observe({
      game: key,
      version: state.version,
      isNew: state.resumedHistory.length === 0 && !resumedGame(state) && game.round <= 1,
      opening: () => battleOpening(game, config),
      lines: (told) => battleLinesFor(state.lastEvents, game, config, told),
    });
    // A lesson speaks for itself.
    if (!appSession().settings.battleBanter || appSession().guidedRun || quietForTests()) return;
    banter.observe({
      game: key,
      version: state.version,
      seed: String(config.seed),
      before,
      after: game,
      events: state.lastEvents,
      deps: gameDeps(),
    });
  }

  /** True while a story line is up or waiting its turn: the tip's spot is taken. Banter never holds a tip back. */
  get wantsSpot(): boolean {
    const state = appSession().store.state;
    return queue.shown({ game: gameKeyOf(state), over: !!state.game?.outcome }) !== null;
  }

  /** Height the title bar keeps for the strip through a battle that has a story (`storyRowOf`). */
  rowFor(viewport: Rect): number {
    const campaign = appSession().store.state.config?.campaign;
    const told = campaign ? battleStoryFor(campaign.campaignId, campaign.nodeId).length > 0 : false;
    return told ? storyRowOf(viewport) : 0;
  }

  draw(table: StoryDraw): void {
    this.#drawn = null;
    const line = lineNow();
    const game = appSession().store.state.game;
    if (!line || !game || table.covered()) return;
    const { viewport, logRect } = table;
    // The villain as they stand now; a hero is always shown as the hero, whatever form they are in.
    const villain = line.voice === "villain" ? (line.instanceId ?? game.activeVillainId) : null;
    const chat = isBanter(line);
    const opened = openedNow(line);
    const speaker = {
      line,
      speakerCard: line.speaker ? game.cardPool[line.speaker.cardId as string] : undefined,
      speakerFace: villain ? faceOf(game, villain) : ({ kind: "hero" } as const),
    };
    let bubble: DrawnStoryBubble;
    // With no log line to stand in (a bar with no room for one), the bubble says it.
    if (storyShapeOf(viewport) === "strip" && !opened && logRect && stripHasRoom(logRect.width)) {
      // A battle with a story has a taller row kept for the strip; any other game's strip stays inside the log's own.
      const roomy = this.rowFor(viewport) > 0;
      const height = roomy ? STRIP_HEIGHT : Math.min(STRIP_HEIGHT, logRect.height);
      const top = Math.max(2, logRect.y + logRect.height / 2 - height / 2);
      const rect = { x: logRect.x, y: top, width: logRect.width, height };
      const hitRect = roomy ? { ...rect, y: top - (hit.target - height) / 2, height: hit.target } : rect;
      bubble = drawStoryStrip(this.#scene, { ...speaker, rect, hitRect, onOpen: () => this.press() });
    } else {
      const screen = `${viewport.width}x${viewport.height}:${table.tab ?? ""}`;
      const kept = banterSpot?.line === line.id && banterSpot.screen === screen ? banterSpot : null;
      const spot = chat ? kept : queue.spot(screen);
      bubble = drawStoryBubble(this.#scene, {
        ...speaker,
        viewport,
        tabbed: table.tabbed,
        handRect: table.handRect,
        playAreaRect: table.playAreaRect,
        keepClear: table.keepClear,
        cards: spot ? [] : table.cards(),
        spot,
        onDismiss: () => this.#dismiss(),
      });
      if (chat) banterSpot = { line: line.id, screen, bounds: bubble.bounds, width: bubble.width };
      else queue.keep(screen, bubble);
    }
    this.#drawn = { line, opened, bubble };
    bubble.pop(this.#popElapsed());
  }

  /**
   * Call every frame: runs the pop and the reading time, and asks for a redraw when what should show changes. Returns
   * at once when nothing is up or waiting. `taken`: a tip is up, or a campaign beat is due. `later`: the command is
   * still being told (the villain phase replay).
   */
  tick(deltaMs: number, covered: () => boolean, taken: () => boolean, later: () => boolean): void {
    if (!this.#drawn && !banter.busy && !lineNow()) return;
    if (banter.busy) {
      const state = appSession().store.state;
      const story = queue.shown({ game: gameKeyOf(state), over: !!state.game?.outcome }) !== null;
      if (!appSession().settings.battleBanter) banter.clear();
      else banter.tick(deltaMs, { taken: story || covered() || taken(), later: later() });
    }
    const line = lineNow();
    const hidden = !line || covered();
    if (line && !isBanter(line)) queue.tick(deltaMs, hidden, appSession().settings.reducedMotion);
    const due = hidden ? null : lineNow();
    const drawn = this.#drawn;
    if ((due?.id ?? null) !== (drawn?.line.id ?? null) || (due && drawn && openedNow(due) !== drawn.opened))
      this.#scene.requestGuideRedraw();
    else drawn?.bubble.pop(this.#popElapsed());
  }

  /** The patch a tap, or Enter on the board's focus, presses; null while nothing is up. */
  focusRect(): Rect | null {
    return this.#drawn?.bubble.rects[0] ?? null;
  }

  /** A tap, Enter or A on it: a strip opens, an open bubble closes. */
  press(): void {
    if (!this.#drawn) return;
    if (!this.#drawn.bubble.strip) return this.#dismiss();
    if (isBanter(this.#drawn.line)) banter.open();
    else queue.open();
    this.#scene.requestGuideRedraw();
  }

  /** Whether Escape or B would close a line here. */
  escapeActs(): boolean {
    // Banter leaves by itself: Escape keeps its meaning under it.
    return this.#drawn !== null && !isBanter(this.#drawn.line);
  }

  handleEscape(): boolean {
    if (!this.escapeActs()) return false;
    this.#dismiss();
    return true;
  }

  /** Headless click-through hook only. */
  debug(): {
    readonly id: string;
    readonly shape: "strip" | "bubble";
    readonly opened: boolean;
    readonly rects: readonly Rect[];
  } | null {
    const drawn = this.#drawn;
    if (!drawn) return null;
    const shape = drawn.bubble.strip ? "strip" : "bubble";
    return { id: drawn.line.id, shape, opened: drawn.opened, rects: drawn.bubble.rects };
  }

  #popElapsed(): number {
    if (appSession().settings.reducedMotion) return Number.POSITIVE_INFINITY;
    const line = lineNow();
    return line && isBanter(line) ? banter.elapsed : queue.elapsed;
  }

  #dismiss(): void {
    if (this.#drawn && isBanter(this.#drawn.line)) banter.dismiss();
    else queue.dismiss();
    this.#scene.requestGuideRedraw();
  }
}
