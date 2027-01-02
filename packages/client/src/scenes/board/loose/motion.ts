/**
 * Draws a command's motion on a table of loose cards (`view/loose-motion.ts` plans it): a hero's or ally's lunge, a
 * card held up and thrown, the numbers on what was hit and a defeated card dropping onto its pile.
 *
 * The plan is data on a clock of its own (`view/motion-clock.ts`), so a redraw (which clears the display list) goes on
 * where it was, and the work of landing a command does not eat into the motion. While it has not hit, the table shows as
 * it was, so numbers and statuses change at the hit. An attack, a thwart or a played card starts over the table on
 * screen, builds the new one once, early, and from there moves over pictures of the two tables (`motion-picture.ts`); any other motion, or a screen
 * with no WebGL, has the Board draw the held table (`heldModel`) and build again at its moments. Nothing here is
 * interactive: the next press ends it with everything in place, and still does what it was pressed for.
 */
import { CardLift, cardSlot, type Slot } from "../card-lift.js";
import Phaser from "phaser";
import {
  cardOf,
  cardsInPlay,
  currentName,
  getInstance,
  traitsOf,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";
import { artFor, artLanguageNow, CARD_BACKS, facesArtFor, printedFaceCodeOf } from "../../../art/art-source.js";
import { addRoundPicture } from "../../../art/baked-badge.js";
import { cardArt, drawArt } from "../../../art/card-art.js";
import { gameDeps } from "../../../content/game-deps.js";
import { appSession } from "../../../session.js";
import { campaignChanges, type CampaignChange } from "../../../view/loose-campaign-changes.js";
import { accent, signal, surface, typeRole } from "../../../tokens.js";
import { fillCardShape, strokeCardShape } from "../../../ui/card-frame.js";
import { cssOf, textStyle } from "../../../ui/theme.js";
import { fitText } from "../../../ui/widgets.js";
import { beatsFrom } from "../../../view/beats.js";
import { loadCardText, localizedFaceOf } from "../../../view/card-text.js";
import { formCardGroupIds } from "../../../view/form-cards.js";
import { t } from "../../../i18n/translate.js";
import { faceOf, type BoardModel } from "../../../view/board-model.js";
import { focusKey } from "../selection.js";
import { CARD_ASPECT, type FormFactor, type Rect } from "../../../view/layout.js";
import {
  aimAt,
  beatenPose,
  EVENT_RISE_MS,
  SHOWN_RISE_MS,
  shownDrop,
  shownRise,
  spendPose,
  throwPoses,
  type EventThrow,
} from "../../../view/loose-throw.js";
import { comesFromRight, numberPop, numberSpot } from "../../../view/number-pop.js";
import { LUNGE_TIMES, lungePoses, lungeReach, type LungeKind } from "../../../view/loose-lunge.js";
import { isPhoneBar } from "../../../view/loose-online.js";
import {
  campaignStepPlan,
  DEFEAT_AFTER_HIT,
  HAND_CLOSE_MS,
  handLandsAt,
  pileLandsAt,
  planLooseMotion,
  stillPlan,
  type LooseMotionPlan,
  type MotionAct,
  type MotionCard,
  type MotionTone,
  sideCardHeight,
} from "../../../view/loose-motion.js";
import { screenRect } from "../../../view/screen-rect.js";
import type { Place } from "../../../view/loose-motion-special.js";
import { MotionClock } from "../../../view/motion-clock.js";
import { clampedProgress, cubicBezier, easeBoth, lerp } from "../../../view/motion-math.js";
import { fitsPictures } from "../../../view/motion-picture-rules.js";
import { clipTime, placeClip, powerClip, usualClip } from "../../../view/power-clips.js";
import { handArrivalsFrom } from "../../../view/travel.js";
import { closingBoxes } from "./closing-boxes.js";
import { STONE_DECK } from "../../../view/loose-campaign-changes.js";
import { holdRenderCheck } from "../../../ui/idle-render.js";
import { ownTween } from "../../../ui/bound-tween.js";
import { keepDiscardPile } from "../../../view/held-piles.js";
import { pileKey, type BoardFrame } from "../context.js";
import { characterCardFlight } from "./character-card-flight.js";
import { slidOut } from "../../../view/character-card.js";
import type { WhenStill } from "../../../art/pictures.js";
import { playPower, powerReady, readyPowers, releasePowers, type Marked } from "./power.js";
import { drawCampaign } from "./motion-campaign.js";
import { isHitSound, NOTHING_OPEN, shareSounds, type MotionCue, type OpenSounds } from "../../../view/motion-sounds.js";
import type { SoundEffect } from "../../../view/sound-effects.js";
import { MotionPictures, type PileUntil } from "./motion-picture.js";
import { drawSpecial, type CardLook, type Jolted, type SpecialDraw } from "./motion-special.js";
import { struckFlash, struckFlashAlpha, struckShakeX } from "./struck.js";

/** A part of the motion that is put back by hand, with no tween of its own to remove. */
const NO_TWEEN = { remove: () => undefined };

/** What a picture waiting to land has to know of this frame (`LooseMotion.tick`). */
export interface TableFrame {
  /** Nothing else on screen moves. */
  readonly still: boolean;
  /** No finger is down, and no other motion plays on the table. */
  readonly free: boolean;
  /** A scene opens, or has still to, which can be a whole decision away: a still frame is as good as any. */
  readonly opening: boolean;
  /** The table was built on this frame already, which is enough to do. The next one takes the picture. */
  readonly drew: boolean;
}

/** What the Board last drew, as a command lands on it. */
export interface LooseLanding {
  readonly frame: BoardFrame;
  readonly model: BoardModel | null;
  readonly game: GameState | null;
}

type Point = { readonly x: number; readonly y: number };

const TONE: Record<MotionTone, number> = { damage: accent.heroRed.hex, threat: signal.cost.hex };
const GOLD = 0xd9a21a;
/** Phaser's `Renderer.Events.LOSE_WEBGL` and `RESTORE_WEBGL`. */
const CONTEXT_EVENTS = ["losewebgl", "restorewebgl"] as const;
/**
 * How far into the motion the new table's build can wait for what the store has still to say: by then the line of aim
 * shows, so the one long frame does not read as a press that did nothing.
 */
const BUILD_AFTER_MS = 120;
/** How long a picture waits for a still table while nothing but the table's own small effects move. */
const LONGEST_WAIT_MS = 1000;
/**
 * How long before its hit a lunge's card is about to set off (`#lunge`): the new table is built by then, whatever the
 * store. A thwart leans sooner than an attack.
 */
const WIND_UP_MS = { damage: 520, threat: 625 };
/** The smallest a moving card is drawn, for a source that is only a tag or an edge. */
const MIN_CARD_H = 96;

/** What the card is on the table: `before` is the game drawn last, where a card that has just left still stood. */
function cardFacts(game: GameState, before: GameState | null, id: InstanceId): MotionCard {
  // A card facedown as a minion (a Drone, one of Maria Hill's Controlled) is an enemy, whatever card it is under. Any
  // other facedown card is nothing that acts.
  const facedown = (before && getInstance(before, id)?.facedownAs) ?? getInstance(game, id)?.facedownAs;
  if (facedown) return { role: facedown.kind === "minion" ? "enemy" : "other", playerId: null };
  const seat = game.players.find((player) => player.identity.instanceId === id);
  if (seat) return { role: "hero", playerId: seat.playerId };
  const instance = getInstance(game, id);
  const type = cardOf(game, id)?.type;
  const playerId = instance?.controllerId ?? instance?.ownerId ?? null;
  if (type === "ally" || type === "event" || type === "upgrade" || type === "support") return { role: type, playerId };
  if (type === "minion" || type === "villain") return { role: "enemy", playerId: null };
  // A player's own side scheme goes to its owner's pile.
  if (type?.endsWith("scheme")) return { role: "scheme", playerId: instance?.ownerId ?? null };
  return { role: "other", playerId };
}

const HAND_CLOSE = cubicBezier(0.3, 0.8, 0.3, 1);
/** How much of the way to its target a card goes when its power does the striking. */
const SENDS_REACH = 0.1;
const centerOf = (rect: Rect): Point => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
const between = (a: Point, b: Point, t: number): Point => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
const easeOut = (t: number): number => 1 - (1 - t) ** 2;
const easeIn = (t: number): number => t * t;
const isCard = (rect: Rect): boolean => Math.abs(rect.width / rect.height - CARD_ASPECT) < 0.08;
const isScheme = (type: string | undefined): boolean => type?.endsWith("_scheme") === true;
const span = (at: number, from: number, to: number): number => clampedProgress(at - from, Math.max(1, to - from));

interface DroppedAt {
  readonly source: InstanceId;
  readonly at: Rect;
}

export class LooseMotion {
  readonly #scene: Phaser.Scene;
  readonly #settle: () => void;
  #plan: LooseMotionPlan | null = null;
  /** Powers left out of the motion being played. */
  readonly #missed = new WeakSet<MotionAct>();
  /** Where each power goes, settled as it is first drawn: a villain who loses their side to the hit is struck there. */
  readonly #aimed = new WeakMap<MotionAct, { from: Point; target: Rect; marked: readonly Marked[] }>();
  /** An event held up for a target the last command asked for, however long the pick takes. */
  #heldUp: InstanceId | null = null;
  #using: InstanceId | null = null;
  /** The character dropped on a target, until its command lands: it strikes at once. */
  dropped: InstanceId | null = null;
  /** The card dropped out of the hand to be played, and where, while the game's answer is awaited. */
  droppedCard: () => DroppedAt | null = () => null;
  /** The same, for the command that has just played it: its flight starts there. */
  #droppedFrom: DroppedAt | null = null;
  /** What the piles showed when this plan landed: kept until the card flying to one lands. */
  #piles: BoardModel | null = null;
  /** The plan's moments that need a draw: the hit, and each pile's card landing. */
  #moments: number[] = [];
  #clock = new MotionClock();
  /** The table as pictures, while this motion is drawn over them. */
  #pictures: MotionPictures | null = null;
  /**
   * Where the pictures stand: `due`, the table on screen (as it was, or held) is live and the new one waits to be
   * built; `building`, the draw now made builds it; `showing`, the pictures are up over it.
   */
  #stage: "none" | "due" | "building" | "showing" = "none";
  /** The table as the old picture has it, and the objects of the one drawn last. */
  #seen: BoardFrame | null = null;
  #table: readonly Phaser.GameObjects.GameObject[] = [];
  /** The last draw had nothing on it that a picture may not keep: no selection, sheet or scrolled table. */
  #cleanDraw = false;
  /** A draw this motion asks for itself, which does not wait for its end. */
  #forced = false;
  /** A draw asked for during the motion, made at its end. */
  #deferred = false;
  /** Cards drawn in this command fly by redraws of their own, so none wait. */
  #timed = false;
  #unhold: (() => void) | null = null;
  #landing: LooseLanding | null = null;
  #game: GameState | null = null;
  /** Where the fanned hand's cards lay as this plan landed, for the slide that closes it up. */
  #stood: BoardFrame["handTurns"] = new Map();
  /** The tilt each moving card had in the fanned hand. */
  #leans = new Map<InstanceId, number>();
  /** Where each card and pile was last drawn, kept for the ones the new table no longer has. */
  #rects = new Map<string, Rect>();
  /** Who filled a side of the table as this plan landed. */
  #sided: ReadonlySet<InstanceId> = new Set();
  /** And where their own card was shown on it. */
  #shownCards: ReadonlyMap<InstanceId, Rect> = new Map();
  #resolved = false;
  #released = true;
  /** A draw is due, once no press is down. */
  #owed = false;
  /** What waits for the motion to end: a decision's sheet, or Game Over. */
  #then: (() => void) | null = null;
  /** Reduced motion: the cards only fade, and nothing waits for that. */
  #still = false;
  /** The game drawn as this plan landed, where a card that has since left play still shows the face it had. */
  #before: GameState | null = null;
  /** The table drawn last, for where a card is once the new one shows. */
  #frame: BoardFrame | null = null;
  #cued = 0;
  /** Where each card a campaign box's act names stood as it landed. */
  readonly #was = new Map<InstanceId, Rect>();
  /** A campaign card's use is paid and its ally not yet picked (`campaignChanges`). */
  #calling = false;
  /** A step of the villain phase is playing: the table already shows it, and nothing waits for it. */
  #step = false;
  /** The strip of the screen the table has, as the last draw laid it out. */
  #window: Rect | null = null;
  #formFactor: FormFactor = "desktop";
  /** The seat whose table it landed on. */
  #seat: PlayerId | null = null;
  /** How far from its place in the fan each hand card still is, as the hand closes. */
  readonly #slid = new WeakMap<object, { x: number; y: number; angle: number }>();
  /** The drawn cards this motion holds off the table. */
  readonly #lift = new CardLift();
  /** Where a drawn piece of the table stood before the motion swelled it. */
  readonly #rest = new WeakMap<object, { x: number; y: number; sx: number; sy: number }>();
  /** What this draw put up, each placed from the plan's clock. */
  #placers: ((at: number) => void)[] = [];
  #objects: Phaser.GameObjects.GameObject[] = [];
  /** Plays a sound of the motion as it comes; what it returns cuts that sound short. */
  onCue: ((cue: MotionCue) => (() => void) | void) | null = null;
  /** Sounds of this motion that may still be ringing. */
  #ringing: (() => void)[] = [];
  #muted: ReadonlySet<MotionCue["name"]> = new Set();
  #openSounds: OpenSounds = NOTHING_OPEN;
  /** The last plan made, for tests and the e2e: the motion itself is on screen for a moment. */
  lastPlan: LooseMotionPlan | null = null;
  /** Tweens of the table made for this motion, which a press that cuts it short ends where they would have. */
  readonly #tail: { readonly tween: { remove(): unknown }; readonly end: () => void }[] = [];
  /** The hand's own of those, made anew each draw. */
  #closing: { remove(): unknown }[] = [];
  /** The cards that left a hand and are in one again once the command is done, as an event that returns. */
  #returned: ReadonlySet<InstanceId> = new Set();
  /** The motion was cut short: hits not yet seen to the end are not to be played over again. */
  skipped: () => void = () => undefined;
  /** Draws the table. */
  redraw: () => void = () => undefined;
  /** Whether the table as drawn now may be kept as a picture; the Board's to say. */
  clean: () => boolean = () => false;

  /** True while the screen shows its last draw with nothing laid over the plain table: a draw now would be the same. */
  get drawnAsIs(): boolean {
    return this.#cleanDraw && this.clean();
  }
  /** What waits for the hit starts now (`BoardMotion`), or, cut short before it, is not played. */
  release: () => void = () => undefined;
  unplayed: () => void = () => undefined;

  constructor(scene: Phaser.Scene, settle: () => void) {
    this.#scene = scene;
    this.#settle = settle;
    // A burst names a form as the player's cards do.
    void loadCardText(artLanguageNow());
  }

  /** Called as the scene is created, each time: its listeners on the page and the scene go with the scene. */
  attach(): void {
    this.#scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.reset();
      // Every picture still waiting for a frame gives up its place.
      releasePowers(this.#scene);
    });
  }

  get running(): boolean {
    return this.#plan !== null;
  }

  readonly #untilStill: (() => void)[] = [];
  /** Since when one of them could have gone, had the table been still. */
  #waitedFrom: number | null = null;
  /**
   * Calls back on a frame when nothing moves (`tick`), one caller a frame so two large pictures never share one.
   * Actions that cut each other short leave no such frame: a picture that comes in meanwhile waits for the last.
   * Beside something that never rests, such as the ring round a target, they land `LONGEST_WAIT_MS` apart: on a slow
   * screen it is different in every frame.
   */
  readonly #whenStill: WhenStill = (go) => {
    this.#untilStill.push(go);
    return () => {
      const at = this.#untilStill.indexOf(go);
      if (at >= 0) this.#untilStill.splice(at, 1);
    };
  };

  /** True while the Board is to draw the table as it was. */
  get holding(): boolean {
    return !this.#released && !this.pictured;
  }

  /** The new table is built or being built, and the old one is its picture. */
  get pictured(): boolean {
    return this.#stage === "building" || this.#stage === "showing";
  }

  /**
   * Asked before the table is built: true while a motion is up and the draw can wait for its end, which it then does.
   * A new command, a layout switch or a resize ends the motion first, so theirs never wait.
   */
  defer(): boolean {
    // Reduced motion holds nothing back, so nothing waits for its fades.
    if (!this.#plan || this.#still || this.#step || this.#forced || this.#timed || !this.#resolved) return false;
    this.#deferred = true;
    return true;
  }

  /** True while a decision or Game Over is waiting for the motion to end. */
  get awaited(): boolean {
    return this.#then !== null;
  }

  /** Has `then` run once the motion is over. False, and nothing kept, when there is nothing to wait for. */
  wait(then: () => void): boolean {
    if (!this.#plan || this.#still || this.#step) return false;
    this.#then = then;
    return true;
  }

  /** For the e2e: the last plan, how far into it the clock is, and which of its cards it could place. */
  debug() {
    return {
      plan: this.lastPlan,
      running: this.running,
      at: this.#plan ? this.#clock.at : null,
      pictures: this.#stage,
      placed: [...this.#rects.keys()],
    };
  }

  /** The table is about to sound a command that has just landed: takes out what the motion plays in its own time. */
  share(effects: readonly SoundEffect[], cards: readonly InstanceId[], answers: boolean): readonly SoundEffect[] {
    const plan = this.#step ? null : this.#plan;
    const shown =
      !!plan &&
      !this.#still &&
      cards.length > 0 &&
      cards.every((id) =>
        plan.acts.some(
          (act) => (act.kind === "throw" || act.kind === "travel" || act.kind === "arrive") && act.card === id,
        ),
      );
    const { now, muted, open } = shareSounds({ effects, cues: plan?.cues ?? [], shown, answers }, this.#openSounds);
    if (plan) this.#muted = muted;
    this.#openSounds = open;
    return now;
  }

  #sound(cue: MotionCue): void {
    if (this.#muted.has(cue.name)) return;
    const stop = this.onCue?.(cue);
    if (stop) this.#ringing.push(stop);
  }

  /** The motion is cut short: its sounds stop, but a blow still to come has landed all the same. */
  #cutSounds(): void {
    for (const stop of this.#ringing.splice(0)) stop();
    const left = this.#plan?.cues.slice(this.#cued) ?? [];
    this.#cued = Number.POSITIVE_INFINITY;
    for (const name of new Set(left.map((cue) => cue.name))) if (isHitSound(name)) this.#sound({ name, at: 0 });
  }

  /**
   * How long after the table lets go of the old one this card is hit: a second actor's target, or an ally's own damage
   * once it is home. 0 with no number bursting on it.
   */
  struckDelay(id: InstanceId): number {
    const plan = this.#plan;
    const burst = plan?.acts.find((act) => act.kind === "burst" && act.tone === "damage" && act.target === id);
    return burst?.kind === "burst" ? Math.max(0, burst.start - plan!.releaseAt) : 0;
  }

  /** Cards on their way to their place: what counts them waits until they land. */
  airborne(): ReadonlySet<InstanceId> {
    const at = this.#clock.at;
    const acts = this.#still ? [] : (this.#plan?.acts ?? []);
    return new Set(acts.flatMap((act) => (act.kind === "arrive" && at < act.land ? [act.card] : [])));
  }

  /** True for a card this motion brings home upright before the table shows it exhausted: no turn is played for it. */
  tiltsHome(id: InstanceId): boolean {
    return this.#plan?.acts.some((act) => act.kind === "lunge" && act.card === id && act.rest !== undefined) ?? false;
  }

  /** True for a card this motion has taken out of the hand: its place there stays empty until it has landed. */
  hidesInHand(id: InstanceId): boolean {
    if (this.#plan === null || this.#still || !this.#plan.leftHand.has(id)) return false;
    // One that is in a hand again is only missing from the table drawn as it was.
    return !this.#returned.has(id) || this.holding;
  }

  /** `tween` is part of this motion: `end` puts what it moves where it would have left it. */
  keep(tween: { remove(): unknown }, end: () => void): void {
    this.#tail.push({ tween, end });
  }

  /** Where a card the last command played was let go; undefined for one that was not dropped. */
  droppedFrom(id: InstanceId): Rect | undefined {
    return this.#droppedFrom?.source === id ? this.#droppedFrom.at : undefined;
  }

  /** Plans a fresh command's motion, ending whatever still played. `landing` null: nothing is to move. */
  land(events: readonly GameEvent[], game: GameState, landing: LooseLanding | null): LooseMotionPlan | null {
    // An event held up for its target carries on from there.
    const held = this.#heldUp;
    const using = this.#using;
    this.#heldUp = null;
    this.#using = null;
    // Kept, like `dropped`, for the command that plays the card.
    const dropped = this.droppedCard();
    const played = events.some((event) => event.type === "cardMoved" && event.instanceId === dropped?.source);
    this.#droppedFrom = played ? dropped : null;
    // A command landing on a table still held back: what was last drawn is two commands old, so it is not held again.
    // Nor is one whose own draw still waits for a press to end.
    const stale = !this.#released || this.#owed;
    const cut = this.#plan !== null;
    this.#drop();
    // What the motion cut off was still waiting to show is shown now, before this command's own is queued.
    if (cut) this.#settle();
    // A hidden page has no frames to move cards in, so nothing is held back for one.
    if (!landing || globalThis.document?.hidden) {
      this.#calling = false;
      return null;
    }
    const campaign = stale || !landing.game ? null : campaignChanges(landing.game, game, gameDeps(), this.#calling);
    this.#calling = campaign?.calling ?? false;
    let plan = planLooseMotion({
      events,
      card: (id) => cardFacts(game, landing.game, id),
      beats: beatsFrom(events),
      choicePending: game.pendingChoice !== null,
      campaign: campaign?.changes ?? [],
      held,
      using,
      dropped: this.dropped,
      identity: (playerId) => {
        const seat = game.players.find((player) => player.playerId === playerId);
        if (!seat) return null;
        const id = seat.identity.instanceId;
        return { id, traits: traitsOf(game, id), name: currentName(game, id) ?? "" };
      },
      cardId: (id) => getInstance(game, id)?.cardId ?? null,
      power: (id) => {
        const { role, playerId } = cardFacts(game, landing.game, id);
        const seat = game.players.find((player) => player.playerId === playerId);
        const identityId = (seat && getInstance(game, seat.identity.instanceId)?.cardId) ?? null;
        const card = cardOf(game, id);
        const signature = !!card && "aspect" in card && card.aspect === `hero:${identityId}`;
        const clip = powerClip({ role, cardId: getInstance(game, id)?.cardId ?? null, identityId, signature });
        // A card's own look may be left out where memory is short: then it has the hero's. With neither in, there is no
        // power, and nothing waits for one.
        return [clip, clip && usualClip(clip)].find((each) => each && powerReady(this.#scene, each)) ?? null;
      },
      onSide: (id) => landing.frame.sideShapes.has(id),
      seat: landing.model?.perspectiveId ?? null,
      // A defeated villain's place is drawn as an empty one even while he is still in play.
      inPlay: (id) =>
        cardsInPlay(game).includes(id) &&
        !game.villains.some((villain) => villain.instanceId === id && villain.defeated),
      deckOf: (id) => {
        const home = getInstance(game, id)?.home;
        return home?.kind === "separateDeck" ? home.name : null;
      },
    });
    // Kept for its own command: online a teammate's may land first.
    if (plan?.acts.some((act) => act.kind === "lunge" && act.dropped)) this.dropped = null;
    this.#still = appSession().settings.reducedMotion;
    if (plan && this.#still) plan = stillPlan(plan);
    if (!plan) return null;
    this.#heldUp = plan.holding;
    this.#using = plan.using;
    // Only the used card's name to carry on: nothing moves yet.
    if (plan.acts.length === 0) return null;
    const hands = new Set(game.players.flatMap((player) => player.hand ?? []));
    this.#returned = new Set([...plan.leftHand].filter((id) => hands.has(id)));
    this.#start(plan, game, stale ? { ...landing, model: null, game: null } : landing, landing);
    this.#picture(plan, events);
    const piles = [null, "victory" as const, ...game.players.map((p) => p.playerId)];
    const lands = plan.acts.flatMap((act) => (act.kind === "travel" || act.kind === "arrive" ? [act.land] : []));
    this.#moments = [plan.releaseAt, ...lands, ...piles.map((pile) => pileLandsAt(plan, pile))]
      .filter((at) => at > 0)
      .sort((a, b) => a - b);
    this.#scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.#press, this);
    return plan;
  }

  /**
   * A step of the villain phase changed a campaign box's cards (`before` to `game`): their motion plays over the table
   * already showing it, `delay` ms on. `landing` is what was drawn before the step.
   */
  step(changes: readonly CampaignChange[], game: GameState, landing: LooseLanding, delay: number): void {
    if (globalThis.document?.hidden || !landing.game) return;
    let plan = campaignStepPlan(changes, delay);
    this.#still = appSession().settings.reducedMotion;
    if (plan && this.#still) plan = stillPlan(plan);
    if (!plan) return;
    // The step before's, without drawing the table: the phase is about to.
    this.#drop();
    this.#step = true;
    this.#start(plan, game, { ...landing, model: null }, landing);
    this.#moments = plan.acts.flatMap((act) => (act.kind === "arrive" ? [act.land] : [])).sort((a, b) => a - b);
    // A card it lands was heard as its command landed, unless it was in play all along, as a captive or in a cell.
    const freed = changes.some(
      (change) => change.kind === "freed" || change.kind === "cell" || change.kind === "captured",
    );
    if (!freed) this.#muted = new Set(["card-lands"]);
    // A step keeps to the phase's own time, which its delay was measured on.
    this.#clock = new MotionClock(Number.POSITIVE_INFINITY, this.#scene.time.now);
    // The phase's panel is over the table: a press there ends it too, after it has done its own job.
    globalThis.window?.addEventListener("pointerdown", this.#pressedStep, true);
    globalThis.window?.addEventListener("keydown", this.#pressedStep, true);
    this.#scene.input?.gamepad?.on("down", this.#pressedStep);
  }

  /** The table is no longer one a step can play on: a step still playing ends. */
  endStep(): void {
    if (this.#step) this.finish();
  }

  readonly #pressedStep = (): void => {
    const playing = this.#plan;
    this.#scene.time.delayedCall(0, () => {
      if (this.#plan === playing) this.finish();
    });
  };

  #start(plan: LooseMotionPlan, game: GameState, landing: LooseLanding, drawn: LooseLanding): void {
    this.#plan = plan;
    this.#piles = landing.model;
    this.#before = drawn.game;
    this.lastPlan = plan;
    this.#game = game;
    this.#landing = landing;
    this.#released = plan.releaseAt <= 0 || landing.model === null;
    this.#resolved = false;
    this.#cued = 0;
    this.#muted = new Set();
    this.#rects.clear();
    this.#leans.clear();
    this.#stood = new Map(drawn.frame.handTurns);
    this.#remember(drawn.frame);
    this.#rememberWas(drawn.frame);
    this.#sided = new Set(drawn.frame.sideShapes.keys());
    this.#shownCards = new Map(
      [...drawn.frame.characterCards].flatMap(([id, { mode, rest }]) =>
        mode === "shown" ? [[id, rest] as const] : [],
      ),
    );
    this.#seat = drawn.model?.perspectiveId ?? null;
    this.#moments = [];
    this.#clock = new MotionClock();
    this.#unhold = holdRenderCheck();
    // A lost context gives the copied pictures back empty: the table itself is shown instead.
    for (const event of CONTEXT_EVENTS) this.#scene.sys?.game?.renderer?.on?.(event, this.#press, this);
  }

  /** Decides whether this command's motion runs over pictures, and sets its cards out if the screen can stay. */
  #picture(plan: LooseMotionPlan, events: readonly GameEvent[]): void {
    const model = this.#landing?.model;
    this.#timed = !!model && handArrivalsFrom(events, model.perspectiveId).length > 0;
    // Reduced motion only fades: the table changes at once, and pictures of it would be taken for nothing.
    if (this.#still || this.#timed || !model || !fitsPictures(plan)) return;
    this.#pictures = MotionPictures.of(this.#scene);
    if (!this.#pictures) return;
    // A card leaving the hand, or anything on the screen the held table would not have, needs that table built. With
    // nothing held back the screen only lends the old picture its piles.
    const asShown =
      this.#released ||
      (this.#cleanDraw &&
        !model.hand.some((card) => plan.leftHand.has(card.instanceId)) &&
        plan.acts.every((act) => act.kind !== "lunge" || (this.#rects.has(act.card) && this.#rects.has(act.target))));
    this.#stage = "due";
    if (!asShown) return;
    // No draw is made for this: the cards move over the table as it stands until the new one is built.
    this.#resolved = true;
    this.#arrange(this.#landing!.frame, this.#window);
  }

  /** Back to drawing the table live: a draw came that the pictures cannot stand for. */
  #dropPictures(): void {
    this.#pictures?.destroy();
    this.#pictures = null;
    this.#stage = "none";
    this.#seen = null;
  }

  /** A draw this motion did not ask for makes the pictures wrong. The held table's own, the first, does not. */
  #dropStale(): void {
    if (this.#stage === "showing" || (this.#stage === "due" && this.#resolved)) this.#dropPictures();
  }

  /** The model to draw now: the one from before the command until it hits, less the cards already in flight. */
  heldModel(live: BoardModel): BoardModel {
    this.#dropStale();
    const before = this.#landing?.model;
    if (!this.#plan) return live;
    if (this.#stage === "building") {
      if (before?.perspectiveId === live.perspectiveId) return live;
      this.#dropPictures();
    }
    // A seat left mid-command (a look at a teammate ends) is not drawn again for the sake of holding its numbers.
    if (this.#released || !before || before.perspectiveId !== live.perspectiveId) return this.#withOldPiles(live);
    // The cards on their way keep their places, left empty (`hidesInHand`).
    return before;
  }

  /** A discard pile keeps its old top card and count until the card flying to it lands. */
  #withOldPiles(live: BoardModel): BoardModel {
    const before = this.#piles;
    if (!before) return live;
    const plan = this.#plan!;
    const at = this.#clock.at;
    let model = live;
    // A player's own pile only while their seat is still the one shown; the villain's side is everyone's.
    if (before.perspectiveId === live.perspectiveId && at < pileLandsAt(plan, live.perspectiveId))
      model = keepDiscardPile(model, before, "mine");
    // The first card there has no pile to fly to until the pile is drawn, so only a pile already up is kept as it was.
    if (before.victoryDisplay.length > 0 && at < pileLandsAt(plan, "victory"))
      model = { ...model, victoryDisplay: before.victoryDisplay, victoryDisplayTop: before.victoryDisplayTop };
    if (at < pileLandsAt(plan, null)) model = keepDiscardPile(model, before, "encounter");
    // A second deck's own discard, the same: a card flying to it is not there yet.
    for (const act of plan.acts) {
      if (act.kind !== "travel" || act.to.kind !== "pile" || act.to.pile !== "separateDiscard" || at >= act.land)
        continue;
      if (act.to.playerId !== live.perspectiveId) continue;
      const { name } = act.to;
      const old = before.separateDecks.find((deck) => deck.name === name);
      if (!old) continue;
      const { discardCount, discardTopInstanceId, discardTopArt } = old;
      model = {
        ...model,
        separateDecks: model.separateDecks.map((deck) =>
          deck.name === name ? { ...deck, discardCount, discardTopInstanceId, discardTopArt } : deck,
        ),
      };
    }
    return model;
  }

  /** The game that model was drawn from, while it is held. */
  heldGame(perspectiveId: PlayerId | null): GameState | null {
    if (this.#released || this.pictured || this.#landing?.model?.perspectiveId !== perspectiveId) return null;
    return this.#landing.game;
  }

  /** Ends the motion with everything in place, drawn, and lets what waited for it go on. True when there was any. */
  finish(): boolean {
    if (!this.#plan) return false;
    // Over pictures past the hit the table is already as it ends.
    const built = this.#stage === "showing" && this.#released && !this.#deferred;
    // Cut short before the hit, what was timed to it never plays.
    if (this.#stage !== "none" && !this.#released) this.unplayed();
    const step = this.#step;
    const tail = this.#tail.splice(0);
    this.#drop();
    this.#settle();
    // The villain phase's own hits go on: only the motion of a player's command lands at once.
    if (!step) {
      for (const { tween, end } of tail) {
        tween.remove();
        end();
      }
      this.skipped();
    }
    if (!built) this.#owed = true;
    this.#pay();
    return true;
  }

  /** A press still down keeps the draw, and what waits, for after its release: it finds the control it went down on. */
  #pay(): boolean {
    if (this.#scene.input.activePointer.isDown) return false;
    const owed = this.#owed;
    if (owed) {
      this.#owed = false;
      this.redraw();
    }
    const then = this.#then;
    if (!then || this.#plan) return owed;
    this.#then = null;
    then();
    return true;
  }

  reset(): void {
    this.#cued = Number.POSITIVE_INFINITY;
    this.#openSounds = NOTHING_OPEN;
    this.#drop();
    this.#owed = false;
    this.#then = null;
    this.dropped = null;
    this.#droppedFrom = null;
    this.#heldUp = null;
    this.#using = null;
    this.#calling = false;
    this.lastPlan = null;
  }

  #drop(): void {
    this.#cutSounds();
    this.#scene.input?.off(Phaser.Input.Events.POINTER_DOWN, this.#press, this);
    for (const event of CONTEXT_EVENTS) this.#scene.sys?.game?.renderer?.off?.(event, this.#press, this);
    this.#clearDrawn();
    this.#dropPictures();
    this.#unhold?.();
    this.#unhold = null;
    this.#deferred = false;
    this.#timed = false;
    this.#plan = null;
    this.#landing = null;
    this.#game = null;
    this.#before = null;
    this.#released = true;
    this.#step = false;
    globalThis.window?.removeEventListener("pointerdown", this.#pressedStep, true);
    globalThis.window?.removeEventListener("keydown", this.#pressedStep, true);
    this.#scene.input?.gamepad?.off("down", this.#pressedStep);
    this.#was.clear();
    this.#tail.length = 0;
  }

  #clearDrawn(): void {
    this.#lift.clear();
    for (const object of this.#objects) object.destroy();
    this.#objects = [];
    this.#placers = [];
  }

  #press(): void {
    this.finish();
  }

  #landOne({ still, free, opening, drew }: TableFrame): void {
    if (!free || this.#untilStill.length === 0 || (opening && !still)) {
      this.#waitedFrom = null;
      return;
    }
    const { now } = this.#scene.time;
    this.#waitedFrom ??= now;
    if (drew || (!still && now - this.#waitedFrom < LONGEST_WAIT_MS)) return;
    this.#waitedFrom = null;
    this.#untilStill.shift()!();
  }

  /** Once a frame: moves what is drawn, fires what is due and meets the plan's moments. */
  tick(frame: TableFrame): void {
    const paid = this.#pay();
    this.#landOne({ ...frame, free: frame.free && !this.#plan, drew: frame.drew || paid });
    const plan = this.#plan;
    if (!plan) return;
    const shown = this.#clock.at;
    const at = this.#clock.tick(this.#scene.time.now);
    while (this.#cued < plan.cues.length && plan.cues[this.#cued]!.at <= at) {
      this.#sound(plan.cues[this.#cued++]!);
    }
    if (at >= plan.endAt) {
      // Its last sounds ring out.
      this.#ringing = [];
      // Over pictures the table underneath is built: only a draw that waited is left to make.
      const owed = this.#stage !== "showing" || this.#deferred;
      this.#drop();
      this.#owed ||= owed;
      this.#pay();
      return;
    }
    let draw = false;
    while (this.#moments.length > 0 && this.#moments[0]! <= at) {
      this.#moments.shift();
      draw = true;
    }
    if (this.#stage === "due" && this.#mayBuild(at, shown, plan)) return this.#buildNew();
    // Until the new table is built the hit waits with it: a finger still down keeps the old one.
    const hit = !this.#released && this.#stage !== "due" && at >= plan.releaseAt;
    if (hit) this.#released = true;
    if (this.#stage === "showing") {
      if (hit) this.#showNew(plan);
      // Cannot be pictured: the table is built already, so it is shown as it is.
      else if (!this.#released && !this.#pictures!.picture()) this.#dropPictures();
      this.#pictures?.land(at);
      for (const place of this.#placers) place(at);
      this.#pictures?.refresh();
      return;
    }
    for (const place of this.#placers) place(at);
    if (hit) this.release();
    // Due, the screen is left as it is: the build draws what the moments would have.
    // The hit's own moment may have come and gone while a picture was still due that then could not be taken.
    if ((draw || hit) && this.#stage !== "due") this.#redrawNow();
  }

  #redrawNow(): void {
    this.#forced = true;
    try {
      this.redraw();
    } finally {
      this.#forced = false;
    }
  }

  /**
   * Whether to build the new table on this frame. A frame of the motion is shown first, and a press still down keeps
   * the control it went down on, as in `#pay`. With nothing held back the screen is already wrong, so it is at once.
   */
  #mayBuild(at: number, shown: number, plan: LooseMotionPlan): boolean {
    if (this.#scene.input.activePointer.isDown) return false;
    if (this.#released) return true;
    if (at <= 0) return false;
    // A dropped card strikes too soon for a build to come first: its blow is drawn, then the table is built under it.
    if (plan.acts.some((act) => act.kind === "lunge" && act.dropped)) return shown >= plan.releaseAt;
    const thwart = plan.acts.some((act) => act.kind === "lunge" && act.tone === "threat" && act.hit === plan.releaseAt);
    const latest = Math.max(1, plan.releaseAt - WIND_UP_MS[thwart ? "threat" : "damage"]);
    return at >= latest || (at >= BUILD_AFTER_MS && !this.#storeSettling());
  }

  /** Pictures the table on screen and builds the new one, in one frame. */
  #buildNew(): void {
    if (!this.#pictures!.captureOld(this.#table)) {
      this.#dropPictures();
      // Not held back, the new table is wanted now; held, the hit draws it.
      if (this.#released) this.#redrawNow();
      return;
    }
    this.#seen = this.#frame!;
    this.#stage = "building";
    this.#deferred = false;
    // Built at or past the hit (a dropped card, or a finger that stayed down): the draw shows it at once.
    this.#released ||= this.#clock.at >= this.#plan!.releaseAt;
    this.release();
    this.#redrawNow();
  }

  /**
   * Whether the store has another update on the way: which teammates may act (`SessionStore#findOffTurnSeats`), or the
   * rest of a basic power's targets (`#fillPendingTargets`).
   */
  #storeSettling(): boolean {
    const store = appSession().store;
    const actions = store?.state.legal?.actions;
    const filling = actions?.kind === "turn" && actions.legal.some((entry) => "targetsPending" in entry);
    return filling || (store?.offTurnSeatsPending ?? false);
  }

  /** The hit over pictures: the new one shows, and the cards are set out again by the table they are now over. */
  #showNew(plan: LooseMotionPlan): void {
    this.#arrange(this.#frame!, this.#window);
    const piles: PileUntil[] = [];
    const seen = this.#seen!;
    const keep = (key: string, at: number): void => {
      const rect = seen.pileRects.get(key);
      if (rect && at > this.#clock.at) piles.push({ rect, at });
    };
    keep(pileKey("encounterDiscard"), pileLandsAt(plan, null));
    keep(pileKey("victoryDisplay"), pileLandsAt(plan, "victory"));
    for (const player of this.#game!.players)
      keep(pileKey("discard", player.playerId), pileLandsAt(plan, player.playerId));
    if (!this.#pictures!.release(piles)) this.#dropPictures();
  }

  #remember(frame: BoardFrame, onlyNew = false): void {
    for (const act of this.#plan?.acts ?? []) {
      if (act.kind === "wash") continue;
      const ids = act.kind === "burst" ? [act.target] : [act.card];
      if ((act.kind === "lunge" || act.kind === "throw" || act.kind === "power") && act.target) ids.push(act.target);
      if (act.kind === "power") ids.push(...act.also);
      if (act.kind === "form" && act.source) ids.push(act.source);
      if (act.kind === "travel") for (const end of [act.from, act.to]) if (end.kind === "card") ids.push(end.id);
      for (const id of ids) {
        // A card on its way out of a hand or out of play may already show on a pile: it starts where it was.
        const leaving = this.#plan!.flown.has(id) || this.#plan!.leftHand.has(id);
        if ((leaving || onlyNew) && this.#rects.has(id)) continue;
        const dropped = this.droppedFrom(id);
        const rect =
          dropped ??
          frame.handTurns.get(id)?.rect ??
          frame.hitRects.get(id) ??
          frame.focusRects.get(focusKey({ kind: "card", instanceId: id })) ??
          this.#tagOf(frame, id);
        if (rect) this.#rects.set(id, rect);
        const lean = dropped ? 0 : frame.handTurns.get(id)?.angle;
        if (lean !== undefined) this.#leans.set(id, lean);
      }
    }
  }

  /** Where the cards a campaign box's acts name stand now, on the table being left. */
  #rememberWas(frame: BoardFrame): void {
    for (const act of this.#plan?.acts ?? []) {
      if (act.kind === "wash" || act.kind === "burst") continue;
      const ids = [act.card];
      if (act.kind === "arrive" && typeof act.from === "object" && "under" in act.from) ids.push(act.from.under);
      if (act.kind === "glide") ids.push(act.from);
      if (act.kind === "activate") ids.push(act.old);
      if (act.kind === "capture") ids.push(act.on);
      for (const id of ids) {
        const rect =
          frame.handTurns.get(id)?.rect ??
          frame.hitRects.get(id) ??
          frame.focusRects.get(focusKey({ kind: "card", instanceId: id }));
        if (rect) this.#was.set(id, rect);
      }
    }
  }

  /** Where `id` lies on the table drawn last: its own place, or the box of the scenario area it is in. */
  #nowOf(id: InstanceId): Rect | null {
    const rect = this.#placeRect({ kind: "card", id });
    if (rect && this.#frame?.hitRects.has(id)) return rect;
    const area = Object.entries(this.#game?.scenarioPlayAreas ?? {}).find(([, each]) => each.cards.includes(id));
    return (
      this.#frame?.focusRects.get(focusKey({ kind: "card", instanceId: id })) ??
      (area ? this.#frame?.focusRects.get(focusKey({ kind: "scenarioArea", name: area[0] })) : undefined) ??
      null
    );
  }

  /** A teammate's card that has no place of its own on screen moves from and to their tag. */
  #tagOf(frame: BoardFrame, id: InstanceId): Rect | undefined {
    const instance = this.#game?.instances[id];
    const seat = this.#game?.players.find((player) => player.playerId === instance?.controllerId);
    return seat && seat.playerId !== this.#landing?.model?.perspectiveId
      ? frame.hitRects.get(seat.identity.instanceId)
      : undefined;
  }

  #pile(playerId: PlayerId | "victory" | null): Rect | null {
    const key =
      playerId === "victory"
        ? pileKey("victoryDisplay")
        : playerId === null
          ? pileKey("encounterDiscard")
          : pileKey("discard", playerId);
    return this.#rects.get(key) ?? null;
  }

  /** Puts up this draw's copy of what is moving. Called at the end of every Board draw. */
  render(frame: BoardFrame, window?: Rect, formFactor: FormFactor = "desktop"): void {
    this.#window = window ?? null;
    this.#formFactor = formFactor;
    this.#clearDrawn();
    this.#dropStale();
    this.#closeHand(frame);
    this.#table = [...(this.#scene.children?.list ?? [])];
    this.#cleanDraw = this.clean();
    this.#frame = frame;
    const plan = this.#plan;
    if (!plan) return;
    const building = this.#stage === "building";
    // Where things stand on the first draw after the command (scrolled into view) holds for the whole motion. Over a
    // picture they stand where the picture has them.
    if (!this.#resolved) {
      this.#resolved = true;
      this.#remember(frame, building);
    }
    if (building) {
      const seen = this.#seen!;
      // The drawn cards that move: the picture is taken again as they are lifted off and set back.
      const movers = plan.acts.flatMap((act) =>
        "card" in act ? (frame.cardArt?.get(act.card as InstanceId) ?? []) : [],
      );
      this.#pictures!.cover(this.#table, seen, frame, movers);
      this.#stage = "showing";
      this.#arrange(seen, this.#window);
      // The new table is the one a later step of this motion reads.
      this.#frame = frame;
      if (this.#released) this.#showNew(plan);
      else if (!this.#pictures!.picture()) this.#dropPictures();
      return;
    }
    this.#arrange(frame, this.#window);
  }

  /**
   * The hand just drawn without the cards that left it holds its old places until they have landed, then slides
   * together. A tween on each card, so over pictures of the table (`motion-picture.ts`) the hand is drawn live and
   * waits for the hit with the rest.
   */
  #closeHand(frame: BoardFrame): void {
    for (const tween of this.#closing.splice(0)) tween.remove();
    const plan = this.#plan;
    if (!plan || this.#still || plan.leftHand.size === 0) return;
    const lands = handLandsAt(plan.acts, plan.leftHand);
    // Built ahead of the hit, the slide's wait is counted from the hit, where its tween is let go.
    const since = Math.max(this.#clock.at, plan.releaseAt) - lands;
    if (since >= HAND_CLOSE_MS) return;
    for (const [id, box] of frame.handBoxes ?? []) {
      const was = this.#stood.get(id);
      const now = frame.handTurns.get(id);
      if (!was || !now || plan.leftHand.has(id)) continue;
      const dx = centerOf(was.rect).x - centerOf(now.rect).x;
      const fell = centerOf(was.rect).y - centerOf(now.rect).y;
      // A row that has moved since (the villain phase's panel came up under it) takes its cards: only the gap closes.
      const dy = Math.abs((was.row ?? 0) - (now.row ?? 0)) > now.rect.height / 10 ? 0 : fell;
      const turn = was.angle - now.angle;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(turn) < 0.5) continue;
      // By the ms since the cards landed: below zero it still waits, where it stood.
      const place = (ms: number): void => {
        const left = 1 - HAND_CLOSE(clampedProgress(ms, HAND_CLOSE_MS));
        // Where the fan has it now, which the mouse may have changed since the draw.
        const fan = frame.handTurns.get(id) ?? now;
        const at = centerOf(fan.rect);
        this.#slid.set(box, { x: dx * left, y: dy * left, angle: turn * left });
        box
          .setPosition(at.x - (box.parentContainer?.x ?? 0) + dx * left, at.y + dy * left)
          .setAngle(fan.angle + turn * left);
      };
      const done = (): void => {
        place(HAND_CLOSE_MS);
        closingBoxes.delete(box);
        this.#slid.delete(box);
      };
      this.#scene.tweens.killTweensOf(box);
      closingBoxes.add(box);
      place(since);
      // No delay: Phaser says nothing during one, and the mouse may move the fan meanwhile.
      const clock = { ms: since };
      const tween = this.#scene.tweens.add({
        targets: clock,
        ms: HAND_CLOSE_MS,
        duration: HAND_CLOSE_MS - since,
        onUpdate: () => place(clock.ms),
        onComplete: done,
      });
      ownTween(tween, box);
      this.#closing.push(tween);
      this.keep(tween, done);
    }
  }

  /** Sets out the moving cards by `frame`, the table they are over. */
  #arrange(frame: BoardFrame, window: Rect | null): void {
    this.#clearDrawn();
    this.#frame = frame;
    this.#window = window;
    // A pile's own place is read every draw: the victory display is only drawn once a card is in it.
    for (const [key, rect] of frame.pileRects) this.#rects.set(key, rect);
    for (const act of this.#plan!.acts) this.#draw(act);
    for (const place of this.#placers) place(this.#clock.at);
  }

  /** The whole screen. Its size is read by name: Phaser's `Size` has getters, which a spread leaves behind. */
  #screen(): Rect {
    return screenRect(this.#scene.scale.gameSize);
  }

  #special(still: boolean): SpecialDraw {
    return {
      scene: this.#scene,
      window: this.#window ?? this.#screen(),
      still,
      phone: isPhoneBar(this.#formFactor),
      seat: this.#landing?.model?.perspectiveId ?? null,
      card: (id, rect, look) => this.#card(id, rect, look),
      add: (object) => this.#add(object),
      slot: (id) => this.#slot(id),
      place: (run) => this.#placers.push(run),
      rect: (place) => this.#placeRect(place),
      side: (id) => {
        const frame = this.#frame;
        if (!frame?.sideShapes.has(id)) return null;
        const spot = frame.characterCards.get(id);
        return {
          picture: frame.sidePictures.get(id) ?? null,
          shape: frame.sideShapes.get(id)!,
          card: spot?.mode === "shown" ? spot.rest : null,
        };
      },
      near: (middle, but) => this.#near(middle, but),
      powers: () => this.#powers(),
      name: (id) => this.#faceName(id),
    };
  }

  /** The name on the face now showing, in the card language; null to say it as the engine does. */
  #faceName(id: InstanceId): string | null {
    const game = this.#game;
    const card = game && cardOf(game, id);
    if (!game || !card) return null;
    const local = localizedFaceOf(printedFaceCodeOf(card, faceOf(game, id)), artLanguageNow())?.n;
    if (local) return local;
    // Vision's mass forms have no name in the Spanish table; its other cards' text calls them these.
    return currentName(game, id) === "Dense" ? t("motion.form.dense") : null;
  }

  /**
   * Asks for every face of the seat's identity and form cards, so a change of face turns onto its picture. Called each
   * draw: a picture already held costs a lookup, and stays held.
   */
  preload(game: GameState, seat: PlayerId): void {
    // Drawn first, so an undone or resumed game has them for its first attack too.
    if (appSession().settings.reducedMotion) releasePowers(this.#scene);
    else {
      const playing =
        this.#plan?.acts.flatMap((act) => (act.kind === "power" && this.#plays(act) ? act.clip : [])) ?? [];
      readyPowers(this.#scene, game, seat, playing, this.#whenStill);
    }
    const player = game.players.find((each) => each.playerId === seat);
    if (!player) return;
    const art = cardArt(this.#scene);
    const forms = formCardGroupIds(game, player).flatMap((group) => group.ids);
    for (const id of [player.identity.instanceId, ...forms]) {
      const card = cardOf(game, id);
      if (!card) continue;
      const printing = player.identityPrinting as string | undefined;
      const printed =
        printing && id === player.identity.instanceId
          ? [artFor(card, { kind: "hero", printing }), artFor(card, { kind: "alterEgo", printing })]
          : [];
      for (const source of [...facesArtFor(card), ...printed]) art.request(this.#scene, source);
    }
  }

  /** Where a card is now, else where it was; a pile by its own box. */
  #placeRect(place: Place): Rect | null {
    if (place.kind === "pile") {
      const playerId = place.playerId;
      return this.#rects.get(pileKey(place.pile, playerId, place.name)) ?? null;
    }
    const frame = this.#frame;
    const of = (id: InstanceId): Rect | undefined =>
      frame?.hitRects.get(id) ?? frame?.focusRects.get(focusKey({ kind: "card", instanceId: id }));
    // A form card folded behind the front one has no place of its own: the stack's front card stands for it.
    const stack = this.#piles?.formCards?.find((group) => group.cards.some((card) => card.instanceId === place.id));
    return (
      of(place.id) ??
      this.#rects.get(place.id) ??
      stack?.cards.map((card) => of(card.instanceId)).find((rect) => rect !== undefined) ??
      null
    );
  }

  #powers(): ((size: number) => void)[] {
    return (this.#frame?.powerArt ?? []).map(({ rect, objects }) => {
      const middle = centerOf(rect);
      const swell = (size: number): void => {
        for (const object of objects) {
          const drawn = object as Phaser.GameObjects.Image;
          if (!drawn.scene) continue;
          // Where it was drawn, read once: a second arrangement finds it mid-jump.
          let rest = this.#rest.get(drawn);
          if (!rest) this.#rest.set(drawn, (rest = { x: drawn.x, y: drawn.y, sx: drawn.scaleX, sy: drawn.scaleY }));
          drawn
            .setPosition(middle.x + (rest.x - middle.x) * size, middle.y + (rest.y - middle.y) * size)
            .setScale(rest.sx * size, rest.sy * size);
        }
      };
      this.keep(NO_TWEEN, () => swell(1));
      return swell;
    });
  }

  /** Every card lying on the table round `middle` and in the hand, the near ones first. */
  #near(middle: Point, but: InstanceId): Jolted[] {
    const frame = this.#frame;
    const game = this.#game;
    if (!frame || !game) return [];
    const own = new Set([but, ...(getInstance(game, but)?.attachments ?? [])]);
    const far = (rect: Rect): number => Math.hypot(centerOf(rect).x - middle.x, centerOf(rect).y - middle.y);
    const lying = [...frame.hitRects]
      .filter(
        // Only what lies as a whole card, upright or a scheme on its side: a copy of a tile would not look like it.
        ([id, rect]) =>
          !own.has(id) &&
          !frame.handTurns.has(id) &&
          getInstance(game, id) &&
          rect.height >= 60 &&
          (isCard(rect) || (rect.width > rect.height && isScheme(cardOf(game, id)?.type))),
      )
      .map(([id, rect]): Jolted => ({ id, rect }));
    const held = [...(frame.handBoxes ?? [])].flatMap(([id, box]): Jolted[] => {
      const turned = frame.handTurns.get(id);
      if (!turned) return [];
      const inHand = (lift: number, turn: number): void => {
        // Where the fan has it now, which the mouse may have changed since the draw.
        const fan = frame.handTurns.get(id) ?? turned;
        const at = centerOf(fan.rect);
        // On top of where closing the hand has it just now.
        const off = this.#slid.get(box);
        box
          .setPosition(at.x - (box.parentContainer?.x ?? 0) + (off?.x ?? 0), at.y + (off?.y ?? 0) - lift)
          .setAngle(fan.angle + (off?.angle ?? 0) + turn);
      };
      this.keep(NO_TWEEN, () => inHand(0, 0));
      return [{ id, rect: turned.rect, inHand }];
    });
    return [...lying, ...held].sort((a, b) => far(a.rect) - far(b.rect));
  }

  #add<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.#objects.push(object);
    return object;
  }

  #draw(act: MotionAct): void {
    const still = appSession().settings.reducedMotion;
    if (act.kind === "burst") return this.#burst(act, still);
    if (act.kind === "power") return this.#power(act);
    if (act.kind === "form" || act.kind === "turn" || act.kind === "travel" || act.kind === "wash")
      return drawSpecial(this.#special(still), act);
    if (act.kind !== "lunge" && act.kind !== "throw" && act.kind !== "spend" && act.kind !== "defeat")
      return drawCampaign(
        {
          ...this.#special(still),
          was: (id) => this.#was.get(id) ?? null,
          now: (id) => this.#nowOf(id),
          from: this.#plan?.releaseAt ?? 0,
          disc: (id, radius) => this.#disc(id, radius),
          pileBox: (pile) =>
            this.#rects.get(
              typeof pile === "object"
                ? pileKey("dealt", pile.dealtTo)
                : pile === "deck"
                  ? pileKey("deck", this.#seat ?? undefined)
                  : pile === "scenarioDeck"
                    ? pileKey(pile, undefined, STONE_DECK)
                    : pileKey(pile),
            ) ?? null,
        },
        act,
      );
    const from = this.#rects.get(act.card) ?? null;
    if (act.kind === "lunge") {
      const target = this.#goal(act.target);
      if (from && target) this.#lunge(act, from, target);
      return;
    }
    if (act.kind === "spend") {
      const pile = this.#pile(act.playerId);
      if (!from) return;
      const card = this.#card(act.card, from);
      const to = pile
        ? { ...centerOf(pile), scale: pile.height / from.height }
        : { x: from.x + from.width / 2, y: this.#scene.scale.gameSize.height + 80, scale: 0.6 };
      const hand = { ...centerOf(from), scale: 1, angle: this.#leans.get(act.card) ?? 0 };
      const phone = isPhoneBar(this.#formFactor);
      this.#placers.push((now) => {
        const pose = spendPose(now - act.start, hand, to, phone);
        card.setPosition(pose.x, pose.y).setScale(pose.scale).setAngle(pose.angle);
        card.setVisible(now < act.end);
      });
      return;
    }
    if (act.kind === "defeat") {
      if (!from) return;
      // Over its old place while the held table still draws it there.
      const slot = this.#slot(act.card);
      const card = this.#card(act.card, from);
      const pile = this.#pile(act.victory ? "victory" : act.playerId);
      const rest = centerOf(from);
      // Beaten by a blow of this command, it takes it here: the table has already let go of it.
      const blow = this.#plan!.acts.find(
        (each) => each.kind === "burst" && each.tone === "damage" && each.target === act.card,
      );
      // The flash is the copy's shape: a picture tile's box round it would show as a pale block on the mat.
      const size = this.#copySize(act.card, from, this.#game!);
      const over = { x: rest.x - size.width / 2, y: rest.y - size.height / 2, width: size.width, height: size.height };
      const flash = !still && blow?.kind === "burst" ? this.#add(struckFlash(this.#scene, over).setDepth(911)) : null;
      const phone = isPhoneBar(this.#formFactor);
      this.#placers.push((now) => {
        const struck = blow?.kind === "burst" ? now - blow.start : -1;
        const shake = still ? 0 : struckShakeX(struck, phone);
        const up = now >= act.start && now < act.end;
        card.setVisible(up);
        flash?.setX(shake).setAlpha(up ? struckFlashAlpha(struck) : 0);
        slot.setVisible(!still && !this.#released && now >= act.lift);
        if (still) return void card.setPosition(rest.x, rest.y).setAlpha(1 - span(now, act.start, act.end));
        const beaten = beatenPose(now - act.lift, act.end - act.lift, phone);
        const lifted = { x: rest.x, y: rest.y - beaten.up };
        const { drop } = beaten;
        const p = between(
          between(rest, lifted, beaten.rise),
          pile ? centerOf(pile) : { x: rest.x, y: rest.y + from.height },
          drop,
        );
        const landed = pile ? Math.min(1, pile.height / from.height) : 0.5;
        card.setPosition(p.x + shake, p.y).setScale(lerp(beaten.scale, landed, drop));
        card.setAngle(beaten.angle);
        card.setAlpha(pile ? 1 : 1 - drop);
      });
      return;
    }
    this.#throw(act, from);
  }

  /** Where a card is held up over the table: a played event lower than one only being shown, over a desktop's hand. */
  #heldUpRect(played: boolean): Rect {
    const { width, height } = this.#scene.scale.gameSize;
    const tall = Math.round(Math.max(150, Math.min(300, height * 0.32, (width * 0.4) / CARD_ASPECT)));
    const phone = this.#formFactor === "phone";
    const middle = !played ? 0.46 : this.#formFactor === "desktop" ? 0.72 : phone ? 0.565 : 0.46;
    return {
      x: width / 2 - (tall * CARD_ASPECT) / 2,
      y: height * middle - tall / 2,
      width: tall * CARD_ASPECT,
      height: tall,
    };
  }

  #throw(act: Extract<MotionAct, { kind: "throw" }>, source: Rect | null): void {
    const played = act.from === "hand" && (act.target !== null || act.pile === null);
    const up = this.#heldUpRect(played);
    const tall = up.height;
    const card = this.#card(act.card, up);
    const from = source ?? up;
    const fromScale = Math.max(MIN_CARD_H, from.height) / tall;
    const goal = act.target ? this.#goal(act.target) : act.pile ? (this.#pile(act.pile) ?? undefined) : undefined;
    const sends = this.#sendsPower(act.card, act.target);
    const goalScale = sends ? 1 : goal ? Math.max(MIN_CARD_H * 0.8, Math.min(goal.height, tall)) / tall : 1;
    if (act.from === "hand" && act.target && goal) {
      const pile = act.pile === null ? null : this.#pile(act.pile);
      const event: EventThrow = {
        start: act.start,
        hit: act.hit,
        held: act.held,
        from: { ...centerOf(from), scale: fromScale, angle: this.#leans.get(act.card) ?? 0 },
        up: centerOf(up),
        goal: { ...(sends ? between(centerOf(up), centerOf(goal), SENDS_REACH) : centerOf(goal)), scale: goalScale },
        pile: pile ? { ...centerOf(pile), scale: Math.min(1, pile.height / tall) } : null,
        phone: isPhoneBar(this.#formFactor),
      };
      const aim = this.#add(this.#scene.add.graphics().setDepth(905));
      const poses = throwPoses(event);
      this.#placers.push((now) => {
        const pose = poses(now);
        card.setPosition(pose.x, pose.y).setScale(pose.scale).setAngle(pose.angle).setAlpha(pose.alpha);
        // Waiting on its payment it lies in the hand, whose place for it stands empty.
        card.setVisible(now < act.end && pose.alpha > 0);
        aim.clear();
        const line = aimAt(event, now);
        if (!line || line.to <= line.from) return;
        const to = centerOf(goal);
        this.#aim(aim, between(event.up, to, line.from), between(event.up, to, line.to), 1, TONE[act.tone]);
      });
      return;
    }
    // Held up for its target, it rises as a played event does.
    // A card chosen to be discarded.
    const shown = !played && act.from === "hand" && act.target === null && act.pile !== null;
    const riseMs = played ? EVENT_RISE_MS : shown ? SHOWN_RISE_MS : 420;
    const [come, go] = shown ? [shownRise, shownDrop] : [easeBoth, easeIn];
    // It leaves the hand leaning as it lay there, and stands up as it rises.
    const lean = act.from === "hand" && !act.held ? (this.#leans.get(act.card) ?? 0) : 0;
    this.#placers.push((now) => {
      const rise = act.held ? 1 : come(span(now, act.start, act.start + riseMs));
      const fly = goal ? go(span(now, act.fly, act.hit)) * (sends ? SENDS_REACH : 1) : 0;
      const risen = between(centerOf(from), centerOf(up), rise);
      const p = goal ? between(risen, centerOf(goal), fly) : risen;
      card.setAngle(lerp(lean, 0, rise));
      card.setPosition(p.x, p.y).setScale(lerp(lerp(fromScale, 1, rise), goalScale, fly));
      // Into its target it is gone on the hit; onto a pile, or behind its power, it stays until the end.
      const gone = !act.target ? 0 : sends ? span(now, act.end - 160, act.end) : span(now, act.hit, act.hit + 160);
      card.setAlpha(1 - gone).setVisible(now < act.end && gone < 1);
    });
  }

  /** The place a card has left: the card and all that is on it come off the table, and the mat shows. */
  #slot(id: InstanceId): Slot {
    const frame = this.#frame;
    // Reduced motion flies nothing, so nothing is taken off.
    const parts = (): readonly Phaser.GameObjects.GameObject[] => (this.#still ? [] : (frame?.cardArt?.get(id) ?? []));
    return cardSlot(this.#lift, parts).setVisible(true);
  }

  #lunge(act: Extract<MotionAct, { kind: "lunge" }>, place: Rect, target: Rect): void {
    const scene = this.#scene;
    // A character whose card lies on or under their side attacks with that card.
    const spot = this.#frame?.characterCards.get(act.card);
    const from = spot?.out ?? place;
    const rest = centerOf(from);
    const goal = centerOf(target);
    const color = TONE[act.tone];
    const slot = this.#slot(act.card);
    const aim = this.#add(scene.add.graphics().setDepth(905));
    const changes = this.#plan!.acts.some((each) => each.kind === "form" && each.card === act.card);
    const make = () => this.#card(act.card, from, changes ? "before" : undefined);
    const flight = spot
      ? characterCardFlight(scene, spot, make, <T extends Phaser.GameObjects.GameObject>(o: T) => this.#add(o))
      : null;
    const card = flight ? null : make();
    const tucked = spot !== undefined && spot.mode !== "shown";
    const sends = this.#sendsPower(act.card, act.target);
    const phone = isPhoneBar(this.#formFactor);
    const kind: LungeKind = act.dropped ? "dropped" : act.tone === "threat" ? "thwart" : "attack";
    const times = LUNGE_TIMES[kind];
    // A tucked card slides out where another leans back, and slides under again once it is home: its own times.
    const windAt = !tucked ? act.hit - times.lean - times.strike : act.dropped ? act.start : act.hit - 520;
    const goAt = !tucked ? windAt + times.lean : act.dropped ? act.start + 165 : act.hit - 260;
    const backAt = act.hit + (act.dropped ? 130 : 180);
    const aimed = {
      kind,
      rest,
      goal: { ...goal, width: target.width, height: target.height },
      phone,
      thwart: act.tone === "threat",
    };
    const struck = lungeReach(aimed);
    const poses = lungePoses(aimed);
    const underAt = tucked ? lerp(backAt, act.end, 0.55) : act.end;
    this.#placers.push((now) => {
      const on = now >= act.start && now < act.end + (act.rest ?? 0);
      slot.setVisible(on);
      card?.setVisible(on);
      aim.clear();
      if (!on) return void flight?.place(rest, 1, false);
      let p = rest;
      let scale = 1;
      let angle = 0;
      let sliding = false;
      if (!tucked) {
        ({ scale, angle, ...p } = poses(now - windAt));
      } else if (now >= underAt) {
        p = slidOut(spot, 1 - span(now, underAt, act.end));
        sliding = true;
      } else if (now >= backAt) {
        p = between(struck, rest, easeBoth(span(now, backAt, underAt)));
        scale = lerp(1.1, 1, span(now, backAt, underAt));
      } else if (now >= goAt) {
        p = between(rest, struck, easeIn(span(now, goAt, act.hit)));
        scale = lerp(1, 1.1, easeOut(span(now, goAt, act.hit)));
      } else {
        p = slidOut(spot, span(now, windAt, goAt));
        sliding = true;
      }
      if (sends && !sliding) p = between(rest, p, SENDS_REACH);
      card?.setPosition(p.x, p.y).setScale(scale).setAngle(angle);
      flight?.place(p, scale, true, sliding, angle);
      if (now >= goAt || act.dropped) return;
      // The aim: a dashed line growing from the card to what it is going for.
      this.#aim(aim, rest, goal, easeOut(span(now, act.start, act.start + 220)), color);
    });
  }

  /** A dashed line of aim from `from` towards `goal`, `reach` of the way grown. */
  #aim(aim: Phaser.GameObjects.Graphics, from: Point, goal: Point, reach: number, color: number): void {
    const tip = between(from, goal, reach);
    const length = Math.hypot(tip.x - from.x, tip.y - from.y);
    const dashes = Math.max(1, Math.floor(length / 22));
    for (const [wide, paint] of [
      [10, surface.ink.hex],
      [5, color],
    ] as const) {
      aim.lineStyle(wide, paint, 1);
      for (let i = 0; i < dashes; i++) {
        const a = between(from, tip, i / dashes);
        const b = between(from, tip, (i + 0.6) / dashes);
        aim.lineBetween(a.x, a.y, b.x, b.y);
      }
    }
    aim.fillStyle(color, 1).fillCircle(tip.x, tip.y, 9);
    aim.lineStyle(3, surface.ink.hex, 1).strokeCircle(tip.x, tip.y, 9);
  }

  /**
   * Where a hit lands: where its target stood, whatever the blow did to the rows. A villain who has lost their side to
   * it is hit in the place they now have, or the hit would lie on the villain who has the side instead. One whose own
   * card is shown on their side is hit on that.
   */
  #struck(id: InstanceId): { rect: Rect; side: boolean } | undefined {
    const now = this.#frame;
    const sided = this.#sided.has(id);
    const offSide = sided && now && !now.sideShapes.has(id) ? now.hitRects.get(id) : undefined;
    const shown = sided && !offSide ? this.#shownCards.get(id) : undefined;
    const rect = offSide ?? shown ?? this.#rects.get(id);
    return rect && { rect, side: sided && !offSide && !shown };
  }

  /** What a card strikes at: theirs, shown on their side, or where they stood, as it was before the blow. */
  #goal(id: InstanceId): Rect | undefined {
    return (this.#sided.has(id) && this.#shownCards.get(id)) || this.#rects.get(id);
  }

  /** What is seen of one hit at `rect` from the blow on: a beaten one is a card, narrower than a phone's tile of it. */
  #hitCard(id: InstanceId, rect: Rect): Rect {
    if (!this.#plan!.acts.some((each) => each.kind === "defeat" && each.card === id)) return rect;
    const size = this.#copySize(id, rect, this.#game!);
    const middle = centerOf(rect);
    return { ...size, x: middle.x - size.width / 2, y: middle.y - size.height / 2 };
  }

  /** It is being played, or its sheet is ready for when it is. */
  #plays(act: Extract<MotionAct, { kind: "power" }>): boolean {
    return this.#aimed.has(act) || (!this.#missed.has(act) && powerReady(this.#scene, act.clip));
  }

  /** The first it hits that the table shows. */
  #mainTarget(act: Extract<MotionAct, { kind: "power" }>): InstanceId | undefined {
    return [act.target, ...act.also].find((id) => this.#struck(id));
  }

  /** A power comes out of `card` and does the striking of `target`, so the card only leans into it. */
  #sendsPower(card: InstanceId, target: InstanceId | null): boolean {
    return this.#plan!.acts.some(
      (act) =>
        act.kind === "power" &&
        act.card === card &&
        (act.target === target || act.also.some((each) => each === target)) &&
        !this.#missed.has(act) &&
        this.#mainTarget(act) !== undefined &&
        powerReady(this.#scene, act.clip),
    );
  }

  /** Where a card strikes from: held up over the table if it is thrown, or setting out from its place. */
  #source(card: InstanceId): Rect | undefined {
    const thrown = this.#plan!.acts.find((act) => act.kind === "throw" && act.card === card);
    return thrown?.kind === "throw"
      ? this.#heldUpRect(thrown.from === "hand")
      : (this.#frame?.characterCards.get(card)?.out ?? this.#rects.get(card));
  }

  /** Where a power sets out from and what it hits, settled as it is first drawn: the blow may move any of them. */
  #course(act: Extract<MotionAct, { kind: "power" }>): { from: Point; target: Rect; marked: readonly Marked[] } | null {
    const main = this.#mainTarget(act);
    const target = main && this.#struck(main)?.rect;
    const source = this.#source(act.card);
    if (!target || !source) return null;
    // What it leaves on a card goes as that card lifts off in defeat.
    const marked = [act.target, ...act.also].flatMap((id) => {
      const struck = this.#struck(id);
      const falls = this.#plan!.acts.find((each) => each.kind === "defeat" && each.card === id);
      const until = falls?.kind === "defeat" ? falls.lift - act.hit : act.gone.includes(id) ? DEFEAT_AFTER_HIT : null;
      return struck ? [{ ...struck, within: falls && this.#hitCard(id, struck.rect), until }] : [];
    });
    return { from: centerOf(source), target, marked };
  }

  /** From the card that used it, over the moving cards and under the numbers. */
  #power(act: Extract<MotionAct, { kind: "power" }>): void {
    // One let go before it was first drawn would only appear halfway through.
    if (this.#missed.has(act)) return;
    const aim = this.#aimed.get(act) ?? this.#course(act);
    if (!aim) return;
    const played = playPower(this.#scene, act.clip, aim.from, aim.target, aim.marked);
    if (!played) {
      this.#missed.add(act);
      return;
    }
    this.#aimed.set(act, aim);
    for (const quad of played.quads) this.#add(quad.setDepth(950));
    this.#placers.push((now) => played.place(clipTime(act, now)));
  }

  /** Where the blow this number tells of comes from: whoever lunged, or the card thrown or played, as it lands. */
  #striker({ target, start }: Extract<MotionAct, { kind: "burst" }>): Rect | null {
    const blows = this.#plan!.acts.flatMap((act) =>
      (act.kind === "lunge" || act.kind === "throw") && act.hit === start ? [act] : [],
    );
    // One blow on several names only the first of them.
    const blow = blows.find((act) => act.target === target) ?? blows[0];
    return (blow && this.#source(blow.card)) ?? null;
  }

  /** Whether that blow comes from the right for who has `place`, as the table has it: a power that plays may stand on
   * the other side than its card, for room. */
  #fromRight(burst: Extract<MotionAct, { kind: "burst" }>, place: Rect): boolean {
    for (const act of this.#plan!.acts) {
      if (act.kind !== "power" || act.hit !== burst.start || ![act.target, ...act.also].includes(burst.target))
        continue;
      const aim = this.#missed.has(act) ? null : (this.#aimed.get(act) ?? this.#course(act));
      if (aim) return placeClip(act.clip, aim.from, place, this.#scene.scale.gameSize).power.flip;
    }
    return comesFromRight(place, this.#striker(burst));
  }

  #burst(act: Extract<MotionAct, { kind: "burst" }>, still: boolean): void {
    const lay = this.#struck(act.target)?.rect;
    if (!lay) return;
    const rect = this.#hitCard(act.target, lay);
    const scene = this.#scene;
    const radius = Math.max(30, Math.min(74, Math.min(rect.width, rect.height) * 0.3));
    const points = Array.from({ length: 22 }, (_, i) => {
      const r = i % 2 === 0 ? radius : radius * 0.68;
      const a = (Math.PI * 2 * i) / 22;
      return new Phaser.Math.Vector2(Math.cos(a) * r * 1.2, Math.sin(a) * r);
    });
    const star = scene.add.graphics();
    star.fillStyle(TONE[act.tone], 1).fillPoints(points, true);
    star.lineStyle(3, surface.ink.hex, 1).strokePoints(points, true, true);
    const words = act.texts.map((text, index) => {
      const size = index === 0 ? radius * 0.72 : radius * 0.43;
      const label = scene.add
        .text(0, 0, text, {
          ...textStyle(typeRole.stat, surface.paper.hex),
          fontSize: `${Math.round(size)}px`,
          stroke: cssOf(surface.ink.hex),
          strokeThickness: 5,
        })
        .setOrigin(0.5);
      label.setY(index === 0 ? 0 : radius * 0.58 + (index - 1) * size);
      fitText(label, Math.max(radius * 2.2, rect.width), size);
      return label;
    });
    const half = { width: Math.max(radius * 1.2, ...words.map((word) => word.width / 2)), height: radius };
    const at = numberSpot(rect, this.#fromRight(act, lay), half, this.#window ?? this.#screen());
    const box = this.#add(scene.add.container(at.x, at.y, [star, ...words]).setDepth(998));
    this.#placers.push((now) => {
      box.setVisible(now >= act.start && now < act.end);
      if (still) return void box.setAlpha(1 - span(now, act.start, act.end));
      const pop = numberPop(now - act.start);
      box.setScale(pop.scale).setAngle(pop.angle).setAlpha(pop.alpha);
      box.y = at.y + pop.dy;
    });
  }

  /** `id`'s card picture cut round, in a gold ring; the ring alone until the picture is in. */
  #disc(id: InstanceId, radius: number): Phaser.GameObjects.Container {
    const scene = this.#scene;
    const game = this.#game!;
    const card = cardOf(game, id);
    const key = card ? cardArt(scene).request(scene, artFor(card, faceOf(game, id))) : null;
    const ground = scene.add.graphics().fillStyle(surface.ink.hex, 1).fillCircle(0, 0, radius);
    const parts: Phaser.GameObjects.GameObject[] = [ground];
    if (key && scene.textures.exists(key)) {
      const source = scene.textures.get(key).getSourceImage() as { width: number; height: number };
      // A card's picture is in its upper half: the middle of the whole face is its text.
      const side = source.width * 0.8;
      const art = { x: source.width * 0.1, y: source.height * 0.08, width: side, height: side };
      parts.push(addRoundPicture(scene, { key, x: -radius, y: -radius, diameter: radius * 2, square: art }));
    }
    const ring = scene.add.graphics();
    ring.lineStyle(Math.max(4, radius * 0.12), GOLD, 1).strokeCircle(0, 0, radius);
    ring.lineStyle(2, surface.ink.hex, 1).strokeCircle(0, 0, radius + Math.max(2, radius * 0.06));
    parts.push(ring);
    return this.#add(scene.add.container(0, 0, parts));
  }

  /** How big the copy of a card lying in `rect` is made. */
  #copySize(instanceId: InstanceId, rect: Rect, shown: GameState): { width: number; height: number } {
    const game = this.#game!;
    const card = cardOf(game, instanceId);
    // A scheme lying on its side is copied as it lies, told by the face the copy wears: not by what it turns into.
    const sideways = rect.width > rect.height && isScheme((cardOf(shown, instanceId) ?? card)?.type);
    const mayFillSide =
      card?.type === "villain" || game.players.some((player) => player.identity.instanceId === instanceId);
    const height = sideways ? rect.height : Math.max(MIN_CARD_H, mayFillSide ? sideCardHeight(rect) : rect.height);
    return { width: sideways ? rect.width : height * CARD_ASPECT, height };
  }

  /** `instanceId` as a card of its own, the size of `rect`'s card, centered on its container. */
  #card(instanceId: InstanceId, rect: Rect, look?: CardLook): Phaser.GameObjects.Container {
    const scene = this.#scene;
    const game = this.#game!;
    const card = cardOf(game, instanceId);
    // A card that was facedown keeps its back, and its name, to itself even once it has left play.
    const before = this.#before;
    let shown = before && getInstance(before, instanceId)?.facedownAs ? before : game;
    if (look === "before") shown = before ?? game;
    else if (look === "after") shown = game;
    const { width, height } = this.#copySize(instanceId, rect, shown);
    const local: Rect = { x: -width / 2, y: -height / 2, width, height };
    const shadow = scene.add.graphics();
    fillCardShape(shadow.fillStyle(surface.ink.hex, 0.4), { ...local, x: local.x + 8, y: local.y + 10 });
    const face = faceOf(shown, instanceId);
    const printed = cardOf(shown, instanceId) ?? card;
    // A card going into a deck shows the back of what it is.
    const source =
      look === "back"
        ? CARD_BACKS[
            printed?.type === "treachery" ||
            printed?.type === "minion" ||
            getInstance(game, instanceId)?.ownerId === null
              ? "encounter"
              : "player"
          ]
        : artFor(printed, face);
    const image = drawArt(scene, cardArt(scene).request(scene, source), local, { fit: "cover" });
    const frame = scene.add.graphics();
    if (!image) fillCardShape(frame.fillStyle(surface.parchment.hex, 1), local);
    strokeCardShape(frame.lineStyle(3, surface.ink.hex, 1), local);
    const parts: Phaser.GameObjects.GameObject[] = [shadow, ...(image ? [image] : []), frame];
    if (!image && card && face.kind !== "back" && look !== "back") {
      const name = scene.add
        .text(0, 0, printed?.name ?? card.name, {
          ...textStyle(typeRole.label, surface.ink.hex),
          align: "center",
          wordWrap: { width: width - 8 },
        })
        .setOrigin(0.5);
      fitText(name, width - 8, typeRole.label.size);
      parts.push(name);
    }
    const at = centerOf(rect);
    return this.#add(scene.add.container(at.x, at.y, parts).setDepth(910));
  }
}
