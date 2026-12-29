/**
 * The board's mount for a battle's story lines (#1681): words come from `view/battle-story-model.ts`, order, timing and
 * shape from `view/story-bubble-model.ts`, drawing from `ui/story-bubble.ts`. It only reads the game; nothing is
 * dispatched. A replay has no mount at all.
 *
 * Like every surface on the table it is rebuilt on each draw (`scenes/board/tip-mount.ts`'s header). What has been told
 * is read off the game's command trail; what is still to be read waits in a queue outside the scene, so leaving the
 * Board and coming back neither repeats a line nor drops one.
 */
import { battleStoryFor } from "../../campaign/battle/index.js";
import { boardLayout } from "../../table-layouts/board-layout.js";
import { hasOneRowBar } from "../../view/loose-online.js";
import { storyRowFor } from "../../view/board-layout-options.js";
import { banterMemory } from "../../platform/banter-memory.js";
import { appSession } from "../../session.js";
import type { GameState } from "@mc/engine";
import { hoverSlotOf, type HoverCardIdRect } from "../../view/card-hover.js";
import { gameDeps } from "../../content/game-deps.js";
import type { SessionState } from "../../store/session-store.js";
import { hit } from "../../tokens.js";
import { seatContext } from "../../view/seat-context.js";
import { drawFaceBubble, drawStoryBubble, drawStoryStrip, type DrawnStoryBubble } from "../../ui/story-bubble.js";
import { drawPhoneTalk, TALK_HEIGHT } from "../../ui/story-talk.js";
import {
  beatsTold,
  logMarks,
  storyLogOf,
  talkSideOf,
  storyUnread,
  wordBeat,
  wordingLanguage,
  type BattleLine,
  type ToldBeat,
} from "../../view/battle-story-model.js";
import type { ToldBattle } from "../../view/mission-told-model.js";
import { Reactions } from "../../view/battle-reactions-model.js";
import type { Rect } from "../../view/layout.js";
import {
  coversCard,
  readingMs,
  StoryQueue,
  storyShapeNow,
  storyShapeOf,
  stripHasRoom,
  TWO_POPS_MS,
  type Queued,
  type Weighted,
} from "../../view/story-bubble-model.js";
import type { BoardScene } from "../board.js";

const queue = new StoryQueue<ToldBeat & Queued>();
const banter = new Reactions(banterMemory());
/** The strip as painted; its tap patch is the reserved row's full height. */
const STRIP_HEIGHT = 40;
/** A side narrower than this has no room for a bubble at its head. */
const OVER_ROOM = 200;
/** How far in from the screen's left edge a phone's designed line starts. */
const TALK_INSET = 6;

/** Whether the game is a battle that has story lines. */
function hasStory(config: SessionState["config"] | undefined): boolean {
  const campaign = config?.campaign;
  return campaign ? battleStoryFor(campaign.campaignId, campaign.nodeId).length > 0 : false;
}

/** One game: its save's id, else its live room's, else what it was set up from. */
export function gameKeyOf(state: SessionState): string | null {
  const config = state.config;
  return config ? (state.gameId ?? state.liveGid ?? `${config.scenarioId}:${config.seed}`) : null;
}

/** Each waiting beat's words, worked out once a language: asked for on every frame a line is up. */
const worded = new WeakMap<ToldBeat, { readonly language: string; readonly line: BattleLine }>();

function wordsOf(told: ToldBeat, game: GameState): BattleLine {
  const language = wordingLanguage();
  const known = worded.get(told);
  if (known?.language === language) return known.line;
  const line = wordBeat(told, game);
  worded.set(told, { language, line });
  return line;
}

/** The story beat due for the game in the store now, or null. */
function toldNow(): ToldBeat | null {
  const state = appSession().store.state;
  return queue.shown({ game: gameKeyOf(state), over: !!state.game?.outcome });
}

function storyNow(): BattleLine | null {
  const { game } = appSession().store.state;
  const told = toldNow();
  return told && game ? wordsOf(told, game) : null;
}

/** The line for the game in the store now, or null: a story beat, else banter. */
function lineNow(): BattleLine | null {
  return storyNow() ?? banter.lineFor(gameKeyOf(appSession().store.state));
}

const isBanter = (line: BattleLine): boolean => line.id.startsWith("reaction:");
/** Banter is never opened: its strip takes no press. */
const openedNow = (line: BattleLine): boolean => !isBanter(line) && queue.opened;

/** What the board tells the mount on a draw. The two getters are only asked when there is a line to place. */
export interface StoryDraw {
  readonly viewport: Rect;
  readonly smallScreen: boolean;
  /** The tab shown on a phone: a line is placed again on another. */
  readonly tab: string | null;
  readonly handRect: Rect;
  readonly playAreaRect: Rect | null;
  /** The title bar's log line this draw, the place a phone's strip takes. */
  readonly logRect: Rect | null;
  /** Where a remark goes when that log line is too narrow for it: over the faces, else across this much of the bar. */
  readonly talk: Rect | null;
  readonly barRect: Rect | null;
  /** The free band at the head of each side of a table that shows the two side by side, as drawn (`sideHeadroom`). */
  readonly sides?: ReadonlyMap<"hero" | "villain", Rect> | null;
  /** The title bar's menu button, which a line standing across that bar stops before. */
  readonly menuRect?: Rect | null;
  readonly keepClear: readonly Rect[];
  readonly cards: () => readonly Weighted[];
  readonly covered: () => boolean;
}

/** A battle's opening line taken off the bubble's hands, worded in the language of the moment it is asked in. */
export type OpeningLine = () => BattleLine | null;

export class BoardStoryMount {
  readonly #scene: BoardScene;
  /** This frame's strip or bubble, or null while nothing is up or something covers the table. */
  #drawn: { readonly line: BattleLine; readonly opened: boolean; readonly bubble: DrawnStoryBubble } | null = null;
  /**
   * A strip whose bar has no log line to stand in at the moment: it waits, unread, for a draw that has one, and holds
   * no tip back meanwhile.
   */
  #noBar = false;
  /** The line whose bubble was last heard popping open. */
  #heard: string | null = null;
  /** The command count banter last heard: it speaks of a new command only, never of a redraw. */
  #bantered: number | null = null;

  /** Opens the Mission guide on a line's rule note; null where there is no guide to open. */
  readonly #guide: (note: ToldBattle) => (() => void) | null;

  constructor(scene: BoardScene, guide: (note: ToldBattle) => (() => void) | null) {
    this.#scene = scene;
    this.#guide = guide;
  }

  /** Whether the store's game is a fresh one: what the battle opens with is still to be read (`storyUnread`). */
  static unread(state: SessionState): boolean {
    return !!state.game && storyUnread(storyLogOf(state), state.game, !!seatContext()?.seatGame);
  }

  /** The mission card tells the battle's first line itself: it leaves the queue. Null when no opening line is next. */
  takeOpening(): OpeningLine | null {
    const told = toldNow();
    if (told?.beat.on.kind !== "opening") return null;
    queue.dismiss();
    return () => {
      const game = appSession().store.state.game;
      return game ? wordsOf(told, game) : null;
    };
  }

  /**
   * Call for each state the store sends, with the game before it (null on the first this Board sees): a log can be
   * replaced without the command count moving.
   */
  observe(state: SessionState, before: GameState | null): void {
    const game = state.game;
    const config = state.config;
    const key = gameKeyOf(state);
    if (!game || !config || key === null) return;
    // Reading the log costs: only a battle with a story is read.
    if (hasStory(config)) {
      const log = storyLogOf(state);
      queue.observe({
        game: key,
        version: state.version,
        unread: storyUnread(log, game, !!seatContext()?.seatGame),
        marks: logMarks(log),
        beats: (from, told) =>
          beatsTold(log, game, config, from, told).map((beat) => ({
            ...beat,
            readingMs: readingMs(wordBeat(beat, game)),
          })),
      });
    }
    if (state.version === this.#bantered) return;
    this.#bantered = state.version;
    // A lesson speaks for itself.
    if (!appSession().settings.battleBanter || appSession().guidedRun) return;
    banter.observe({
      game: key,
      keep: state.gameId !== null || state.liveGid !== null,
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
    return !this.#noBar && toldNow() !== null;
  }

  /** Height the title bar keeps for the strip through a battle that has a story (`storyRowOf`). */
  rowFor(viewport: Rect): number {
    const oneRow = hasOneRowBar(boardLayout(viewport, { playerCount: 1 }));
    return storyRowFor(appSession().store.state.config?.campaign, viewport, oneRow);
  }

  draw(table: StoryDraw): void {
    this.#drawn = null;
    this.#noBar = false;
    const line = lineNow();
    const state = appSession().store.state;
    const game = state.game;
    // A line that has gone (undone) is heard again when it is told again.
    if (!line) this.#heard = null;
    if (!line || !game || table.covered()) return;
    const { viewport, logRect } = table;
    const chat = isBanter(line);
    const guide = line.note && !chat ? this.#guideNow() : null;
    const opened = openedNow(line);
    const speaker = {
      line,
      speakerCard: line.speaker ? game.cardPool[line.speaker.cardId as string] : undefined,
      speakerFace: line.face ?? ({ kind: "hero" } as const),
    };
    const phone = storyShapeOf(viewport) === "strip";
    const loose = boardLayout(viewport, { playerCount: 1 }).looseCards === true;
    // On a table of loose cards a phone's line runs across the title bar, up to the bar's own buttons.
    const bar =
      loose && phone && logRect
        ? { ...logRect, x: viewport.x + TALK_INSET, width: logRect.x + logRect.width - viewport.x - TALK_INSET }
        : logRect;
    const room = !!bar && stripHasRoom(bar.width);
    if (chat && phone && !room) {
      const side = talkSideOf(line, game, state.perspectiveId);
      const spot = table.talk;
      const face = !!side && !!spot;
      if (side && spot)
        this.#drawn = { line, opened, bubble: drawFaceBubble(this.#scene, { line, spot, side, twoPops: loose }) };
      else if (table.barRect) {
        const rect = table.barRect;
        this.#drawn = { line, opened, bubble: drawStoryStrip(this.#scene, { ...speaker, rect, hitRect: rect }) };
      } else return banter.dismiss();
      this.#drawn!.bubble.pop(this.#popElapsed());
      if (loose && face) this.#hear(line.id);
      return;
    }

    // A phone that shows the two faces says a story line over them, as designed; a press opens it.
    if (!chat && phone && loose && !opened && table.talk) {
      const side = talkSideOf(line, game, state.perspectiveId);
      if (side) {
        const onOpen = () => this.press();
        const bubble = drawFaceBubble(this.#scene, { line, spot: table.talk, side, twoPops: true, onOpen });
        this.#drawn = { line, opened, bubble };
        bubble.pop(this.#popElapsed());
        this.#hear(line.id);
        return;
      }
    }

    const place = chat ? banter.place : queue.place;
    const size = `${viewport.width}x${viewport.height}`;
    const screen = `${size}:${table.tab ?? ""}`;
    let cards: readonly Weighted[] | null = null;
    const cardsNow = (): readonly Weighted[] => (cards ??= table.cards());
    // Once a command, a bubble nobody opened makes sure no card has come to lie under it.
    let spot = place.spotOn(screen);
    if (spot && !opened && spot.version !== state.version) {
      if (!phone && coversCard(spot.parts, cardsNow())) {
        place.forget(size);
        spot = null;
      } else place.keep(screen, state.version, spot);
    }
    // With no log line to stand in (a bar with no room for one), a phone's story line says it in the bubble.
    const planned = opened ? "bubble" : storyShapeNow(place.shapeOn(size), phone, bar?.width ?? null);
    // A line nobody opened never lies across a loose-card phone's table: with no log line to stand in, it takes the bar.
    const spare = loose && phone && !opened && planned !== "strip" ? table.barRect : null;
    const decided = spare ? "strip" : planned;
    if (decided === "wait") {
      // A remark leaves by itself anyway; a story line waits.
      if (chat) return banter.dismiss();
      this.#noBar = true;
      return;
    }

    let bubble: DrawnStoryBubble | null = null;
    if (decided !== "strip") {
      // On a table of loose cards a larger screen's line is said over its speaker's side, where the table shows one.
      // An opened phone line stands across the top.
      const side = loose && !phone && !table.smallScreen ? talkSideOf(line, game, state.perspectiveId) : null;
      const over = side ? table.sides?.get(side) : undefined;
      bubble = drawStoryBubble(this.#scene, {
        ...(over && over.width >= OVER_ROOM ? { over } : { headline: loose && phone && opened }),
        ...speaker,
        viewport,
        smallScreen: table.smallScreen,
        handRect: table.handRect,
        playAreaRect: table.playAreaRect,
        keepClear: table.keepClear,
        cards: spot ? [] : cardsNow(),
        spot,
        // A larger screen's bubble that would lie over a card, wherever it is being put, gives way to the strip; a
        // remark never lies over one, with or without a strip to go to.
        offCards: !phone && !opened && !spot && (room || chat),
        twoPops: loose,
        // A remark leaves by itself: it takes no press, and a click goes to what is under it.
        ...(chat ? {} : { onDismiss: () => this.#dismiss() }),
        ...(guide ? { onGuide: guide } : {}),
      });
      if (bubble) place.keep(screen, state.version, bubble);
    }
    if (!bubble && chat && !room) return banter.dismiss();
    const shape = bubble ? "bubble" : "strip";
    // An opened line is a bubble by the player's own press, not a choice made for it.
    if (!opened) place.decide(size, shape);
    if (!bubble) {
      // A strip is only ever chosen with a log line, or the bar, to stand in.
      const stands = spare ?? bar;
      if (!stands) return;
      // A battle with a story has a taller row kept for a phone's strip; anything else stays inside the log's own.
      const designed = loose && phone;
      const height = designed
        ? TALK_HEIGHT
        : this.rowFor(viewport) > 0
          ? STRIP_HEIGHT
          : Math.min(STRIP_HEIGHT, stands.height);
      const top = designed ? 1 : Math.max(2, stands.y + stands.height / 2 - height / 2);
      // A designed line that opens takes the bar up to its menu button; a remark takes no press and keeps clear.
      const barEnd = table.menuRect ? table.menuRect.x - TALK_INSET : viewport.x + viewport.width - TALK_INSET;
      const width = designed && !chat ? barEnd - stands.x : stands.width;
      const rect = { x: stands.x, y: top, width, height };
      const target = phone ? hit.target : height;
      const hitRect = { ...rect, y: top - (target - height) / 2, height: target };
      // Banter leaves by itself, so its strip takes no press and the log under it still does.
      const onOpen = chat ? {} : { onOpen: () => this.press() };
      bubble = (designed ? drawPhoneTalk : drawStoryStrip)(this.#scene, { ...speaker, rect, hitRect, ...onOpen });
    }
    this.#drawn = { line, opened, bubble };
    const elapsed = this.#popElapsed();
    bubble.pop(elapsed);
    if (loose && shape === "bubble") this.#hear(line.id);
  }

  /** Heard once, as a line first opens: never for a redraw, nor where nothing moves. */
  #hear(id: string): void {
    const elapsed = this.#popElapsed();
    if (this.#heard === id || !Number.isFinite(elapsed)) return;
    this.#heard = id;
    if (elapsed < TWO_POPS_MS) void appSession().music?.playAnimationSound("bubble-pop");
  }

  /** The speaker's portrait, for the desktop card popover (`HoverPreview`'s plain cards). */
  hoverCards(): ReadonlyMap<string, HoverCardIdRect> {
    const drawn = this.#drawn;
    const rect = drawn?.bubble.portrait;
    const speaker = drawn?.line.speaker;
    if (!drawn || !rect || !speaker) return new Map();
    const cardId = speaker.cardId as string;
    const face = drawn.line.face ? { face: drawn.line.face } : {};
    return new Map([[hoverSlotOf(cardId, "story"), { ...rect, ...face, cardId, through: true }]]);
  }

  /**
   * Call every frame: runs the pop and the reading time, and asks for a redraw when what should show changes. Returns
   * at once when nothing is up or waiting. `taken`: a tip is up, or a campaign beat is due. `later`: the command is
   * still being told (the villain phase replay).
   */
  tick(deltaMs: number, covered: () => boolean, taken: () => boolean, later: () => boolean): void {
    if (!this.#drawn && !banter.busy && !storyNow()) return;
    if (banter.busy) {
      const story = storyNow() !== null;
      if (!appSession().settings.battleBanter) banter.clear();
      else banter.tick(deltaMs, { taken: story || covered() || taken(), later: later() });
    }
    const line = lineNow();
    const hidden = !line || covered();
    if (line && !isBanter(line)) queue.tick(deltaMs, hidden || this.#noBar, appSession().settings.reducedMotion);
    // A waiting strip asks for nothing: the draw that gives its bar back draws it.
    const due = hidden || this.#noBar ? null : lineNow();
    const drawn = this.#drawn;
    if ((due?.id ?? null) !== (drawn?.line.id ?? null) || (due && drawn && openedNow(due) !== drawn.opened))
      this.#scene.requestGuideRedraw();
    else drawn?.bubble.pop(this.#popElapsed());
  }

  /** The patch a tap, or Enter on the board's focus, presses; null while nothing is up. */
  focusRect(): Rect | null {
    return this.#drawn?.bubble.rects[0] ?? null;
  }

  /** The rule note's patch, a stop of its own after the line's; null with no note on screen that opens the guide. */
  guideRect(): Rect | null {
    return this.#drawn?.bubble.guide ?? null;
  }

  openGuide(): void {
    if (this.guideRect()) this.#guideNow()?.();
  }

  /** The story line up now, handed on as it was told: what it was told of may have changed since. */
  #guideNow(): (() => void) | null {
    const { game } = appSession().store.state;
    const told = toldNow();
    return game && told ? this.#guide({ game, beats: [told] }) : null;
  }

  /** A tap, Enter or A on it: a strip opens, an open bubble closes. */
  press(): void {
    if (!this.#drawn || this.#drawn.bubble.rects.length === 0) return;
    if (!this.#drawn.bubble.strip) return this.#dismiss();
    queue.open();
    this.#scene.requestGuideRedraw();
  }

  /** A remark is up, or due this frame, and not said over the faces (`talk`): it has the title bar while it is read. */
  remarkOnBar(talk: Rect | null): boolean {
    const line = lineNow();
    if (line === null || !isBanter(line)) return false;
    const { game, perspectiveId } = appSession().store.state;
    return !(talk && game && talkSideOf(line, game, perspectiveId));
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
    readonly parts: readonly Rect[];
    readonly guide: Rect | null;
  } | null {
    const drawn = this.#drawn;
    if (!drawn) return null;
    const shape = drawn.bubble.strip ? "strip" : "bubble";
    const { rects, parts } = drawn.bubble;
    return { id: drawn.line.id, shape, opened: drawn.opened, rects, parts, guide: this.guideRect() };
  }

  #popElapsed(): number {
    if (appSession().settings.reducedMotion) return Number.POSITIVE_INFINITY;
    const line = lineNow();
    return line && isBanter(line) ? banter.elapsed : queue.elapsed;
  }

  #dismiss(): void {
    queue.dismiss();
    this.#scene.requestGuideRedraw();
  }
}
