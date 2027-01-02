/**
 * The Board's motion: state-change beats floating off a card, and ghosts of
 * cards traveling between zones.
 *
 * Both are held as data with a start time rather than as game objects, because
 * every Board draw clears the display list. Each draw re-creates whatever is
 * still live, already partway through, at its anchor's current position.
 */

import { clipHoverRect } from "../../view/card-hover.js";
import type Phaser from "phaser";
import {
  cardOf,
  getPlayer,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PlayerId,
  type ZoneId,
  getInstance,
  locateCard,
} from "@mc/engine";
import { artFor, CARD_BACKS, defaultFaceFor, type ArtSource } from "../../art/art-source.js";
import { cardArt, drawArt } from "../../art/card-art.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import { accent, motion, signal, surface, typeRole } from "../../tokens.js";
import { OpeningTurn, type OpeningWords } from "./opening-turn.js";
import { markRenderDirty } from "../../ui/idle-render.js";
import { cssOf, textStyle } from "../../ui/theme.js";
import { onTap } from "../../ui/tap.js";
import { SCENES } from "../keys.js";
import type { PileViewData } from "../pile-view.js";
import { HoverPreview, screenHoverArea, type HoverCardHit } from "../../ui/card-hover-preview.js";
import { fitText, hatchRect } from "../../ui/widgets.js";
import { replayCovers } from "../../view/replay-cover.js";

/** How long a table announcement holds once it is on screen. */
const BANNER_MS = 3600;

/** A band crossing the table: the phase/round band, or a hero's level-up band. */
type WipeStyle = "phase" | "levelUp";

/** A table of loose cards, for the first turn's stamp: its action buttons and what the stamp says. */
export interface OpeningTable {
  readonly buttons: readonly Phaser.GameObjects.GameObject[];
  readonly words: OpeningWords;
}

/** One band on its way across the table (`#playWipe`). */
interface WipeEntry {
  readonly caption: string;
  /** When the band starts to slide in — later than it landed, for the opening band (`wipeTimingFor`), and moved
   * on to the moment the table is uncovered if an overlay was over it when its time came (`drawPhaseWipe`). */
  startedAt: number;
  readonly holdMs: number;
  /** Its time came while an overlay covered the table, and it hasn't been on screen yet. */
  deferred: boolean;
  /** The durable record of this band (`debugPhaseBandLog`). */
  readonly log: PhaseBandLogEntry;
}

/** A level-up band holds longer than a phase band: it is the hero's moment, and her card just changed under it. */
const LEVEL_UP_HOLD_MS = 2000;

const WIPE_COLORS: Record<
  WipeStyle,
  {
    readonly ground: number;
    /** A hatch over the ground, or none. */
    readonly hatch: number | null;
    /** The top and bottom edges, in segments that repeat these colors in order. */
    readonly stripes: readonly number[];
    readonly title: number;
    readonly stroke: number;
    readonly heightScale: number;
  }
> = {
  phase: {
    ground: surface.ink.hex,
    hatch: null,
    stripes: [accent.heroRed.hex],
    title: surface.paper.hex,
    stroke: accent.heroRed.hex,
    heightScale: 1,
  },
  // Ironheart's armor: crimson and magenta plates, gold trim and the cyan glow of her repulsors, on a night-sky band.
  levelUp: {
    ground: 0x1d1240,
    hatch: 0xe0338a,
    stripes: [accent.heroRed.hex, signal.caution.hex, 0x2fc7e8, 0xe0338a],
    title: signal.caution.hex,
    stroke: 0xe0338a,
    heightScale: 1.25,
  },
};
import { beatsFrom, type Beat } from "../../view/beats.js";
import { faceOf } from "../../view/board-model.js";
import { dealtPileParts } from "../../view/dealt-pile.js";
import { exhaustMotionsFrom, type ExhaustDirection } from "../../view/exhaust-motion.js";
import { defeatFlashesFrom, hpTicksFrom, type HpTick } from "../../view/hp-motion.js";
import { STRUCK_SHAKE_MS } from "./loose/struck.js";
import { formFactorFor, type BoardLayout, type Rect } from "../../view/layout.js";
import {
  MILL_REVEAL_HOLD_MS,
  advanceMills,
  millHiddenCount,
  millOverflowView,
  millStripLayout,
  millSummary,
  type MillReveal,
  type OpenMill,
} from "../../view/mill-reveal.js";
import { clampedProgress, lerp } from "../../view/motion-math.js";
import { warningsRoom } from "../../view/warnings-room.js";
import {
  PHASE_POP_MS,
  PHASE_WIPE_HOLD_MS,
  PHASE_WIPE_REDUCED_MS,
  phaseTransitionFrom,
  wipeTimingFor,
  wipeFrame,
  type PhaseTransition,
} from "../../view/phase-wipe.js";
import { statusGhostsFrom, statusStampsFrom, type StatusName } from "../../view/status-motion.js";
import { threatTicksFrom, type ThreatTick } from "../../view/threat-motion.js";
import { DEFEATED_BEAT_MS } from "../../view/loose-motion.js";
import {
  cardSized,
  DRAW_SPREAD_MAX_MS,
  flightOf,
  handArrivalsFrom,
  looseTravels,
  releaseMoves,
  sidewaysOn,
  travelsFrom,
  zoneKey,
  type LooseLook,
  type Travel,
} from "../../view/travel.js";
import type { FoundCard } from "../../view/found-cards.js";
import type { ShuffledPile } from "../../view/deck-shuffles.js";
import { drawShuffle, SHUFFLE_MS } from "./loose/deck-shuffle.js";
import { pileKey, type BoardFrame } from "./context.js";
import { LossCalloutStrip } from "./loss-callout.js";
import { TableChangeMotion } from "./table-change-motion.js";
import { LooseMotion, type LooseLanding } from "./loose/motion.js";
import { sameIdentity } from "../../view/table-changes.js";
import { fillCardShape, strokeCardShape } from "../../ui/card-frame.js";

/** A status pip/tag just stamped on or fading off — `character-panel.ts` reads this to animate in place. */
export interface StatusStampState {
  readonly progress: number;
  readonly remainingMs: number;
}

/** A status still fading off after `statusRemoved`, with which status it was. */
export interface StatusGhostState extends StatusStampState {
  readonly status: StatusName;
}

/** A card's flash in a status's hue as that status card leaves it. */
export interface StatusClearFlashState extends StatusStampState {
  readonly status: StatusName;
}

/** A card-shaped panel's exhaust turn in progress. */
export interface ExhaustMotionState {
  readonly direction: ExhaustDirection;
  readonly progress: number;
  readonly remainingMs: number;
}

const REFUSED_SHAKE_MS = 260;

/** An HP counting tween in progress. */
export interface HpTickState {
  readonly tick: HpTick;
  readonly progress: number;
  readonly remainingMs: number;
}

/** A Hero Red border flash in progress. */
export interface DefeatFlashState {
  readonly progress: number;
  readonly remainingMs: number;
}

/** A threat meter counting tween in progress. */
export interface ThreatTickState {
  readonly tick: ThreatTick;
  readonly progress: number;
  readonly remainingMs: number;
}

/** How long the band is on screen from its start: slide in + hold + slide out (`view/phase-wipe.ts#wipeFrame`), or
 * the reduced-motion caption's own hold, stretched the same way for a longer-holding band. */
function wipeTotalMs(holdMs: number): number {
  return appSession().settings.reducedMotion
    ? PHASE_WIPE_REDUCED_MS + (holdMs - PHASE_WIPE_HOLD_MS)
    : motion.phaseWipeMs * 2 + holdMs;
}

/** One phase/round band in `Motion.debugPhaseBandLog`. */
export interface PhaseBandLogEntry {
  readonly caption: string;
  wasDeferred: boolean;
  played: boolean;
}

interface WaitedMove {
  readonly move: Extract<GameEvent, { type: "cardMoved" }>;
  readonly at: number;
}

export class BoardMotion {
  readonly #scene: Phaser.Scene;
  /** Beats still floating, with when each started, so a redraw doesn't kill them. */
  #beats: { readonly beat: Beat; readonly startedAt: number }[] = [];
  /**
   * `cardMoved` events from the most recently landed *fresh* state, waiting
   * for the one draw that can turn them into travels — the first draw after
   * they land is the only point that has both this frame's hit rects ("where a
   * card is now") and the frame before it ("where a card was"). Consumed and
   * cleared by `startTravels`.
   */
  #pendingMoves: readonly GameEvent[] = [];
  /** The last command's events nothing else shows (`land`), and the villain phase's moves waiting for their beat. */
  #untold: ReadonlySet<GameEvent> = new Set();
  #waiting: readonly Extract<GameEvent, { type: "cardMoved" }>[] = [];
  /**
   * Every move that has waited this phase and where the rail was when its command landed. On a second watch each joins
   * there again (`#rejoining`), not before: a card may lie in one place twice in a phase.
   */
  #waited: readonly WaitedMove[] = [];
  #rejoining: readonly WaitedMove[] = [];
  /** How many beats the rail had shown at its last word, and as the last command landed. */
  #railAt = 0;
  #landedAt = 0;
  /** A command landed with the replay open and the rail has not spoken since: the table counts as behind. */
  #awaitingRail = false;
  /**
   * Hand cards whose ghost has not landed yet, by when it does: their slot stays empty until then (`isArriving`), so a
   * drawn card is seen to come from the deck rather than to be there already. Set when the command lands, before the
   * first draw that could show them, and tightened to the real landing time by `startTravels`.
   */
  #arriving = new Map<InstanceId, number>();
  /** The last clock reading `needsRedraw` looked at: a ghost starting or landing between two readings wants a redraw. */
  #lastWake = 0;
  /** A draw whose ghost could not be placed let its card go: the hand redraws once so the slot is not left empty. */
  #wakeNow = false;
  /** Travels still in flight, with when each started — the same trick as beats, so a redraw mid-flight re-derives the ghost's position instead of losing it. */
  #travels: { readonly travel: Travel; readonly startedAt: number }[] = [];
  /** Where the cards found in a pile lay over the table, until a move of theirs has been flown (`foundLeave`). */
  #foundAt: ReadonlyMap<InstanceId, Rect> = new Map();
  /** The tallest a flying card of a loose table is: a hand card. */
  #cardHeight = 0;

  /**
   * Full-table announcements ("SPIDER-MAN IS DOWN"), oldest first. Unlike a
   * beat, one only starts its clock once it is actually on screen: a hero is
   * usually defeated in the villain phase, under the walkthrough overlay, and
   * a banner that timed out behind it would be the silence it exists to end.
   */
  #banners: { readonly title: string; readonly detail: string; shownAt: number | null }[] = [];
  #bannerPoll: Phaser.Time.TimerEvent | null = null;

  /**
   * "Discard the top N, add some to your hand" resolutions (`view/mill-reveal.ts`), oldest first: a small strip across the
   * top of the table with the cards, shown one at a time and not modal. Its clock starts when it is on screen, like a banner.
   */
  #mills: { readonly reveal: MillReveal; shownAt: number | null }[] = [];
  #millPoll: Phaser.Time.TimerEvent | null = null;
  /** A reveal a choice interrupted, still collecting its cards (`advanceMills`). */
  #openMill: OpenMill | null = null;
  /** The strip's own card hover (desktop), over the pictures drawn in it; made with the first strip, gone with the last. */
  #millHover: HoverPreview | null = null;
  #millHits: HoverCardHit[] = [];
  /** Where the discard strip last stood. */
  #millPanel: Rect | null = null;
  /** Cards going toward a loss (issue #1343, `./loss-callout.ts`): drawn in the mill strip's place, after any mill. */
  readonly #loss: LossCalloutStrip;
  /** An attached card changing host, and a player card removed from the game (#1655, `./table-change-motion.ts`). */
  readonly #tables: TableChangeMotion;
  /** A command's motion on a table of loose cards (`./loose/motion.ts`); idle on every other table. */
  readonly loose: LooseMotion;

  /** The phase/round band, and the round-chip pop / toggle fade it also drives (`drawPhaseWipe`, `roundChipScale`, `toggleFadeAlpha`). */
  #phaseTransition: (WipeEntry & { readonly transition: PhaseTransition }) | null = null;
  /** Every band that was queued, kept for the e2e: a band is on screen for a moment, a record is not. */
  readonly #bandLog: PhaseBandLogEntry[] = [];
  /** False until the first state has landed: that one's band is the game's opening band. */
  #landed = false;
  /** The pending "start the delayed band" call, so a redraw inside the delay replaces it rather than doubling it. */
  #wipeStart: Phaser.Time.TimerEvent | null = null;
  /**
   * A hero's own level-up band (Ironheart's Level Up!, `view/level-up-banner.ts`): the phase band's slide, in its
   * `levelUp` colors. A slot of its own, so it never replaces a phase band or drives the round chip and phase toggle.
   */
  #levelUp: WipeEntry | null = null;
  #levelUpStart: Phaser.Time.TimerEvent | null = null;
  /** A status pip/tag freshly stamped on, by card then by status, so more than one status on the same card each animate on their own clock. */
  #statusStamps = new Map<InstanceId, Map<StatusName, number>>();
  /** Ghosts of statuses just removed, by card. A card can lose more than one status in the same batch (Toughness cancelling a status-causing attack, an effect clearing several at once). */
  #statusGhosts = new Map<InstanceId, { readonly status: StatusName; readonly startedAt: number }[]>();
  /** A card-shaped panel's exhaust turn in progress, by card. */
  #exhaustMotions = new Map<InstanceId, { readonly direction: ExhaustDirection; readonly startedAt: number }>();
  /** An HP counting tween in progress, by card. */
  #hpTicks = new Map<InstanceId, { readonly tick: HpTick; readonly startedAt: number }>();
  /** A defeat border flash in progress, by card. */
  #defeatFlashes = new Map<InstanceId, number>();
  /** Cards that just lost a status card, by when and which (the last one this batch wins the hue). */
  #statusClearFlashes = new Map<InstanceId, { readonly status: StatusName; readonly startedAt: number }>();
  /** A threat meter counting tween in progress, by scheme. */
  #threatTicks = new Map<InstanceId, { readonly tick: ThreatTick; readonly startedAt: number }>();

  /** When what waits for a card's hit is set to start. */
  #due: number | null = null;

  constructor(scene: Phaser.Scene) {
    this.#scene = scene;
    this.#loss = new LossCalloutStrip(scene);
    this.#tables = new TableChangeMotion(scene);
    this.loose = new LooseMotion(scene, () => this.#settle());
    this.loose.skipped = () => this.#dropHits();
    this.loose.release = () => this.#startWaiting();
    this.loose.unplayed = () => this.#dropStarted();
  }

  /**
   * What the last command set to show at its card's hit starts now: the card's clock runs behind the scene's when
   * frames are long.
   */
  #startWaiting(): void {
    const from = this.#due;
    if (from === null) return;
    const now = this.#scene.time.now;
    this.#due = now;
    this.#restamp(from, now);
  }

  /** Cut short with the new table already built and these started but never shown: they are not to play. */
  #dropStarted(): void {
    const from = this.#due;
    if (from === null) return;
    this.#restamp(from, Number.POSITIVE_INFINITY);
    this.#travels = this.#travels.filter((entry) => entry.startedAt < from);
  }

  #restamp(from: number, to: number): void {
    const move = <T extends { readonly startedAt: number }>(entry: T): T =>
      entry.startedAt === from ? { ...entry, startedAt: to } : entry;
    this.#beats = this.#beats.map(move);
    for (const map of [this.#hpTicks, this.#threatTicks, this.#exhaustMotions, this.#statusClearFlashes])
      for (const [id, entry] of map as Map<InstanceId, { readonly startedAt: number }>)
        map.set(id, move(entry) as never);
    for (const [id, startedAt] of this.#defeatFlashes) if (startedAt === from) this.#defeatFlashes.set(id, to);
    for (const [id, list] of this.#statusGhosts) this.#statusGhosts.set(id, list.map(move));
    for (const byStatus of this.#statusStamps.values())
      for (const [status, startedAt] of byStatus) if (startedAt === from) byStatus.set(status, to);
  }

  /**
   * A step of the villain phase's replay drew cards turned since the one before (a character exhausting to defend):
   * they turn as they do outside the phase, `delay` ms on. Its events are not landed, so only the two tables say it.
   */
  turnStep(before: GameState, after: GameState, delay: number): void {
    const startedAt = this.#scene.time.now + delay;
    for (const instance of Object.values(after.instances)) {
      const was = before.instances[instance.instanceId];
      if (!was || was.exhausted === instance.exhausted) continue;
      const direction = instance.exhausted ? "exhausting" : "readying";
      this.#exhaustMotions.set(instance.instanceId, { direction, startedAt });
    }
  }

  /** A motion on loose cards was pressed through: a redraw must not start a card's shake and flash again. */
  #dropHits(): void {
    for (const [id, { tick }] of this.#hpTicks) if (tick.kind === "damage") this.#hpTicks.delete(id);
  }

  /** Motion cut short: what was waiting for its hit is not played, the table already shows where it ends. */
  #settle(): void {
    const now = this.#scene.time.now;
    const due = (startedAt: number): boolean => startedAt <= now;
    this.#beats = this.#beats.filter((entry) => due(entry.startedAt));
    for (const map of [this.#hpTicks, this.#threatTicks, this.#exhaustMotions, this.#statusClearFlashes])
      for (const [id, entry] of map) if (!due(entry.startedAt)) map.delete(id);
    for (const [id, startedAt] of this.#defeatFlashes) if (!due(startedAt)) this.#defeatFlashes.delete(id);
    for (const [id, list] of this.#statusGhosts)
      this.#statusGhosts.set(
        id,
        list.filter((entry) => due(entry.startedAt)),
      );
    for (const byStatus of this.#statusStamps.values())
      for (const [status, startedAt] of byStatus) if (!due(startedAt)) byStatus.delete(status);
    // Moves and draws still waiting for the hit never fly: a drawn card with no ghost in the air takes its slot.
    this.#pendingMoves = [];
    for (const id of this.#arriving.keys())
      if (!this.#travels.some(({ travel }) => travel.instanceId === id)) this.#arriving.delete(id);
  }

  /** The hand-overs and removed-card reveals, for the Board to draw and for its debug hooks. */
  get tableChanges(): TableChangeMotion {
    return this.#tables;
  }

  /**
   * Takes in the table now drawn (`view/table-changes.ts`); true when it has something new to draw. A card shown as
   * removed from the game leaves any mill strip waiting, so it is shown once.
   */
  observeTable(drawn: GameState, replay: { readonly open: boolean; readonly behind: boolean }): boolean {
    const { changed, removed } = this.#tables.observe(drawn, replay);
    if (removed.size > 0) {
      const kept = (card: { readonly instanceId: InstanceId }): boolean => !removed.has(card.instanceId);
      this.#mills = this.#mills
        .map((mill) => ({
          ...mill,
          reveal: {
            ...mill.reveal,
            discarded: mill.reveal.discarded.filter(kept),
            toHand: mill.reveal.toHand.filter(kept),
          },
        }))
        .filter((mill) => mill.reveal.discarded.length > 0);
    }
    return changed;
  }

  /** The loss-pile callouts, for the board's debug hooks (`__mcBoardDebug.lossCallout`). */
  get lossCallouts(): LossCalloutStrip {
    return this.#loss;
  }

  /**
   * A new game on the same Board: Phaser reuses the scene instance, and with it this one, so the next game's first
   * state is its opening band again (`#landed`), and nothing timed in the last game carries over into it.
   */
  /**
   * True while the round/phase band (`drawPhaseWipe`) is queued, sliding or holding on screen — guided mode G5c
   * reads this before showing the spotlight/tag, so a lesson step's ring never appears under (or fights) the
   * band that is itself announcing the very phase the step is about (`docs/guided-mode.md` §4 G4c "For G5c").
   *
   * Computed fresh from the wall clock every call, **not** from whether `#phaseTransition` has been nulled out
   * yet — that only happens as a side effect of `drawPhaseWipe` actually being called again, which only happens
   * inside `BoardScene#draw`. A caller polling this every frame to notice the band clearing on its own timer
   * (`BoardGuideMount.pollBanner`) would otherwise deadlock: nothing re-triggers a redraw once the band visually
   * finishes, so `#phaseTransition` would sit stale forever and `isTransitioning()` would never flip back to
   * `false` on its own. Found in browser verification: the thwarting lesson's spotlight never appeared after round 2 began,
   * because the round-2 band's own `#phaseTransition` never got cleared without some *other*, unrelated redraw.
   */
  isTransitioning(): boolean {
    return this.#wipeRunning(this.#phaseTransition) || this.#wipeRunning(this.#levelUp);
  }

  /** Whether a card flies, a pile is shuffled or a band crosses the screen. The loose table has its own (`loose`). */
  get moving(): boolean {
    const now = this.#scene.time.now;
    return (
      this.bandShowing() ||
      this.shuffleLeft > 0 ||
      this.#tables.playing ||
      this.#travels.some(({ travel, startedAt }) => now - startedAt < travel.delayMs + travelMs(travel))
    );
  }

  /**
   * Whether a band is on screen or about to be. One held back until an overlay closes is not: beside a docked villain
   * phase it waits out the whole phase, while the table's own moments play at their beats.
   */
  bandShowing(): boolean {
    return [this.#phaseTransition, this.#levelUp].some((entry) => !entry?.deferred && this.#wipeRunning(entry));
  }

  #wipeRunning(entry: WipeEntry | null): boolean {
    if (!entry) return false;
    if (this.#opening && entry === this.#phaseTransition) return true;
    if (entry.deferred) return true; // Waiting for the table to be uncovered, still to play.
    const elapsed = this.#scene.time.now - entry.startedAt;
    if (elapsed < 0) return true; // Queued to start (the opening band's own delay, `wipeTimingFor`).
    return elapsed < wipeTotalMs(entry.holdMs);
  }

  /** Debug-only (`__mcBoardDebug.phaseBand`, e2e): the band's caption, whether it's being held for an overlay,
   * and how long it has been playing (negative while queued). `null` with no band. */
  debugPhaseBand(): { readonly caption: string; readonly deferred: boolean; readonly elapsedMs: number } | null {
    const entry = this.#phaseTransition;
    if (!entry) return null;
    return {
      caption: entry.caption,
      deferred: entry.deferred,
      elapsedMs: this.#scene.time.now - entry.startedAt,
    };
  }

  /** Debug-only (`__mcBoardDebug.openingTurn`, e2e): the first turn's stamp is up. */
  debugOpeningTurn(): boolean {
    // Also while it is still to be drawn, or held until the table is in sight.
    return this.#opening !== null || this.#phaseTransition?.transition.opening === true;
  }

  /** Debug-only (`__mcBoardDebug.phaseBandLog`, e2e): every band queued so far, whether it was held behind an overlay
   * and whether it has since been on screen. A durable record, so a test need not catch the band mid-flight. */
  debugPhaseBandLog(): readonly PhaseBandLogEntry[] {
    return this.#bandLog.map((entry) => ({ ...entry }));
  }

  reset(): void {
    this.#beats = [];
    this.#pendingMoves = [];
    this.forgetWaitingMoves();
    this.#awaitingRail = false;
    this.#travels = [];
    this.#shuffles = [];
    this.#arriving.clear();
    this.#banners = [];
    this.#bannerPoll?.remove();
    this.#bannerPoll = null;
    this.#mills = [];
    this.#openMill = null;
    this.#millPoll?.remove();
    this.#millPoll = null;
    this.#millHits = [];
    this.#millHover?.destroy();
    this.#millHover = null;
    this.#loss.reset();
    this.#tables.reset();
    this.loose.reset();
    this.#phaseTransition = null;
    this.#landed = false;
    this.#opening?.remove();
    this.#opening = null;
    this.#wipeStart?.remove();
    this.#wipeStart = null;
    this.#levelUp = null;
    this.#levelUpStart?.remove();
    this.#levelUpStart = null;
    this.#statusStamps.clear();
    this.#statusGhosts.clear();
    this.#exhaustMotions.clear();
    this.#hpTicks.clear();
    this.#defeatFlashes.clear();
    this.#statusClearFlashes.clear();
    this.#threatTicks.clear();
  }

  /** Drops the cards in motion, and nothing that is announced or counted: they are already where they went. */
  seat(): void {
    this.#beats = [];
    this.#pendingMoves = [];
    this.forgetWaitingMoves();
    this.#awaitingRail = false;
    this.#travels = [];
    this.#shuffles = [];
    this.#arriving.clear();
    this.loose.reset();
  }

  /** An announcement on screen (`"up"`), or one still to come. */
  banner(): "up" | "waiting" | null {
    const now = this.#scene.time.now;
    const next = this.#banners.find(({ shownAt }) => shownAt === null || now - shownAt < BANNER_MS);
    return next ? (next.shownAt === null ? "waiting" : "up") : null;
  }

  announce(title: string, detail: string): void {
    this.#banners.push({ title, detail, shownAt: null });
  }

  /** The loss countdown or discarded cards under the title bar, where they stand; null with neither up. */
  warningRect(): Rect | null {
    return this.#millHits.length > 0 ? this.#millPanel : (this.#loss.panel ?? null);
  }

  /**
   * Draws the oldest announcement across the table, or — while something is
   * covering the table (`visible` false) — checks back shortly so it appears
   * the moment the table is uncovered. A tap anywhere dismisses it early. `held`
   * keeps only the announcement back, for a card still changing holder.
   */
  drawBanners(
    area: Rect,
    visible: boolean,
    redraw: () => void,
    stripTaken = false,
    held = false,
    warnings?: Rect,
  ): void {
    const scene = this.#scene;
    const now = scene.time.now;
    // One strip under the title bar at a time: a loss callout waits for the mill reveal before it.
    // A removed-card strip (`table-change-motion.ts`) has the slot first: the mill and loss strips wait for it.
    if (stripTaken) {
      this.#yieldMills();
      this.#loss.yieldSlot();
    } else {
      const { width, height } = scene.scale.gameSize;
      const room = warningsRoom(warnings, area, { x: 0, y: 0, width, height });
      if (this.#drawMills(room.area, visible, redraw, room.topClear)) this.#loss.yieldSlot();
      else this.#loss.draw(room.area, visible, redraw, room.topClear);
    }
    this.#banners = this.#banners.filter((banner) => banner.shownAt === null || now - banner.shownAt < BANNER_MS);
    const banner = this.#banners[0];
    if (!banner) return;
    if (!visible || held) {
      if (this.#bannerPoll !== null) return;
      this.#bannerPoll = scene.time.delayedCall(400, () => {
        this.#bannerPoll = null;
        redraw();
      });
      return;
    }
    const firstShow = banner.shownAt === null;
    if (firstShow) {
      banner.shownAt = now;
      scene.time.delayedCall(BANNER_MS + 20, redraw);
    }

    const height = Math.max(110, Math.min(170, area.height * 0.28));
    const band: Rect = { x: area.x, y: area.y + (area.height - height) / 2, width: area.width, height };
    const g = scene.add.graphics().setDepth(1100);
    g.fillStyle(surface.ink.hex, 0.55).fillRect(area.x, area.y, area.width, area.height);
    g.fillStyle(surface.ink.hex, 0.97).fillRect(band.x, band.y, band.width, band.height);
    hatchRect(g, band, accent.heroRed.hex, 0.22, 18, 6);
    g.fillStyle(accent.heroRed.hex, 1)
      .fillRect(band.x, band.y, band.width, 6)
      .fillRect(band.x, band.y + band.height - 6, band.width, 6);

    const title = scene.add
      .text(band.x + band.width / 2, band.y + band.height * 0.42, banner.title.toUpperCase(), {
        ...textStyle(typeRole.screenTitle, surface.paper.hex),
        stroke: cssOf(accent.heroRed.hex),
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setLetterSpacing(2)
      .setDepth(1101);
    fitText(title, band.width - 48, typeRole.screenTitle.size);
    scene.add
      .text(
        band.x + band.width / 2,
        band.y + band.height * 0.78,
        `${banner.detail} · tap to continue`,
        textStyle(typeRole.emphasis, surface.paper.hex),
      )
      .setOrigin(0.5)
      .setDepth(1101);

    // Over the whole table, so a tap anywhere dismisses rather than acting on
    // a card the banner is covering. A tap, not a bare release: a swipe that ends here dismisses nothing.
    const dismiss = scene.add
      .zone(area.x, area.y, area.width, area.height)
      .setOrigin(0, 0)
      .setDepth(1102)
      .setInteractive();
    onTap(dismiss, () => {
      banner.shownAt = -Infinity;
      redraw();
    });

    if (firstShow && !appSession().settings.reducedMotion) {
      scene.tweens.add({
        targets: title,
        scale: { from: 1.35, to: title.scale },
        alpha: { from: 0, to: 1 },
        duration: 260,
        ease: "Back.easeOut",
      });
    }
  }

  /** The removed-card strip has the slot: no hover over cards not drawn, and a mill cut short starts its time over. */
  #yieldMills(): void {
    this.#millHits = [];
    this.#millHover?.destroy();
    this.#millHover = null;
    const mill = this.#mills[0];
    if (mill && mill.shownAt !== null && mill.shownAt !== -Infinity) mill.shownAt = null;
  }

  /**
   * The oldest mill reveal as a strip under the title bar (and a phone's tab rail): the cards discarded from the deck, and
   * the ones that went to hand. Held while a sheet covers the table, closed by a tap or after `MILL_REVEAL_HOLD_MS`.
   */
  #drawMills(area: Rect, visible: boolean, redraw: () => void, topClear: number): boolean {
    const scene = this.#scene;
    const now = scene.time.now;
    this.#mills = this.#mills.filter((mill) => mill.shownAt === null || now - mill.shownAt < MILL_REVEAL_HOLD_MS);
    const entry = this.#mills[0];
    const game = appSession().store.state.game;
    if (!entry || !game) {
      this.#millHits = [];
      this.#millHover?.destroy();
      this.#millHover = null;
      if (!game) this.#mills = [];
      return false;
    }
    if (!visible) {
      this.#millHits = [];
      if (this.#millPoll === null)
        this.#millPoll = scene.time.delayedCall(400, () => {
          this.#millPoll = null;
          redraw();
        });
      return true;
    }
    if (entry.shownAt === null) {
      entry.shownAt = now;
      scene.time.delayedCall(MILL_REVEAL_HOLD_MS + 20, redraw);
    }
    const { reveal } = entry;
    // A phone held sideways (about 860 x 360) is a phone too: small cards, so the strip leaves most of the table.
    const formFactor = formFactorFor(scene.scale.gameSize.width, scene.scale.gameSize.height);
    const phone = formFactor === "phone" || formFactor === "phoneLandscape";
    const layout = millStripLayout(area, topClear, reveal.discarded.length, reveal.toHand.length, phone);
    const dismiss = (): void => {
      entry.shownAt = -Infinity;
      redraw();
    };

    const { panel } = layout;
    this.#millPanel = panel;
    const g = scene.add.graphics().setDepth(1000);
    g.fillStyle(surface.ink.hex, 0.94).fillRect(panel.x, panel.y, panel.width, panel.height);
    g.lineStyle(2, accent.heroRed.hex, 1).strokeRect(panel.x, panel.y, panel.width, panel.height);
    const panelZone = scene.add
      .zone(panel.x, panel.y, panel.width, panel.height)
      .setOrigin(0, 0)
      .setDepth(1001)
      .setInteractive();
    onTap(panelZone, dismiss, "mill-reveal");

    // The same words the labels and cards say, as one line a reader can take in whole ("Discarded: A, B · To hand: B").
    const summary = millSummary(reveal, (card) => cardOf(game, card.instanceId)?.name ?? "?", {
      discarded: t("mill.discarded"),
      toHand: t("mill.toHand"),
      none: t("mill.none"),
    });
    const source = reveal.sourceInstanceId ? cardOf(game, reveal.sourceInstanceId)?.name : undefined;
    const title = scene.add
      .text(
        layout.title.x,
        layout.title.y,
        source ? `${source}: ${summary}` : summary,
        textStyle(typeRole.rowTitle, surface.paper.hex),
      )
      .setDepth(1002);
    fitText(title, layout.title.width, typeRole.rowTitle.size);

    const label = (rect: Rect, text: string, color: number): void => {
      const caption = scene.add.text(rect.x, rect.y, text, textStyle(typeRole.label, color)).setDepth(1002);
      fitText(caption, rect.width, typeRole.label.size);
    };
    label(layout.discardedLabel, t("mill.discarded"), surface.paper.hex);
    if (layout.toHandLabel) label(layout.toHandLabel, t("mill.toHand"), signal.heal.hex);

    const hits: HoverCardHit[] = [];
    const art = cardArt(scene);
    const drawCard = (instanceId: InstanceId, rect: Rect, outline: number): void => {
      const card = cardOf(game, instanceId);
      const image = drawArt(scene, art.request(scene, artFor(card, defaultFaceFor(card))), rect, { fit: "cover" });
      const frame = scene.add.graphics().setDepth(1002);
      // No scan yet (or none at all): the card's name on a plain tile, so the strip still says what was discarded.
      if (!image) fillCardShape(frame.fillStyle(surface.parchment.hex, 1), rect);
      strokeCardShape(frame.lineStyle(2, outline, 1), rect);
      if (image) image.setDepth(1002);
      else if (card) {
        const name = scene.add
          .text(rect.x + 2, rect.y + 2, card.name, {
            ...textStyle(typeRole.label, surface.ink.hex),
            wordWrap: { width: rect.width - 4 },
          })
          .setDepth(1003);
        fitText(name, rect.width - 4, typeRole.label.size);
      }
      const zone = scene.add
        .zone(rect.x, rect.y, rect.width, rect.height)
        .setOrigin(0, 0)
        .setDepth(1004)
        .setInteractive();
      onTap(zone, dismiss, `mill-card:${instanceId}`);
      hits.push({ id: instanceId, rect });
    };
    reveal.discarded.forEach((card, index) => {
      // A capped row has fewer rects than cards: the rest are in the "+N more" view.
      const rect = layout.discarded[index];
      if (rect) drawCard(card.instanceId, rect, surface.paper.hex);
    });
    reveal.toHand.forEach((card, index) => {
      const rect = layout.toHand[index];
      if (rect) drawCard(card.instanceId, rect, signal.heal.hex);
    });
    const hiddenCount = millHiddenCount(reveal, layout);
    // The tile stays whenever a row is capped, even with every card shown across the two rows (a card's return can
    // be the one without a rect): "+N more" for unseen cards, else "View all".
    if (layout.more) {
      const rect = layout.more;
      const tile = scene.add.graphics().setDepth(1002);
      tile.fillStyle(surface.parchment.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
      tile.lineStyle(2, surface.paper.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
      const text = scene.add
        .text(
          rect.x + 2,
          rect.y + rect.height / 2,
          // Two lines ("+17" over "more"): the narrow tile would cut one line short.
          (hiddenCount > 0 ? t("mill.more", { count: hiddenCount }) : t("mill.viewAll")).replace(" ", "\n"),
          {
            ...textStyle(typeRole.label, surface.ink.hex),
            align: "center",
          },
        )
        .setOrigin(0, 0.5)
        .setDepth(1003);
      fitText(text, rect.width - 4, typeRole.label.size);
      const zone = scene.add
        .zone(rect.x, rect.y, rect.width, rect.height)
        .setOrigin(0, 0)
        .setDepth(1004)
        .setInteractive();
      // Every card of the reveal in the pile view, the ones that went to hand tagged; the strip closes, the pile stays.
      const overflow = millOverflowView(reveal, t("mill.toHand"));
      onTap(
        zone,
        () => {
          dismiss();
          if (!scene.scene.isActive(SCENES.pileView))
            scene.scene.launch(SCENES.pileView, {
              from: SCENES.board,
              name: t("mill.discarded"),
              ids: overflow.ids,
              tags: overflow.tags,
            } satisfies PileViewData);
        },
        "mill-more",
      );
    }

    this.#millHits = hits;
    this.#millHover ??= new HoverPreview(scene, {
      hits: () => this.#millHits,
      area: (pointer) => screenHoverArea(scene, pointer),
      covers: replayCovers,
    });
    this.#millHover.onDraw();
    return true;
  }

  /**
   * Queues the mill reveals a list of events makes, with no other motion (the `__mcBoardDebug.millReveal` e2e hook,
   * which feeds it moves of real card instances so the strip draws as in a long mill).
   */
  queueMills(events: readonly GameEvent[]): void {
    // At most the last three wait: a long run of them would be read after the game has moved on.
    const step = advanceMills(events, this.#openMill);
    this.#openMill = step.open;
    this.#mills = [...this.#mills, ...step.reveals.map((reveal) => ({ reveal, shownAt: null }))].slice(-3);
  }

  /** How many discard strips are queued or showing (e2e hook). */
  get millStrips(): number {
    return this.#mills.length;
  }

  /**
   * Drops the strip that shows only `card`, discarded from the deck: a scene of its own shows it
   * (`view/rps-versus.ts`). By the card, since a trigger that answers the discard (Skrull Business) is what the strip
   * names as its source.
   */
  dropMillOf(card: InstanceId): void {
    this.#mills = this.#mills.filter(({ reveal }) => !reveal.discarded.every((shown) => shown.instanceId === card));
  }

  /**
   * A fresh state landed. Starts its beats now — reduced motion still gets the
   * beat, it just doesn't travel (`drawBeats`) — and holds its moves for the
   * next draw. Also starts every other timed motion this batch of events
   * carries: the phase/round band, a status stamp or ghost, an exhaust turn,
   * an HP or threat count, a defeat flash.
   *
   * `untold` are the events nothing else shows: a villain phase told step by step on the table shows its own
   * (`eventsBeforePhase`), so their numbers, counts, stamps and turns don't start here.
   */
  land(
    events: readonly GameEvent[],
    game?: GameState,
    loose: LooseLanding | null = null,
    untold: readonly GameEvent[] = events,
  ): void {
    const landedAt = this.#scene.time.now;
    const plan = game ? this.loose.land(events, game, loose) : null;
    // What a card in motion changes is shown when it hits.
    const now = landedAt + (plan?.releaseAt ?? 0);
    this.#due = plan && plan.releaseAt > 0 ? now : null;
    if (game) this.#loss.land(events, game);
    if (game) this.#tables.land(events, game, plan?.flown);
    this.#beats = beatsFrom(untold)
      .filter((beat) => !plan?.burst.has(beat.anchor) && !plan?.flown.has(beat.anchor))
      .map((beat) => ({ beat, startedAt: now }));
    // A card passing from one character to another has its own, longer flight (`observeTable`), not the chip's travel.
    this.#pendingMoves = events.filter(
      (event) =>
        !(event.type === "cardMoved" && plan?.flown.has(event.instanceId)) &&
        !(
          event.type === "cardMoved" &&
          event.from.kind === "attachment" &&
          event.to.kind === "attachment" &&
          event.from.hostInstanceId !== event.to.hostInstanceId &&
          !(game && sameIdentity(game, event.from.hostInstanceId, event.to.hostInstanceId))
        ),
    );
    this.#holdDrawnCards(events, now);
    this.#untold = new Set(untold);
    this.#landedAt = this.#railAt;
    this.queueMills(events);

    const transition = phaseTransitionFrom(events);
    if (transition) {
      const timing = wipeTimingFor(!this.#landed, motion.screenFadeMs);
      const log: PhaseBandLogEntry = { caption: transition.caption, wasDeferred: false, played: false };
      this.#bandLog.push(log);
      this.#phaseTransition = {
        transition,
        caption: transition.caption,
        startedAt: landedAt + timing.delayMs,
        holdMs: timing.holdMs,
        deferred: false,
        log,
      };
    }
    this.#landed = true;

    for (const stamp of statusStampsFrom(untold)) {
      const byStatus = this.#statusStamps.get(stamp.instanceId) ?? new Map<StatusName, number>();
      byStatus.set(stamp.status, now);
      this.#statusStamps.set(stamp.instanceId, byStatus);
      // A status re-given the instant it stopped fading is no longer a ghost — it's back.
      const ghosts = this.#statusGhosts.get(stamp.instanceId);
      if (ghosts)
        this.#statusGhosts.set(
          stamp.instanceId,
          ghosts.filter((ghost) => ghost.status !== stamp.status),
        );
    }
    for (const ghost of statusGhostsFrom(untold)) {
      const list = this.#statusGhosts.get(ghost.instanceId) ?? [];
      this.#statusGhosts.set(ghost.instanceId, [
        ...list.filter((entry) => entry.status !== ghost.status),
        { status: ghost.status, startedAt: now },
      ]);
      this.#statusClearFlashes.set(ghost.instanceId, { status: ghost.status, startedAt: now });
    }

    for (const exhaust of exhaustMotionsFrom(untold))
      // One that attacks is shown exhausted once it is home: a turn played while it is away would be over unseen.
      if (!this.loose.tiltsHome(exhaust.instanceId))
        this.#exhaustMotions.set(exhaust.instanceId, { direction: exhaust.direction, startedAt: now });
    for (const tick of hpTicksFrom(untold)) this.#hpTicks.set(tick.instanceId, { tick, startedAt: now });
    for (const id of defeatFlashesFrom(untold)) this.#defeatFlashes.set(id, now);
    for (const tick of threatTicksFrom(untold)) this.#threatTicks.set(tick.schemeInstanceId, { tick, startedAt: now });
  }

  /** The villain phase's motion flies these cards itself. */
  dropTravels(ids: ReadonlySet<InstanceId>): void {
    this.#pendingMoves = this.#pendingMoves.filter((event) => event.type !== "cardMoved" || !ids.has(event.instanceId));
    this.#travels = this.#travels.filter((entry) => !ids.has(entry.travel.instanceId));
    this.#waiting = this.#waiting.filter((move) => !ids.has(move.instanceId));
  }

  /** Whether a villain phase's move still waits for its beat. */
  get hasWaitingMoves(): boolean {
    return this.#waiting.length > 0;
  }

  /** The phase was closed: what still waited is already where it lies. */
  forgetWaitingMoves(): void {
    this.#waiting = [];
    this.#foundAt = new Map();
    this.#waited = [];
    this.#rejoining = [];
    this.#railAt = 0;
  }

  /** Watch again: the phase's moves wait for their beats once more. Skipped out of (`again` false), none is left to. */
  rewindMoves(again: boolean): void {
    this.#waiting = [];
    this.#rejoining = again ? this.#waited : [];
  }

  /**
   * The Board hears a command before the rail does, and draws while the rail still says it has caught up (a paused
   * phase): until the rail's next word (`heardRail`) nothing of that command is shown to have happened.
   */
  awaitRail(): void {
    this.#awaitingRail = true;
  }

  /** The rail has shown `beats` of the phase. */
  heardRail(beats: number): void {
    this.#awaitingRail = false;
    this.#railAt = beats;
    const joins = this.#rejoining.filter(({ at }) => at <= beats);
    if (joins.length === 0) return;
    this.#rejoining = this.#rejoining.filter(({ at }) => at > beats);
    this.#waiting = [...this.#waiting, ...joins.map(({ move }) => move)];
  }

  /** Whether a waiting move has happened on the table `zoneNow` reads, so it is worth a draw. */
  hasDueMoves(zoneNow: (id: InstanceId) => ZoneId | null): boolean {
    return releaseMoves(this.#waiting, zoneNow).due.length > 0;
  }

  /**
   * The moves to fly on this draw. While the table is `behind` the engine, what the phase tells waits until the table
   * drawn shows it (`zoneNow`, null while the table to hold is not up yet); once it has caught up, what waited flies.
   */
  #movesDue(table: { readonly zoneNow: ((id: InstanceId) => ZoneId | null) | null } | null): readonly GameEvent[] {
    const behind = this.#awaitingRail ? { zoneNow: null } : table;
    const pending = this.#pendingMoves;
    this.#pendingMoves = [];
    if (!behind && this.#waiting.length === 0) return pending;
    const now: GameEvent[] = [];
    for (const event of pending) {
      if (event.type !== "cardMoved" || !behind || this.#untold.has(event)) now.push(event);
      else {
        this.#waiting = [...this.#waiting, event];
        // One that lands during a second watch belongs after all the phase had already.
        const at = Math.max(this.#landedAt, this.#waited.at(-1)?.at ?? 0);
        this.#waited = [...this.#waited, { move: event, at }];
        // Its hand slot is not held for a flight that is still to come.
        if (this.#arriving.delete(event.instanceId)) this.#wakeNow = true;
      }
    }
    const live = appSession().store.state.game;
    const zoneNow = behind ? behind.zoneNow : live ? (id: InstanceId) => locateCard(live, id) : null;
    if (!zoneNow) return now;
    const { due, waiting } = releaseMoves(this.#waiting, zoneNow);
    this.#waiting = behind ? waiting : [];
    const at = this.#scene.time.now;
    for (const move of due) if (move.to.kind === "hand") this.#arriving.set(move.instanceId, at);
    return [...now, ...due];
  }

  /** The status pip/tag at `instanceId` for `status`, if it was just given and is still within its stamp window. */
  statusStamp(instanceId: InstanceId, status: StatusName): StatusStampState | null {
    if (appSession().settings.reducedMotion) return null;
    const byStatus = this.#statusStamps.get(instanceId);
    const startedAt = byStatus?.get(status);
    if (startedAt === undefined) return null;
    const elapsed = this.#scene.time.now - startedAt;
    if (elapsed < 0) return null;
    if (elapsed >= motion.statusStampMs) {
      byStatus!.delete(status);
      return null;
    }
    return { progress: clampedProgress(elapsed, motion.statusStampMs), remainingMs: motion.statusStampMs - elapsed };
  }

  /** Ghosts of statuses this card just lost, still fading — the real pip is already gone from `panel.statuses`. */
  statusGhosts(instanceId: InstanceId): readonly StatusGhostState[] {
    if (appSession().settings.reducedMotion) return [];
    const list = this.#statusGhosts.get(instanceId);
    if (!list || list.length === 0) return [];
    const now = this.#scene.time.now;
    const live = list.filter((ghost) => now - ghost.startedAt < motion.statusClearMs);
    if (live.length !== list.length) this.#statusGhosts.set(instanceId, live);
    return live
      .filter((ghost) => ghost.startedAt <= now)
      .map((ghost) => ({
        status: ghost.status,
        progress: clampedProgress(now - ghost.startedAt, motion.statusClearMs),
        remainingMs: motion.statusClearMs - (now - ghost.startedAt),
      }));
  }

  /** The card's flash in the hue of a status card it just lost, if still running. */
  statusClearFlash(instanceId: InstanceId): StatusClearFlashState | null {
    if (appSession().settings.reducedMotion) return null;
    const entry = this.#statusClearFlashes.get(instanceId);
    if (!entry) return null;
    const elapsed = this.#scene.time.now - entry.startedAt;
    if (elapsed < 0) return null;
    if (elapsed >= motion.statusClearMs) {
      this.#statusClearFlashes.delete(instanceId);
      return null;
    }
    return {
      status: entry.status,
      progress: clampedProgress(elapsed, motion.statusClearMs),
      remainingMs: motion.statusClearMs - elapsed,
    };
  }

  /** A card-shaped panel's exhaust turn in progress, if any. */
  exhaustMotion(instanceId: InstanceId): ExhaustMotionState | null {
    if (appSession().settings.reducedMotion) return null;
    const entry = this.#exhaustMotions.get(instanceId);
    if (!entry) return null;
    const elapsed = this.#scene.time.now - entry.startedAt;
    if (elapsed < 0) return null;
    if (elapsed >= motion.exhaustTurnMs) {
      this.#exhaustMotions.delete(instanceId);
      return null;
    }
    return {
      direction: entry.direction,
      progress: clampedProgress(elapsed, motion.exhaustTurnMs),
      remainingMs: motion.exhaustTurnMs - elapsed,
    };
  }

  /** An HP counting tween in progress for this card, if any. */
  hpTick(instanceId: InstanceId): HpTickState | null {
    if (appSession().settings.reducedMotion) return null;
    const entry = this.#hpTicks.get(instanceId);
    if (!entry) return null;
    const elapsed = this.#scene.time.now - entry.startedAt;
    if (elapsed < 0) return null;
    if (elapsed >= motion.damageMs) {
      // A hit on a table of loose cards shakes for longer than it counts, and may wait for its blow (`struckAt`).
      if (elapsed >= STRUCK_SHAKE_MS + this.loose.struckDelay(instanceId)) this.#hpTicks.delete(instanceId);
      return null;
    }
    return {
      tick: entry.tick,
      progress: clampedProgress(elapsed, motion.damageMs),
      remainingMs: motion.damageMs - elapsed,
    };
  }

  /** The character a refused drag shook last, and when. */
  #refused: { readonly id: InstanceId; readonly at: number } | null = null;

  /** A drag of this character came to nothing (it is exhausted): it shakes on the next draw. */
  refuseDrag(id: InstanceId): void {
    this.#refused = { id, at: this.#scene.time.now };
  }

  /** What is left of this card's shake, from damage or from a drag it refused; null when it stands still. */
  nudgeMs(id: InstanceId): number | null {
    if (appSession().settings.reducedMotion) return null;
    const left = this.#refused?.id === id ? this.#refused.at + REFUSED_SHAKE_MS - this.#scene.time.now : 0;
    if (left > 0) return left;
    const tick = this.hpTick(id);
    return tick?.tick.kind === "damage" ? tick.remainingMs : null;
  }

  /**
   * How far this card is into the shake and flash of the damage it took (negative: its blow is still that far off);
   * null when it has none to play. On a table of loose cards only (`loose/struck-card.ts`).
   */
  struckAt(id: InstanceId): number | null {
    if (appSession().settings.reducedMotion) return null;
    const entry = this.#hpTicks.get(id);
    if (entry?.tick.kind !== "damage" || this.#scene.time.now < entry.startedAt) return null;
    const at = this.#scene.time.now - entry.startedAt - this.loose.struckDelay(id);
    return at < STRUCK_SHAKE_MS ? at : null;
  }

  /** A Hero Red border flash for a character just defeated, if this panel is still the one being drawn. */
  defeatFlash(instanceId: InstanceId): DefeatFlashState | null {
    if (appSession().settings.reducedMotion) return null;
    const startedAt = this.#defeatFlashes.get(instanceId);
    if (startedAt === undefined) return null;
    const duration = motion.damageMs * 1.5;
    const elapsed = this.#scene.time.now - startedAt;
    if (elapsed < 0) return null;
    if (elapsed >= duration) {
      this.#defeatFlashes.delete(instanceId);
      return null;
    }
    return { progress: clampedProgress(elapsed, duration), remainingMs: duration - elapsed };
  }

  /** The threat meter's counting tween in progress for this scheme, if any. */
  threatTick(schemeInstanceId: InstanceId): ThreatTickState | null {
    if (appSession().settings.reducedMotion) return null;
    const entry = this.#threatTicks.get(schemeInstanceId);
    if (!entry) return null;
    const elapsed = this.#scene.time.now - entry.startedAt;
    if (elapsed < 0) return null;
    if (elapsed >= motion.threatMs) {
      this.#threatTicks.delete(schemeInstanceId);
      return null;
    }
    return {
      tick: entry.tick,
      progress: clampedProgress(elapsed, motion.threatMs),
      remainingMs: motion.threatMs - elapsed,
    };
  }

  /**
   * The chrome's round chip pop, if the round just changed to `round`: pops
   * 1.25 -> 1 over `PHASE_POP_MS`. Null once it's settled (draw the chip at
   * its resting scale) or under reduced motion. Returns progress/remaining
   * rather than a bare scale — like every other motion here, `chrome.ts`
   * schedules its own tween for what's left, so the pop keeps animating
   * between the (infrequent) redraws that recompute it.
   */
  roundChipPop(round: number): StatusStampState | null {
    if (appSession().settings.reducedMotion) return null;
    const entry = this.#phaseTransition;
    if (!entry || entry.transition.round === null || entry.transition.round !== round) return null;
    // The opening band starts late (`wipeTimingFor`); until it does, the pop is simply at its beginning.
    const elapsed = Math.max(0, this.#scene.time.now - entry.startedAt);
    if (elapsed >= PHASE_POP_MS) return null;
    return { progress: clampedProgress(elapsed, PHASE_POP_MS), remainingMs: PHASE_POP_MS - elapsed };
  }

  /**
   * The phase toggle's active-side fade-in, if the phase just turned to
   * `phase`: fades 0 -> 1 over `PHASE_POP_MS`. Null once settled, for the
   * side that isn't newly active, and under reduced motion.
   */
  toggleFade(phase: "player" | "villain"): StatusStampState | null {
    if (appSession().settings.reducedMotion) return null;
    const entry = this.#phaseTransition;
    if (!entry || entry.transition.to !== phase) return null;
    // The opening band starts late (`wipeTimingFor`); until it does, the pop is simply at its beginning.
    const elapsed = Math.max(0, this.#scene.time.now - entry.startedAt);
    if (elapsed >= PHASE_POP_MS) return null;
    return { progress: clampedProgress(elapsed, PHASE_POP_MS), remainingMs: PHASE_POP_MS - elapsed };
  }

  /** The first turn's stamp, while it plays on a table of loose cards. */
  #opening: OpeningTurn | null = null;

  /**
   * The full-width band that wipes across the table when the phase or round
   * turns: a slide in, a hold, a slide out, all recomputed from the
   * transition's own start time so a redraw mid-flight resumes rather than
   * restarts. Non-blocking — nothing here is ever made interactive, so a tap
   * during the wipe reaches whatever it would have reached anyway — and drawn
   * at a high depth so it always reads over the table.
   *
   * Reduced motion drops the slide entirely: the band appears in place,
   * holds for `PHASE_WIPE_REDUCED_MS`, and disappears — the same "keep the
   * information, drop the movement" rule every other motion in this file
   * follows.
   */
  drawPhaseWipe(area: Rect, isCovered: () => boolean, table?: OpeningTable): void {
    // The new tables stamp the first turn instead of wiping a band across it.
    if (table && this.#phaseTransition?.transition.opening) this.#playOpening(area, isCovered, table);
    else {
      // Changed to a table without one partway: the stamp is over.
      this.#opening?.remove();
      this.#opening = null;
      this.#playWipe("phase", area, isCovered);
    }
    this.#playWipe("levelUp", area, isCovered);
  }

  #playOpening(area: Rect, isCovered: () => boolean, table: OpeningTable): void {
    const entry = this.#phaseTransition!;
    const scene = this.#scene;
    this.#wipeStart?.remove();
    this.#wipeStart = null;
    this.#opening?.remove();
    if (isCovered()) {
      // Held until the table is in sight, as a band is, so none of it is spent unseen.
      entry.deferred = true;
      entry.log.wasDeferred = true;
      this.#wipeStart = scene.time.delayedCall(250, () => {
        this.#wipeStart = null;
        if (this.#phaseTransition === entry) this.#playOpening(area, isCovered, table);
      });
      return;
    }
    entry.deferred = false;
    entry.log.played = true;
    this.#opening ??= new OpeningTurn(motion.screenFadeMs, appSession().settings.reducedMotion);
    this.#opening.draw(scene, area, table.buttons, table.words, () => this.skipOpening());
  }

  /** One frame of the first turn's stamp. */
  update(delta: number): void {
    if (!this.#opening || this.#phaseTransition?.deferred) return;
    this.#opening.advance(delta);
    markRenderDirty();
    if (this.#opening.done) this.skipOpening();
  }

  /** Puts the first turn's opening in place at once. True where the press that asked is spent on that. */
  skipOpening(): boolean {
    if (!this.#opening) return false;
    const holds = this.#opening.skip();
    this.#opening = null;
    this.#phaseTransition = null;
    return holds;
  }

  /**
   * Queues a hero's level-up band (`caption`: "IRONHEART LEVELS UP! · VERSION 2 OF 3"). It plays once any phase band
   * already on screen has gone, so the two never share the table, and it holds a little longer than a phase band.
   */
  announceLevelUp(caption: string): void {
    const now = this.#scene.time.now;
    const phase = this.#phaseTransition;
    const after = phase && !phase.deferred ? phase.startedAt + wipeTotalMs(phase.holdMs) : now;
    const log: PhaseBandLogEntry = { caption, wasDeferred: false, played: false };
    this.#bandLog.push(log);
    this.#levelUp = { caption, startedAt: Math.max(now, after), holdMs: LEVEL_UP_HOLD_MS, deferred: false, log };
  }

  /** One band's slide in, hold and slide out (see `drawPhaseWipe`), for the phase band or the level-up band. */
  #playWipe(slot: WipeStyle, area: Rect, isCovered: () => boolean): void {
    const current = (): WipeEntry | null => (slot === "phase" ? this.#phaseTransition : this.#levelUp);
    const clear = (): void => {
      if (slot === "phase") this.#phaseTransition = null;
      else this.#levelUp = null;
    };
    const setTimer = (timer: Phaser.Time.TimerEvent | null): void => {
      if (slot === "phase") this.#wipeStart = timer;
      else this.#levelUpStart = timer;
    };
    const covered = isCovered();
    const entry = current();
    if (!entry) return;
    const scene = this.#scene;
    const reduced = appSession().settings.reducedMotion;

    (slot === "phase" ? this.#wipeStart : this.#levelUpStart)?.remove();
    setTimer(null);
    if (entry.deferred && !covered) {
      // The overlay just went: the band plays now, from its start, rather than having spent itself unseen.
      entry.deferred = false;
      entry.startedAt = scene.time.now;
      entry.log.played = true;
    }
    const elapsed = scene.time.now - entry.startedAt;
    if (covered && elapsed >= 0 && !entry.deferred && elapsed < wipeTotalMs(entry.holdMs)) {
      // Its time came under an overlay (the villain phase walkthrough stays up into the next player phase until
      // the player continues or skips it). Hold it, checking back, so ROUND N · PLAYER PHASE plays in full once
      // it's gone — however far it had got underneath: on a slow machine the first draw that sees the overlay can
      // land well after the band started.
      entry.deferred = true;
      entry.log.wasDeferred = true;
    }
    if (!entry.deferred && elapsed >= 0 && !entry.log.wasDeferred) entry.log.played = true;
    if (entry.deferred) {
      setTimer(
        scene.time.delayedCall(250, () => {
          setTimer(null);
          if (current() === entry) this.#playWipe(slot, area, isCovered);
        }),
      );
      return;
    }
    if (elapsed < 0) {
      // Not yet: the opening band waits for the Board to be on screen. Nothing else will redraw the table at that
      // moment, so the band starts itself — unless a redraw gets here first, which re-arms this.
      setTimer(
        scene.time.delayedCall(-elapsed, () => {
          setTimer(null);
          if (current() === entry) this.#playWipe(slot, area, isCovered);
        }),
      );
      return;
    }

    if (reduced) {
      // The plain caption holds as much longer as the sliding band does.
      const reducedMs = PHASE_WIPE_REDUCED_MS + (entry.holdMs - PHASE_WIPE_HOLD_MS);
      if (elapsed >= reducedMs) {
        clear();
        return;
      }
      const container = this.#drawWipeBand(area, entry.caption, slot, area.x);
      scene.time.delayedCall(reducedMs - elapsed, () => container.destroy());
      return;
    }

    const frame = wipeFrame(elapsed, motion.phaseWipeMs, entry.holdMs);
    if (!frame) {
      clear();
      return;
    }

    const startX =
      frame.stage === "in"
        ? lerp(-area.width, 0, frame.progress)
        : frame.stage === "out"
          ? lerp(0, area.width, frame.progress)
          : 0;
    const container = this.#drawWipeBand(area, entry.caption, slot, area.x + startX);

    const slideOut = (): void => {
      if (!container.active) return;
      scene.tweens.add({
        targets: container,
        x: area.x + area.width,
        duration: motion.phaseWipeMs,
        ease: "Quad.easeIn",
      });
    };

    if (frame.stage === "in") {
      scene.tweens.add({
        targets: container,
        x: area.x,
        duration: frame.remainingMs,
        ease: "Quad.easeOut",
        onComplete: () => scene.time.delayedCall(entry.holdMs, slideOut),
      });
    } else if (frame.stage === "hold") {
      scene.time.delayedCall(frame.remainingMs, slideOut);
    } else {
      scene.tweens.add({
        targets: container,
        x: area.x + area.width,
        duration: frame.remainingMs,
        ease: "Quad.easeIn",
      });
    }
  }

  /** The band's own graphics and caption, as one container positioned at `(x, centeredY)`. */
  #drawWipeBand(area: Rect, caption: string, style: WipeStyle, x: number): Phaser.GameObjects.Container {
    const scene = this.#scene;
    const colors = WIPE_COLORS[style];
    const height = Math.max(64, Math.min(96, area.height * 0.16)) * colors.heightScale;
    const y = area.y + (area.height - height) / 2;

    const g = scene.add.graphics();
    g.fillStyle(colors.ground, 0.96).fillRect(0, 0, area.width, height);
    if (colors.hatch !== null) hatchRect(g, { x: 0, y: 0, width: area.width, height }, colors.hatch, 0.3, 18, 6);
    // The edge stripes: one color, or a repeating run of colored segments.
    const segments = colors.stripes.length === 1 ? 1 : Math.max(1, Math.ceil(area.width / 64));
    const segment = area.width / segments;
    for (let i = 0; i < segments; i++) {
      g.fillStyle(colors.stripes[i % colors.stripes.length]!, 1)
        .fillRect(i * segment, 0, segment, 5)
        .fillRect(i * segment, height - 5, segment, 5);
    }
    const text = scene.add
      .text(area.width / 2, height / 2, caption, {
        ...textStyle(typeRole.screenTitle, colors.title),
        stroke: cssOf(colors.stroke),
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setLetterSpacing(2);
    fitText(text, area.width - 64, typeRole.screenTitle.size);
    if (style === "levelUp" && !appSession().settings.reducedMotion) {
      // Her outline runs through the band's colors while it crosses, like a power surge.
      scene.tweens.addCounter({
        from: 0,
        to: colors.stripes.length * 4,
        duration: LEVEL_UP_HOLD_MS + motion.phaseWipeMs,
        onUpdate: (tween) => {
          const at = Math.floor(tween.getValue() ?? 0) % colors.stripes.length;
          if (text.active) text.setStroke(cssOf(colors.stripes[at]!), 5);
        },
      });
    }

    return scene.add.container(x, y, [g, text]).setDepth(style === "levelUp" ? 1160 : 1150);
  }

  /**
   * Holds each card drawn into the player's hand out of its slot until its ghost lands. The latest a ghost can land is
   * known now (the draw's whole spread plus one flight), which is all the first draw needs; `startTravels` replaces it
   * with the real time, or lets the card go if no ghost could be placed. Nothing is held under reduced motion.
   */
  #holdDrawnCards(events: readonly GameEvent[], now: number): void {
    const perspectiveId = appSession().store.state.perspectiveId;
    if (perspectiveId === null || appSession().settings.reducedMotion) return;
    for (const instanceId of handArrivalsFrom(events, perspectiveId))
      this.#arriving.set(instanceId, now + DRAW_SPREAD_MAX_MS + motion.cardDrawMs);
  }

  /** Whether this hand card is still in flight from the deck: the hand leaves its slot empty and the ghost fills it. */
  isArriving(instanceId: InstanceId): boolean {
    // One on its way out, on a table of loose cards, keeps its place empty the same way.
    if (this.loose.hidesInHand(instanceId)) return true;
    const landsAt = this.#arriving.get(instanceId);
    return landsAt !== undefined && landsAt > this.#scene.time.now && !appSession().settings.reducedMotion;
  }

  /**
   * Whether a ghost started or landed since the last look, so the board redraws to start it or to show the card it was
   * carrying. Ghosts are redrawn from their own clock (`renderTravels`) but nothing else asks for that redraw.
   */
  needsRedraw(): boolean {
    const now = this.#scene.time.now;
    const last = this.#lastWake;
    this.#lastWake = now;
    if (this.#wakeNow) {
      this.#wakeNow = false;
      return true;
    }
    const crossed = (at: number): boolean => at > last && at <= now;
    for (const [instanceId, landsAt] of this.#arriving) {
      if (landsAt <= now) this.#arriving.delete(instanceId);
    }
    return this.#travels.some(
      ({ travel, startedAt }) =>
        crossed(startedAt + travel.delayMs) || crossed(startedAt + travel.delayMs + travelMs(travel)),
    );
  }

  /** Cards on their way back into their pile are out of it again (Peek, and straight back): that flight ends. */
  foundRise(cards: readonly FoundCard[]): void {
    const rising = new Set(cards.map((card) => `found-${card.instanceId}`));
    this.#travels = this.#travels.filter(({ travel }) => !rising.has(travel.id));
  }

  /**
   * The cards found in a pile are off the table: answered, or put aside for a look at it. One still in its pile flies
   * back into it, and one the answer moved leaves from where it lay.
   */
  foundLeave(
    cards: readonly FoundCard[],
    lay: ReadonlyMap<InstanceId, Rect>,
    layout: BoardLayout,
    frame: BoardFrame,
    /** The window the row scrolled in: one scrolled out of it was not seen, and does not fly back. */
    row: Rect | null = null,
  ): void {
    // They were just seen large: a strip of the ones discarded would only cover the table again.
    this.#mills = this.#mills.filter(({ reveal }) => !reveal.discarded.every((card) => lay.has(card.instanceId)));
    const { game } = appSession().store.state;
    if (!game || appSession().settings.reducedMotion) return;
    const startedAt = this.#scene.time.now;
    const moved = new Map<InstanceId, Rect>();
    for (const card of cards) {
      const from = lay.get(card.instanceId);
      // A villain is in no zone of its own.
      const now = locateCard(game, card.instanceId) ?? (card.place ? card.pile : null);
      if (!from || !now) continue;
      if (zoneKey(now) !== zoneKey(card.pile)) {
        moved.set(card.instanceId, from);
        continue;
      }
      if (row && !clipHoverRect(from, row)) continue;
      const to = this.homeOf(card, layout, frame);
      if (!to) continue;
      const travel: Travel = {
        id: `found-${card.instanceId}`,
        instanceId: card.instanceId,
        from,
        to,
        delayMs: 0,
        draw: false,
        facedown: false,
        shown: true,
        picture: card.art ?? card.back,
        spare: card.back,
        ...(card.facedown ? { turnsTo: card.back } : {}),
        art: null,
      };
      this.#travels.push({ travel, startedAt });
    }
    // One the player took back is where it was before the question, and no move of its own will come for it.
    const told = new Set(
      [...this.#pendingMoves, ...this.#waiting].flatMap((event) =>
        event.type === "cardMoved" ? [event.instanceId] : [],
      ),
    );
    this.#foundAt = new Map([...this.#foundAt, ...moved].filter(([id]) => told.has(id)));
  }

  /** Piles shuffled, in the order told; one with no start yet waits for the cards that were out of it. */
  #shuffles: { readonly pile: ShuffledPile; startedAt: number | null }[] = [];
  #shufflesPlayed = 0;
  /** How many shuffles have begun on the screen, for tests. */
  get shufflesPlayed(): number {
    return this.#shufflesPlayed;
  }

  /** `piles` were shuffled by the command that just landed. What still plays goes on. */
  shuffle(piles: readonly ShuffledPile[]): void {
    if (appSession().settings.reducedMotion) return;
    this.#shuffles.push(...piles.map((pile) => ({ pile, startedAt: null })));
  }

  /** Each card in the air and where it took off, for tests. */
  get flights(): readonly (readonly [InstanceId, Rect])[] {
    return this.#travels.map(({ travel }) => [travel.instanceId, travel.from]);
  }

  /** How long until the last of them is over; 0 with none on the table. */
  get shuffleLeft(): number {
    const now = this.#scene.time.now;
    return Math.max(0, ...this.#shuffles.map(({ startedAt }) => (startedAt ?? now) + SHUFFLE_MS - now));
  }

  /**
   * Each shuffled pile, once the cards that were out of it are back; on one the table does not draw, none. `under`
   * cards about to be held up over the table, they are drawn as the table's own.
   */
  renderShuffles(frame: BoardFrame, under = false): void {
    // The old table is still shown: nothing has come back yet.
    if (this.loose.holding) return;
    const now = this.#scene.time.now;
    this.#shuffles = this.#shuffles.filter(
      ({ pile, startedAt }) => pileDrawn(pile.zone, frame) && (startedAt === null || now - startedAt < SHUFFLE_MS),
    );
    for (const shuffle of this.#shuffles) {
      const lies = pileDrawn(shuffle.pile.zone, frame)!;
      if (shuffle.startedAt === null) {
        const landed = this.#travels.map(({ travel, startedAt }) => startedAt + travel.delayMs + travelMs(travel));
        shuffle.startedAt = Math.max(now, ...landed);
        this.#scene.time.delayedCall(shuffle.startedAt - now, () => {
          if (!this.#shuffles.includes(shuffle)) return;
          this.#shufflesPlayed += 1;
          appSession().music?.playAnimationSound("deck-shuffle");
        });
      }
      const { back } = shuffle.pile;
      drawShuffle(this.#scene, cardSized(lies, lies.height), back, now - shuffle.startedAt, under ? 0 : 890);
    }
  }

  /**
   * Where a card asked about over the table belongs: its pile, or its own place in play, or the card that stands for
   * it.
   */
  homeOf({ instanceId, pile, place }: FoundCard, layout: BoardLayout, frame: BoardFrame): Rect | null {
    const at = place && (frame.hitRects.get(instanceId) ?? (place.near ? frame.hitRects.get(place.near) : undefined));
    return at ? cardSized(at, layout.zones.hand?.height ?? at.height) : this.pileRect(pile, layout, frame);
  }

  /** Where a card out of `zone` comes from on this draw: its pile, or what stands for one not on the screen. */
  pileRect(zone: ZoneId, layout: BoardLayout, frame: BoardFrame): Rect | null {
    const { perspectiveId } = appSession().store.state;
    const scenario =
      zone.kind === "scenarioDeck" ? frame.pileRects.get(pileKey(zone.kind, undefined, zone.name)) : null;
    const pile = scenario ?? (perspectiveId === null ? null : pileAnchor(zone, layout, perspectiveId, frame));
    // Another player's piles are stood for by their whole panel, which is no size for a card.
    return pile && cardSized(pile, layout.zones.hand?.height ?? pile.height);
  }

  /**
   * Consumes the pending moves (if this is the first draw since they landed)
   * and turns them into travels, using `previous` for "where a card was" and
   * `current` for "where it is now". A no-op — cheaply, since nothing is
   * pending — on every redraw the command didn't cause (resize, focus
   * movement, a tab switch).
   */
  startTravels(
    previous: BoardFrame,
    current: BoardFrame,
    layout: BoardLayout,
    {
      replaying = false,
      spotlit = () => false,
      behind = null,
    }: {
      replaying?: boolean;
      spotlit?: (instanceId: InstanceId) => boolean;
      behind?: { readonly zoneNow: ((id: InstanceId) => ZoneId | null) | null } | null;
    } = {},
  ): void {
    // While the old table is still shown, what moved has nowhere new to land yet.
    if ((this.#pendingMoves.length === 0 && this.#waiting.length === 0) || this.loose.holding) return;
    const due = this.#movesDue(behind);
    // A card picked and discarded has a longer way of its own on a table of loose cards.
    const events = due.filter(
      (event) => !(layout.looseCards && event.type === "cardMoved" && this.#tables.chosen.has(event.instanceId)),
    );
    const foundAt = this.#foundAt;
    // A move that still waits for the table leaves from there once it is due.
    const gone = new Set(due.flatMap((event) => (event.type === "cardMoved" ? [event.instanceId] : [])));
    this.#foundAt = new Map([...foundAt].filter(([id]) => !gone.has(id)));
    if (events.length === 0) return;

    const perspectiveId = appSession().store.state.perspectiveId;
    if (perspectiveId === null) return;

    const anchorBefore = (instanceId: InstanceId, zone: ZoneId): Rect | null =>
      this.loose.droppedFrom(instanceId) ??
      foundAt.get(instanceId) ??
      previous.hitRects.get(instanceId) ??
      pileAnchor(zone, layout, perspectiveId, previous);
    // A card dealt facedown flies to its player's pile even when it is already in play by now (dealt and revealed in
    // one command): the pile's place, never the card's.
    const anchorAfter = (instanceId: InstanceId, zone: ZoneId): Rect | null =>
      zone.kind === "dealtEncounter"
        ? pileAnchor(zone, layout, perspectiveId, current)
        : (current.hitRects.get(instanceId) ?? pileAnchor(zone, layout, perspectiveId, current));
    // Only a scan already on the GPU — never a fresh request, which would ask the network for a card just to
    // decorate a 220ms ghost that will usually finish before the fetch does. `scene.textures.exists` is exactly
    // the same check `card-art.ts`'s own `request()` makes before it would otherwise queue a load.
    const artOf = (instanceId: InstanceId): ArtSource | null => {
      const state = appSession().store.state.game;
      if (!state) return null;
      const source = artFor(cardOf(state, instanceId), faceOf(state, instanceId));
      return source && this.#scene.textures.exists(source.key) ? source : null;
    };

    const now = this.#scene.time.now;
    const moves = travelsFrom(events, anchorBefore, anchorAfter, artOf, (id) => foundAt.has(id));
    const travels = layout.looseCards
      ? looseTravels(events, moves, (id) => this.#lookOf(id), { seat: perspectiveId, replaying, spotlit })
      : moves;
    if (layout.looseCards) this.#cardHeight = layout.zones.hand?.height ?? 0;
    this.#travels.push(...travels.map((travel) => ({ travel, startedAt: now })));
    this.#lastWake = now;
    for (const travel of travels) {
      if (this.#arriving.has(travel.instanceId))
        this.#arriving.set(travel.instanceId, now + travel.delayMs + travelMs(travel));
    }
    // A card held for a ghost that could not be drawn (its slot is off screen, a teammate's hand) is let go now.
    const flown = new Set(travels.map((travel) => travel.instanceId));
    for (const instanceId of handArrivalsFrom(events, perspectiveId)) {
      if (!flown.has(instanceId) && this.#arriving.delete(instanceId)) {
        this.#wakeNow = true;
      }
    }
  }

  /** What a moved card flies as on a table of loose cards, its pictures asked for now. */
  #lookOf(instanceId: InstanceId): LooseLook {
    const game = appSession().store.state.game;
    const card = game ? cardOf(game, instanceId) : undefined;
    const held = game ? getInstance(game, instanceId) : undefined;
    const flight = flightOf(card?.type, held);
    const look: LooseLook = {
      face: (game && artFor(card, faceOf(game, instanceId))) ?? null,
      back: flight.encounter ? CARD_BACKS.encounter : CARD_BACKS.player,
      ...flight,
    };
    const art = cardArt(this.#scene);
    art.request(this.#scene, look.face);
    art.request(this.#scene, look.back);
    return look;
  }

  /**
   * Floats each live beat off its anchor. A beat whose anchor is off screen —
   * a hidden phone tab, a card that has since left play — is simply not drawn;
   * the tab badge is what reports those.
   */
  drawBeats(hitRects: ReadonlyMap<InstanceId, Rect>): void {
    const scene = this.#scene;
    const now = scene.time.now;
    const reduced = appSession().settings.reducedMotion;
    const lifetime = reduced ? motion.damageMs : DEFEATED_BEAT_MS;
    this.#beats = this.#beats.filter((entry) => now - entry.startedAt < lifetime);

    this.#beats.forEach(({ beat, startedAt }, index) => {
      const rect = hitRects.get(beat.anchor);
      if (!rect || startedAt > now) return;
      const elapsed = now - startedAt;
      const remaining = lifetime - elapsed;

      const text = scene.add
        .text(rect.x + rect.width / 2, rect.y + rect.height / 2 - elapsed / 14, beat.text, {
          ...textStyle(typeRole.stat, BEAT_COLORS[beat.tone]),
          // A stroke is the only way a number stays readable over card art.
          stroke: cssOf(surface.ink.hex),
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(1000 + index);

      if (reduced) {
        // Held still, then gone: the information without the movement.
        scene.time.delayedCall(remaining, () => text.destroy());
        return;
      }
      scene.tweens.add({
        targets: text,
        y: text.y - 26,
        alpha: { from: 1, to: 0 },
        duration: remaining,
        ease: "Quad.easeOut",
        onComplete: () => text.destroy(),
      });
    });
  }

  /** A draw's rects as of this frame: the slot it is flying to and the deck it leaves, where either is drawn. */
  #retargeted(travel: Travel, live: BoardFrame, perspectiveId: PlayerId | null): Travel {
    // A tilted card's hit rect is the box around it: the ghost takes the card's own size.
    const to = live.handTurns.get(travel.instanceId)?.rect ?? live.hitRects.get(travel.instanceId) ?? travel.to;
    // One that lay over the table leaves from there, not from the deck.
    if (travel.shown) return { ...travel, to };
    const from =
      (perspectiveId !== null ? live.pileRects.get(pileKey("deck", perspectiveId)) : undefined) ?? travel.from;
    return { ...travel, from, to };
  }

  /** On a table of loose cards, a card on its way into play is seen once: in the air, then in its place. */
  #keepPlaceEmpty(live: BoardFrame, instanceId: InstanceId, remainingMs: number): void {
    // In a fanned hand it is what the card's box holds that waits: the box itself is the fan's to move and to stop.
    const inHand = live.handBoxes?.get(instanceId)?.list ?? [];
    const drawn = [...(live.inPlay.get(instanceId) ?? []), ...inHand] as readonly (Phaser.GameObjects.GameObject & {
      visible?: boolean;
      setVisible?: (visible: boolean) => unknown;
    })[];
    const hidden = drawn.filter((one) => one.visible === true);
    if (hidden.length === 0) return;
    for (const one of hidden) one.setVisible?.(false);
    // A tween on the card's own parts, as its ghost's is: while the table is held as a picture both wait for the hit,
    // and the row the card lies in is drawn live rather than pictured with a gap (`MotionPictures.cover`).
    this.#scene.tweens.add({
      targets: hidden,
      arrived: { from: 0, to: 1 },
      duration: remainingMs,
      onComplete: () => {
        for (const one of hidden) if (one.active) one.setVisible?.(true);
      },
    });
  }

  /**
   * Draws every live travel as a ghost panel morphing from its "from" rect to
   * its "to" rect, then lets it go. Reduced motion drops the flight entirely —
   * the real card already sits at its destination, drawn moments ago by the
   * rest of the draw — the same "keep the information, drop the movement"
   * rule `drawBeats` follows.
   *
   * Every travel is redrawn from its own elapsed time on every draw, the same
   * trick `drawBeats` uses: the draw's `destroyChildren(scene)` destroys last
   * frame's ghost along with everything else, so this recreates it already
   * partway along its path rather than snapping it back to `from`.
   */
  renderTravels(live: BoardFrame): void {
    const scene = this.#scene;
    const perspectiveId = appSession().store.state.perspectiveId;
    const now = scene.time.now;
    this.#travels = this.#travels.filter(
      (entry) => now - entry.startedAt < entry.travel.delayMs + travelMs(entry.travel),
    );
    if (appSession().settings.reducedMotion) return;

    for (const { travel: planned, startedAt } of this.#travels) {
      // A draw is aimed at where its slot and its deck are *now*: the hand moves when the villain phase docks beside
      // the table, and a ghost flown to the slot's old place would land beside the card it carries.
      let travel = planned.draw ? this.#retargeted(planned, live, perspectiveId) : planned;
      // A card of a loose table flies card-sized, as itself or its back, and not at all until that has loaded.
      let key: string | null = null;
      if (travel.picture) {
        const art = cardArt(scene);
        const gone = art.isMissing(travel.picture.key);
        key = art.request(scene, gone ? (travel.spare ?? travel.picture) : travel.picture);
        if (!key) continue;
        const size = (rect: Rect): Rect => cardSized(rect, this.#cardHeight || rect.height);
        // Into the hand held large it lands at the size the card will lie there.
        const large = live.heldArriving?.has(travel.instanceId) === true;
        travel = {
          ...travel,
          from: travel.shown ? travel.from : size(travel.from),
          to: large ? travel.to : size(travel.to),
        };
        if (travel.shown && travel.from.width > travel.from.height)
          travel = { ...travel, to: sidewaysOn(planned.to, travel.from, travel.to) };
      }
      // Into a fanned hand, the ghost turns as it flies, to land as the card will lie.
      const tilt = travel.draw ? (live.handTurns.get(travel.instanceId)?.angle ?? 0) : 0;
      // A draw waits its turn in the line: its card is still on the deck, and its slot stays empty meanwhile.
      const elapsed = now - startedAt - travel.delayMs;
      if (elapsed < 0) continue;
      const duration = travelMs(travel);
      const remaining = duration - elapsed;
      if (remaining <= 0) continue;
      if (!travel.facedown) this.#keepPlaceEmpty(live, travel.instanceId, remaining);
      const progress = elapsed / duration;

      const fromCenter = { x: travel.from.x + travel.from.width / 2, y: travel.from.y + travel.from.height / 2 };
      const toCenter = { x: travel.to.x + travel.to.width / 2, y: travel.to.y + travel.to.height / 2 };
      const scaleTo = { x: travel.to.width / travel.from.width, y: travel.to.height / travel.from.height };
      const halfW = travel.from.width / 2;
      const halfH = travel.from.height / 2;

      // The card's own face when it's already on hand, so a travel reads as
      // "that card" rather than as a generic parchment tile; the plain
      // rectangle is the fallback for everything else — see `view/travel.ts`.
      // A draw comes off the top of a facedown deck, so it flies as the card back; its face shows once it lands.
      // A facedown deal is the encounter card back, whatever the card turned out to be.
      const backArt = travel.facedown ? CARD_BACKS.encounter : CARD_BACKS.player;
      const backKey = (travel.draw || travel.facedown) && this.#scene.textures.exists(backArt.key) ? backArt.key : null;
      if (!travel.picture) key = backKey ?? travel.art?.key ?? null;
      const image = key
        ? drawArt(
            scene,
            key,
            { x: -halfW, y: -halfH, width: travel.from.width, height: travel.from.height },
            { fit: "cover" },
          )
        : null;
      if (travel.picture && !image) continue;
      // Classic's flight is a ringed card, or a plain box; a loose card is only itself.
      const ghost = travel.picture ? null : scene.add.graphics();
      if (ghost && !image)
        ghost
          .fillStyle(surface.parchment.hex, travel.draw || travel.facedown ? 1 : 0.55)
          .fillRect(-halfW, -halfH, travel.from.width, travel.from.height);
      ghost?.lineStyle(3, accent.heroRed.hex, 0.85).strokeRect(-halfW, -halfH, travel.from.width, travel.from.height);

      const turned = travel.turnsTo
        ? drawArt(
            scene,
            cardArt(scene).request(scene, travel.turnsTo),
            { x: -halfW, y: -halfH, width: travel.from.width, height: travel.from.height },
            { fit: "cover" },
          )
        : null;
      const turning = image && turned ? scene.add.container(0, 0, [image, turned]) : null;
      const turnTo = (at: number): void => {
        turning?.setScale(Math.abs(Math.cos(Math.PI * at)), 1);
        image?.setVisible(at < 0.5);
        turned?.setVisible(at >= 0.5);
      };
      if (turning) turnTo(progress);

      const container = scene.add.container(
        lerp(fromCenter.x, toCenter.x, progress),
        lerp(fromCenter.y, toCenter.y, progress),
        [...(turning ? [turning] : image ? [image] : []), ...(ghost ? [ghost] : [])],
      );
      container.setScale(lerp(1, scaleTo.x, progress), lerp(1, scaleTo.y, progress));
      container.setDepth(900).setAngle(lerp(0, tilt, progress));

      scene.tweens.add({
        targets: container,
        x: toCenter.x,
        y: toCenter.y,
        scaleX: scaleTo.x,
        scaleY: scaleTo.y,
        angle: tilt,
        duration: remaining,
        ease: "Quad.easeOut",
        ...(turning
          ? { onUpdate: (tween: Phaser.Tweens.Tween) => turnTo(progress + (1 - progress) * tween.progress) }
          : {}),
        onComplete: () => container.destroy(),
      });
    }
  }
}

/** Where a deck is drawn on this table; null for one that is not. */
function pileDrawn(zone: ZoneId, frame: BoardFrame): Rect | null {
  const seat = "playerId" in zone ? zone.playerId : undefined;
  const name = "name" in zone ? zone.name : undefined;
  return frame.pileRects.get(pileKey(zone.kind as Parameters<typeof pileKey>[0], seat, name)) ?? null;
}

/** A large card crosses the table to its place at the pace it came up. */
const FOUND_FLIGHT_MS = 380;

/** How long one travel's flight runs: a draw takes a beat longer than a card moving between two zones. */
function travelMs(travel: Travel): number {
  if (travel.shown) return FOUND_FLIGHT_MS;
  return travel.draw ? motion.cardDrawMs : motion.cardMoveMs;
}

/**
 * The coarser rect a whole zone gets when no specific card is drawn there —
 * the encounter deck box, the enemies band, the hand banner a card is about
 * to leave or just arrived from. `attachment`/`boost` resolve to their host's
 * own rect, so an upgrade reads as flying onto the card it attached to.
 *
 * A pile drawn as its own box — your deck and discard beside the hand, the
 * encounter deck and discard — resolves to that box (`frame.pileRects`), so a
 * drawn card flies out of your deck and a discarded one lands on your discard.
 * Zones this board never draws resolve to `null`, and a move to or from one of
 * those has no travel (see `view/travel.ts`'s file comment).
 */
function pileAnchor(zone: ZoneId, layout: BoardLayout, perspectiveId: PlayerId, frame: BoardFrame): Rect | null {
  switch (zone.kind) {
    case "encounterDeck":
    case "encounterDiscard":
    case "victoryDisplay":
      return frame.pileRects.get(pileKey(zone.kind)) ?? layout.zones.encounter;
    case "villainArea":
      return layout.zones.enemies;
    // Facedown cards dealt to a player sit in a small pile on their identity card or team row (`dealt-pile.ts`). A deal
    // flown on a frame that did not draw the pile (it was revealed in the same command) lands where the pile would be.
    case "dealtEncounter": {
      const drawn = frame.pileRects.get(pileKey("dealt", zone.playerId));
      if (drawn) return drawn;
      const game = appSession().store.state.game;
      const identity = game ? getPlayer(game, zone.playerId)?.identity.instanceId : undefined;
      const anchor = identity ? frame.hitRects.get(identity) : undefined;
      const mine = zone.playerId === perspectiveId;
      if (anchor) {
        // On a table of loose cards every seat's pile lies on a card or portrait, not beside a panel's art.
        const loose = layout.looseCards === true;
        const kind = mine && layout.compactPlayerRow === true ? "compact" : loose ? "card" : mine ? "wide" : "seat";
        return dealtPileParts(anchor, kind)?.rect ?? anchor;
      }
      return mine ? layout.zones.me : layout.zones.team;
    }
    case "deck":
    case "discard":
      if (zone.playerId !== perspectiveId) return layout.zones.team;
      return frame.pileRects.get(pileKey(zone.kind, zone.playerId)) ?? layout.zones.hand;
    case "hand":
      return zone.playerId === perspectiveId ? layout.zones.hand : layout.zones.team;
    case "playArea":
      return zone.playerId === perspectiveId ? layout.zones.playArea : layout.zones.team;
    case "identity":
      return zone.playerId === perspectiveId ? layout.zones.me : layout.zones.team;
    // A separate deck (Doctor Strange's Invocation deck) is drawn as its own
    // box beside the play area whenever the identity has one (`zones.ts`'s
    // `drawSeparateDecks`), so a card leaving or landing there flies to that
    // box the same way a player's own deck/discard does — falling back to
    // the play area only for a draw where it wasn't on screen (a hidden
    // phone tab).
    case "separateDeck":
    case "separateDiscard":
      return zone.playerId === perspectiveId
        ? (frame.pileRects.get(pileKey(zone.kind, zone.playerId, zone.name)) ?? layout.zones.playArea)
        : layout.zones.team;
    // Tucked (Open the Dark Dimension holding the Invocation deck's top card,
    // Highway Robbery holding a hand card): out of play and never drawn as
    // its own card, but the scheme or character holding it *is* drawn, so a
    // card flies onto its host the same way an attachment or a boost does.
    case "tucked":
    case "attachment":
    case "boost":
      return frame.hitRects.get(zone.hostInstanceId) ?? null;
    default:
      return null;
  }
}

/** Each beat speaks in the signal that already means that thing everywhere else. */
const BEAT_COLORS: Record<Beat["tone"], number> = {
  damage: accent.heroRed.hex,
  heal: signal.heal.hex,
  threat: accent.heroRed.hex,
  status: signal.caution.hex,
  defeat: surface.paper.hex,
};
