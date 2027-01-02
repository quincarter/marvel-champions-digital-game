/**
 * Draws the villain phase's motion on a table of loose cards (`view/loose-villain-motion.ts` plans it): the enemy's
 * lunge, the number that lands, a card dealt facedown and the phase's banner.
 *
 * Plans are kept with the time they began, so a redraw (which clears the display list) goes on where each was, and a
 * later step's motion plays over the end of the one before. Nothing here is interactive or waits to be waited on: any
 * press ends it all with everything in place, and still does what it was pressed for.
 */
import { CardLift, cardSlot, type Slot } from "../card-lift.js";
import Phaser from "phaser";
import { cardOf, getInstance, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { artFor, CARD_BACKS, type ArtSource } from "../../../art/art-source.js";
import { cardArt, drawArt } from "../../../art/card-art.js";
import { t } from "../../../i18n/translate.js";
import { accent, signal, surface, typeRole } from "../../../tokens.js";
import { fillCardShape, strokeCardShape } from "../../../ui/card-frame.js";
import { cssOf, textStyle } from "../../../ui/theme.js";
import { fitText } from "../../../ui/widgets.js";
import type { AnimationSound } from "../../../view/animation-sounds.js";
import { faceOf, type BoardModel } from "../../../view/board-model.js";
import { CARD_ASPECT, type Rect } from "../../../view/layout.js";
import { sideCardHeight } from "../../../view/loose-motion.js";
import { cardSized } from "../../../view/travel.js";
import { slidOut, type CardSpot } from "../../../view/character-card.js";
import { characterCardFlight } from "./character-card-flight.js";
import { TILT_ANGLE, TILT_FIT, TILT_SHADE } from "../character-panel.js";
import { struckFlash, struckFlashAlpha, struckShakeX } from "./struck.js";
import {
  afterStrike,
  BOOST_FLY_MS,
  AIM_MS,
  BANNER_HELD_AT,
  LUNGE_BACK_MS,
  LUNGE_BODY_MS,
  LUNGE_HOME_MS,
  LUNGE_LEAN_MS,
  LUNGE_STRIKE_MS,
  DEFEND_AIM_AT,
  DEFEND_WORD_MS,
  DISCARD_MS,
  hushedPlan,
  liftAfterHits,
  defeatPose,
  placesFor,
  readRemaining,
  tintedStatus,
  type Hush,
  burstY,
  type TimedVillainAct,
  type VillainMotionPlan,
  type VillainTone,
} from "../../../view/loose-villain-motion.js";
import { clampedProgress, cubicBezier, lerp } from "../../../view/motion-math.js";
import { comesFromRight, numberPop, numberSpot } from "../../../view/number-pop.js";
import { pileKey, type BoardFrame } from "../context.js";
import { focusKey } from "../selection.js";

const TONE: Record<VillainTone, number> = {
  damage: accent.heroRed.hex,
  threat: signal.cost.hex,
  heal: signal.heal.hex,
  status: surface.ink.hex,
  defeat: surface.ink.hex,
};
/** Over the table and its own motion. */
const DEPTH = 920;
/** A spell's color stays for this many steps after it goes off, waiting for the status it puts on. */
const SPELL_STEPS = 2;

interface Running {
  plan: VillainMotionPlan;
  readonly startedAt: number;
  cued: number;
  /** The place each of its texts has over its card, kept for as long as it shows. */
  readonly slots: ReadonlyMap<TimedVillainAct, number>;
  /** The table before this step, for a card the step took out of the game. */
  readonly before: GameState | null;
  /** Where each card this step shows something at lay as it landed (`placesFor`). */
  readonly places: ReadonlyMap<InstanceId, Rect>;
  /** And where the card of each character lay whose side showed it: the blow may move it, or take it off the table. */
  readonly cards: ReadonlyMap<InstanceId, Rect>;
}

/** What the Board last drew, as a step of the phase lands on it. */
export interface VillainLanding {
  readonly model: BoardModel | null;
  readonly game: GameState | null;
}

type Point = { readonly x: number; readonly y: number };

const centerOf = (rect: Rect): Point => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
const between = (a: Point, b: Point, t: number): Point => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
const span = (at: number, from: number, to: number): number => clampedProgress(at - from, Math.max(1, to - from));
const easeOut = (t: number): number => 1 - (1 - t) ** 2;
const STRIKE_EASE = cubicBezier(0.7, 0, 0.9, 0.5);
const HOME_EASE = cubicBezier(0.4, 0, 0.2, 1);
const FLIGHT_EASE = cubicBezier(0.4, 0, 0.3, 1);
/** A defeated card's lift, and when it is up and leaves (ally-defeated.json). */
const LIFT_PX = 24;
const LIFTED_MS = 170;
const LEAVES_MS = 230;
const FALLEN_MS = 650;

/** The dashed line from an enemy to what it goes at: it wipes open, holds, and follows its head out as it goes. */
function aimLine(g: Phaser.GameObjects.Graphics, from: Point, to: Point, at: number, length: number): void {
  g.clear();
  if (at < 0 || at >= length) return;
  const gone = span(at, length * 0.85, length);
  const tail = between(from, to, gone);
  const tip = between(from, to, easeOut(span(at, 0, length * 0.45)));
  const dashes = Math.max(1, Math.floor(Math.hypot(to.x - from.x, to.y - from.y) / 22));
  for (const [wide, paint] of [
    [10, surface.ink.hex],
    [5, accent.heroRed.hex],
  ] as const) {
    g.lineStyle(wide, paint, 1 - gone);
    const reach = Math.hypot(tip.x - from.x, tip.y - from.y);
    const left = Math.hypot(tail.x - from.x, tail.y - from.y);
    const whole = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    for (let i = 0; i < dashes; i++) {
      const a = Math.max((i / dashes) * whole, left);
      const b = Math.min(((i + 0.6) / dashes) * whole, reach);
      if (b <= a) continue;
      const one = between(from, to, a / whole);
      const two = between(from, to, b / whole);
      g.lineBetween(one.x, one.y, two.x, two.y);
    }
  }
}

type Shaken = Phaser.GameObjects.GameObject & { x: number; parentContainer?: Shaken | null };

const outermost = (object: Phaser.GameObjects.GameObject): Shaken => {
  let item = object as Shaken;
  while (item.parentContainer) item = item.parentContainer;
  return item;
};

export class VillainMotion {
  readonly #scene: Phaser.Scene;
  #running: Running[] = [];
  /** The table as it was, while a lunge has not yet struck. */
  #held: (VillainLanding & { readonly until: number; readonly owner: Running }) | null = null;
  /** Where each step's cards lay, and the table they came from, for "Show that again" after a blow removed one. */
  #memory = new WeakMap<
    VillainMotionPlan,
    Pick<Running, "places" | "cards" | "before"> & { readonly seat: PlayerId | undefined }
  >();
  /** The places of the last step taken, for tests. */
  lastPlaces: ReadonlyMap<InstanceId, Rect> = new Map();
  /** Where each card lay on the table as last drawn, and nothing older. */
  readonly #seen = new Map<InstanceId, Rect>();
  #shownCards: Running["cards"] = new Map();
  /** When each card last struck was, or is to be, hit. */
  readonly #struckAt = new Map<InstanceId, number>();
  #objects: Phaser.GameObjects.GameObject[] = [];
  #placers: ((now: number) => void)[] = [];
  /** The table the copies on screen were made from. */
  #game: GameState | null = null;
  /** The strip of the screen the table has, for the banner. */
  #window: Rect | null = null;
  #phone = false;
  /** Puts back the table's own objects a shake moved. */
  #unshake: (() => void)[] = [];
  /** The drawn cards this motion holds off the table. */
  readonly #lift = new CardLift();
  /** Called as each moment comes, by the animation's name. Sounds hang here. */
  onCue: ((sound: AnimationSound) => void) | null = null;
  /** The last plan made, for tests and the e2e. */
  lastPlan: VillainMotionPlan | null = null;
  /** Draws the table. */
  redraw: () => void = () => undefined;

  constructor(scene: Phaser.Scene) {
    this.#scene = scene;
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.#tick, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.#tick, this);
      this.#drop();
    });
  }

  /** How long until the lunge the table is held for strikes; 0 with none. */
  get strikeRemaining(): number {
    return Math.max(0, (this.#held?.until ?? 0) - this.#scene.time.now);
  }

  /** Words said elsewhere, or over a place that has emptied: not floated here before the next step lands. */
  #hushed: readonly Hush[] = [];

  hush(hushed: readonly Hush[]): void {
    this.#hushed = [...this.#hushed, ...hushed];
    for (const running of this.#running) running.plan = hushedPlan(running.plan, this.#hushed);
  }

  /** A spell went off before the table said what it did: the next word of a status is the spell's color. */
  #spellTint: number | null = null;
  /** How many more steps may show that status before the spell is forgotten. */
  #spellSteps = 0;

  awaitSpell(tint: number | null): void {
    this.#spellTint = tint;
    this.#spellSteps = SPELL_STEPS;
  }

  /** What is left of a "Defends!" still being read: the reveal waits for it before it goes on. */
  get wordRemaining(): number {
    const now = this.#scene.time.now;
    const left = this.#running.flatMap((running) =>
      running.plan.still
        ? []
        : running.plan.acts.flatMap((act) =>
            act.kind === "defend" ? [running.startedAt + act.hit + DEFEND_WORD_MS - now] : [],
          ),
    );
    return Math.max(0, ...left);
  }

  /** What is left to see of a blow: the phase does not close over it. */
  get readRemaining(): number {
    const now = this.#scene.time.now;
    return Math.max(0, ...this.#running.map((running) => readRemaining(running.plan, now - running.startedAt)));
  }

  /** The red VILLAIN PHASE band of a step's motion is still crossing the screen. */
  get bannerUp(): boolean {
    const now = this.#scene.time.now;
    return this.#running.some(({ plan, startedAt }) =>
      plan.acts.some((act) => act.kind === "banner" && now - startedAt < act.end),
    );
  }

  get running(): boolean {
    return this.#running.length > 0;
  }

  /** The attacker and target of each lunge still to strike, newest first: the Board scrolls them into view. */
  get lunging(): InstanceId[] {
    const now = this.#scene.time.now;
    return this.#running
      .slice()
      .reverse()
      .flatMap((running) =>
        running.plan.acts.flatMap((act) =>
          act.kind === "lunge" && now < running.startedAt + act.hit ? [act.card, act.target] : [],
        ),
      );
  }

  /** Takes a step's plan. `landing` is the table still on screen. */
  land(step: VillainMotionPlan, landing: VillainLanding): void {
    // A hidden page has no frames to move in.
    if (globalThis.document?.hidden) return;
    if (this.#running.length === 0) this.#listen(true);
    const now = this.#scene.time.now;
    // What was hushed was the last step's.
    this.#hushed = [];
    let plan = afterStrike(step, (this.#held?.until ?? now) - now);
    if (this.#spellTint !== null) {
      const tinted = tintedStatus(plan, this.#spellTint);
      if (tinted !== plan || --this.#spellSteps <= 0) this.#spellTint = null;
      plan = tinted;
    }
    plan = liftAfterHits(plan, (card) => {
      const hit = this.#struckAt.get(card);
      return hit === undefined || plan.acts.some((act) => act.kind === "lunge") ? null : now - hit;
    });
    for (const act of plan.acts) if (act.kind === "lunge" && act.struck) this.#struckAt.set(act.target, now + act.hit);
    this.lastPlan = plan;
    const seat = landing.model?.perspectiveId;
    const remembered = this.#memory.get(step);
    const kept = remembered?.seat === seat ? remembered : undefined;
    const places =
      kept?.places ??
      placesFor(
        plan,
        (card) => this.#seen.get(card),
        (card) =>
          [...this.#running]
            .reverse()
            .find((each) => each.places.has(card))
            ?.places.get(card),
        (playerId) => {
          const hero = landing.game?.players.find((player) => player.playerId === playerId)?.identity.instanceId;
          return hero ? this.#seen.get(hero) : undefined;
        },
      );
    const before = kept ? kept.before : landing.game;
    const cards = kept?.cards ?? this.#shownCards;
    this.#memory.set(step, { seat, places, cards, before });
    this.lastPlaces = places;
    const running: Running = {
      plan,
      startedAt: now,
      cued: 0,
      slots: this.#slotsFor(plan),
      before,
      places,
      cards,
    };
    this.#running.push(running);
    // A step that holds nothing leaves an earlier lunge's hold until it strikes.
    if (plan.releaseAt > 0) this.#held = { ...landing, until: now + plan.releaseAt, owner: running };
  }

  /** Several things said over one card stand apart: each takes the first place none still showing has. */
  #slotsFor(plan: VillainMotionPlan): Map<TimedVillainAct, number> {
    const taken = new Map<InstanceId, Set<number>>();
    const on = (target: InstanceId): Set<number> => {
      const set = taken.get(target) ?? new Set<number>();
      taken.set(target, set);
      return set;
    };
    for (const running of this.#running)
      for (const [act, slot] of running.slots) if (act.kind === "burst") on(act.target).add(slot);
    const slots = new Map<TimedVillainAct, number>();
    for (const act of plan.acts) {
      if (act.kind !== "burst") continue;
      const set = on(act.target);
      let slot = 0;
      while (set.has(slot)) slot++;
      set.add(slot);
      slots.set(act, slot);
    }
    return slots;
  }

  /** The model and game to draw: those from before the step until its lunge strikes. */
  heldModel(live: BoardModel): BoardModel {
    const held = this.#held;
    return held?.model && held.model.perspectiveId === live.perspectiveId ? held.model : live;
  }

  heldGame(live: BoardModel): GameState | null {
    return this.#held?.model?.perspectiveId === live.perspectiveId ? this.#held.game : null;
  }

  /** Ends everything (or just `only`), with the table drawn as it is. True when there was anything to end. */
  finish(only: readonly Running[] = this.#running): boolean {
    const ending = this.#running.filter((running) => only.includes(running));
    if (ending.length === 0) return false;
    const release = this.#held !== null && ending.includes(this.#held.owner);
    if (release) this.#held = null;
    this.#running = this.#running.filter((running) => !ending.includes(running));
    const left = this.#running.length > 0;
    if (!left) this.#drop();
    // What still runs is drawn again without the copies of what ended.
    if (release || left) this.redraw();
    return true;
  }

  /** The table is laid out anew: nothing remembered of where cards lay holds. */
  forget(): void {
    this.#memory = new WeakMap();
    this.lastPlaces = new Map();
  }

  /** Drops everything without asking for a draw: the table being drawn has no loose cards to move on. */
  stop(): void {
    this.forget();
    this.#spellTint = null;
    if (this.#running.length > 0) this.#drop();
  }

  /** Puts up this draw's copies of what is moving. Called at the end of every Board draw. */
  render(frame: BoardFrame, game: GameState | null, window: Rect, phone = false): void {
    this.#clearDrawn();
    this.#game = game;
    this.#window = window;
    this.#phone = phone;
    this.#seen.clear();
    for (const [id, rect] of frame.hitRects) this.#seen.set(id, rect);
    const shown = [...frame.characterCards].filter(([, spot]) => spot.mode === "shown");
    this.#shownCards = new Map(shown.map(([id, { rest }]) => [id, rest]));
    for (const [key, rect] of frame.focusRects)
      if (key.startsWith("card:") && !frame.hitRects.has(key.slice(5) as InstanceId))
        this.#seen.set(key.slice(5) as InstanceId, rect);
    if (!game) return;
    const now = this.#scene.time.now;
    for (const running of this.#running) for (const act of running.plan.acts) this.#draw(act, running, frame);
    for (const place of this.#placers) place(now);
  }

  /** A press anywhere (the table, the phase's panel, a key, a pad button) ends the motion and still does its own job. */
  #listen(on: boolean): void {
    const turn = on ? "addEventListener" : "removeEventListener";
    globalThis.window?.[turn]("pointerdown", this.#press, true);
    globalThis.window?.[turn]("keydown", this.#press, true);
    this.#scene.input?.gamepad?.[on ? "on" : "off"]("down", this.#press);
  }

  /**
   * Ends what was moving when the press came, never what the press goes on to start. After its own handlers have run, so
   * the draw this asks for never takes a control from under it.
   */
  readonly #press = (): void => {
    const moving = [...this.#running];
    this.#scene.time.delayedCall(0, () => this.finish(moving));
  };

  #drop(): void {
    this.#listen(false);
    this.#clearDrawn();
    this.#running = [];
    this.#held = null;
  }

  #clearDrawn(): void {
    this.#lift.clear();
    for (const back of this.#unshake.splice(0)) back();
    for (const object of this.#objects) object.destroy();
    this.#objects = [];
    this.#placers = [];
  }

  #tick(): void {
    if (this.#running.length === 0) return;
    const now = this.#scene.time.now;
    for (const running of this.#running) {
      const { cues } = running.plan;
      while (running.cued < cues.length && cues[running.cued]!.at <= now - running.startedAt) {
        const cue = cues[running.cued++]!;
        this.onCue?.(cue.name);
      }
    }
    for (const place of this.#placers) place(now);
    this.#running = this.#running.filter((running) => now - running.startedAt < running.plan.endAt);
    const release = this.#held !== null && now >= this.#held.until;
    if (release) this.#held = null;
    if (this.#running.length === 0) {
      this.#listen(false);
      this.#clearDrawn();
    }
    if (release) this.redraw();
  }

  #add<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.#objects.push(object);
    return object;
  }

  /** Where a card is on this draw, else where it lay as `running`'s step landed. */
  #rect(frame: BoardFrame, id: InstanceId, running: Running): Rect | null {
    return (
      frame.hitRects.get(id) ??
      frame.focusRects.get(focusKey({ kind: "card", instanceId: id })) ??
      running.places.get(id) ??
      null
    );
  }

  #draw(act: TimedVillainAct, running: Running, frame: BoardFrame): void {
    const { startedAt } = running;
    const { still } = running.plan;
    if (act.kind === "banner") return this.#banner(act, startedAt);
    if (act.kind === "deal") {
      const from = frame.pileRects.get(pileKey("encounterDeck"));
      // A seat whose pile has no place of its own on screen is dealt to where its cards lie.
      const hero = this.#game?.players.find((player) => player.playerId === act.playerId)?.identity.instanceId;
      const to =
        frame.pileRects.get(pileKey("dealt", act.playerId)) ?? (hero ? this.#rect(frame, hero, running) : null);
      if (from && to) this.#deal(act, startedAt, from, to);
      return;
    }
    if (act.kind === "defend") {
      const defender = this.#rect(frame, act.card, running);
      if (defender) this.#defend(act, startedAt, defender, this.#rect(frame, act.enemy, running), still);
      return;
    }
    if (act.kind === "boost") {
      const from = frame.pileRects.get(pileKey("encounterDeck"));
      const enemy = this.#rect(frame, act.enemy, running);
      if (from && enemy) this.#boost(act, startedAt, from, enemy);
      return;
    }
    if (act.kind === "defeat") return this.#defeat(act, running, frame);
    if (act.kind === "discard") return this.#discard(act, running, frame);
    const target = this.#rect(frame, act.target, running);
    if (!target) return;
    // Everything lands on their card: their own, where their side showed it as the step landed, or what a beaten one's
    // tile turns into.
    const beaten = running.plan.acts.some((each) => each.kind === "defeat" && each.card === act.target);
    const on = running.cards.get(act.target) ?? (beaten ? cardSized(target, target.height) : target);
    if (act.kind === "burst") {
      // Whoever else the same attack hurts is hit from there too, but for the attacker.
      const blow = running.plan.acts.find((each) => each.kind === "lunge");
      const from =
        blow?.kind === "lunge" && blow.card !== act.target
          ? (frame.characterCards.get(blow.card)?.out ?? this.#rect(frame, blow.card, running))
          : null;
      return this.#burst(act, startedAt, on, from, still, running.slots.get(act) ?? 0);
    }
    const from = this.#rect(frame, act.card, running);
    const game = getInstance(this.#game!, act.card) ? this.#game : running.before;
    const spot = frame.characterCards.get(act.card);
    if (from && game) {
      this.#lunge(act, startedAt, spot?.out ?? from, on, game, this.#slot(frame, act.card), spot);
      if (act.struck) this.#struck(act, startedAt, target, running, frame);
    }
  }

  /** The hit card flashes white and shakes: its own objects on the table where it has them, else a copy over it. */
  #struck(
    act: Extract<TimedVillainAct, { kind: "lunge" }>,
    startedAt: number,
    rect: Rect,
    running: Running,
    frame: BoardFrame,
  ): void {
    const spot = frame.characterCards.get(act.target);
    // A defeated card goes on as a card: the flash takes that shape, not the box of the tile it lay in.
    const fallen = running.plan.acts.some((each) => each.kind === "defeat" && each.card === act.target);
    // A card that is not drawn takes no flash: its side's card-shaped middle does.
    const over =
      spot?.mode === "unseen"
        ? (frame.hoverSizeRects.get(act.target) ?? rect)
        : spot
          ? (spot.edge ?? spot.rest)
          : fallen
            ? cardSized(rect, rect.height)
            : rect;
    const flash = this.#add(struckFlash(this.#scene, over).setDepth(DEPTH + 1));
    // A character with a whole side of the table stays where it is. Any other shakes as it is drawn, leaning and
    // dim if it is exhausted: each object once, by the outermost box that holds it.
    const own = frame.sideShapes.has(act.target)
      ? []
      : [...(frame.inPlay.get(act.target) ?? []), ...(frame.cardArt.get(act.target) ?? [])];
    const moving = [...new Set(own.map(outermost))];
    const rests = moving.map((object) => object.x);
    if (moving.length > 0) this.#unshake.push(() => moving.forEach((object, i) => (object.x = rests[i]!)));
    // A defeated card shakes on the copy that goes on to its pile.
    if (fallen) {
      this.#placers.push((now) => flash.setAlpha(struckFlashAlpha(now - startedAt - act.hit)));
      return;
    }
    this.#placers.push((now) => {
      const at = now - startedAt - act.hit;
      flash.setAlpha(struckFlashAlpha(at));
      const dx = struckShakeX(at, this.#phone);
      moving.forEach((object, i) => (object.x = rests[i]! + dx));
      flash.x = dx;
    });
  }

  /** The place a card has left or is shaking out of: the card comes off the table while it is shown. */
  #slot(frame: BoardFrame, id: InstanceId): Slot {
    return cardSlot(this.#lift, () => frame.cardArt?.get(id) ?? []);
  }

  /** A card's face as the table has it, or had it before this step; a facedown one keeps its back. */
  #sourceOf(card: InstanceId, game: GameState): ArtSource | null {
    return getInstance(game, card)?.facedownAs ? CARD_BACKS.encounter : artFor(cardOf(game, card), faceOf(game, card));
  }

  /** It stays where it lay, lifts and tilts, then falls onto its pile. */
  #defeat(act: Extract<TimedVillainAct, { kind: "defeat" }>, running: Running, frame: BoardFrame): void {
    const from = running.places.get(act.card);
    const game = running.before ?? this.#game;
    if (!from || !game) return;
    const pile = act.victory
      ? frame.pileRects.get(pileKey("victoryDisplay"))
      : act.playerId === null
        ? frame.pileRects.get(pileKey("encounterDiscard"))
        : frame.pileRects.get(pileKey("discard", act.playerId));
    const card = this.#card(this.#sourceOf(act.card, game), from);
    // It sets off as it lay: an exhausted card leaning and dark.
    const exhausted = getInstance(game, act.card)?.exhausted === true;
    const lay = exhausted
      ? { angle: (TILT_ANGLE * 180) / Math.PI, scale: TILT_FIT, shade: TILT_SHADE }
      : { angle: 0, scale: 1, shade: 0 };
    const height = sideCardHeight(from);
    const width = height * CARD_ASPECT;
    const shade = this.#scene.add.graphics();
    fillCardShape(shade.fillStyle(surface.ink.hex, 1), { x: -width / 2, y: -height / 2, width, height });
    card.add(shade.setAlpha(lay.shade));
    const rest = centerOf(from);
    const up = { x: rest.x, y: rest.y - LIFT_PX };
    const down = pile ? centerOf(pile) : { x: rest.x, y: rest.y + from.height };
    const landed = pile ? Math.min(1, pile.height / from.height) : 0.5;
    const blow = running.plan.acts.find((each) => each.kind === "lunge" && each.struck && each.target === act.card);
    this.#placers.push((now) => {
      const at = now - running.startedAt;
      card.setVisible(at >= act.start && at < act.end);
      const gone = at - act.hit;
      const rise = FLIGHT_EASE(span(gone, 0, LIFTED_MS));
      const fall = FLIGHT_EASE(span(gone, LEAVES_MS, FALLEN_MS));
      const p = between(between(rest, up, rise), down, fall);
      const shake = blow ? struckShakeX(at - blow.hit, this.#phone) : 0;
      const pose = defeatPose(lay, rise, fall, landed);
      shade.setAlpha(pose.shade);
      card.setPosition(p.x + shake, p.y).setScale(pose.scale);
      card.setAngle(pose.angle).setAlpha(pile ? 1 : 1 - fall);
    });
  }

  /** From beside the phase's panel, at the table's far edge, onto the encounter discard. */
  #discard(act: Extract<TimedVillainAct, { kind: "discard" }>, running: Running, frame: BoardFrame): void {
    const pile = frame.pileRects.get(pileKey("encounterDiscard"));
    const game = this.#game;
    const window = this.#window;
    if (!pile || !game || !window) return;
    const height = Math.min(pile.height * 2.2, window.height * 0.6);
    const width = height * CARD_ASPECT;
    const from: Rect = {
      x: window.x + window.width - width - 12,
      y: window.y + (window.height - height) / 2,
      width,
      height,
    };
    const card = this.#card(this.#sourceOf(act.card, game), from);
    const landed = Math.min(1, pile.height / sideCardHeight(from));
    this.#placers.push((now) => {
      const at = now - running.startedAt - act.start;
      card.setVisible(at >= 0 && at < DISCARD_MS);
      const flown = FLIGHT_EASE(span(at, 0, DISCARD_MS));
      const p = between(centerOf(from), centerOf(pile), flown);
      card.setPosition(p.x, p.y).setScale(lerp(1, landed, flown));
    });
  }

  /** "Defends!" stamped on the character, then the dashed aim line from the enemy to it. */
  #defend(
    act: Extract<TimedVillainAct, { kind: "defend" }>,
    startedAt: number,
    defender: Rect,
    enemy: Rect | null,
    still: boolean,
  ): void {
    const scene = this.#scene;
    const to = centerOf(defender);
    const size = Math.round(Math.max(20, Math.min(40, scene.scale.gameSize.width * 0.022)));
    const text = scene.add
      .text(0, 0, t("motion.word.defends"), {
        ...textStyle(typeRole.stat, surface.paper.hex),
        fontSize: `${size}px`,
        stroke: cssOf(surface.ink.hex),
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    const rx = text.width / 2 + size * 0.8;
    const points = Array.from({ length: 28 }, (_unused, i) => {
      const r = i % 2 === 0 ? 1 : 0.78;
      const a = (Math.PI * 2 * i) / 28;
      return new Phaser.Math.Vector2(Math.cos(a) * rx * r, Math.sin(a) * size * 1.15 * r);
    });
    const star = scene.add.graphics();
    star.fillStyle(signal.heal.hex, 1).fillPoints(points, true);
    star.lineStyle(3, surface.ink.hex, 1).strokePoints(points, true, true);
    const word = this.#add(
      scene.add
        .container(to.x, to.y, [star, text])
        .setDepth(DEPTH + 3)
        .setAngle(-5),
    );
    const aim = still || !enemy ? null : this.#add(scene.add.graphics().setDepth(DEPTH + 2));
    this.#placers.push((now) => {
      const at = now - startedAt;
      word.setVisible(at >= act.hit && at < act.hit + DEFEND_WORD_MS);
      if (still) word.setAlpha(1 - span(at, act.hit, act.hit + DEFEND_WORD_MS));
      else {
        const pop = numberPop(at - act.hit);
        word.setScale(pop.scale).setAngle(pop.angle - 5);
        word.setPosition(to.x, to.y + pop.dy).setAlpha(pop.alpha);
      }
      if (aim) aimLine(aim, centerOf(enemy!), to, at - DEFEND_AIM_AT, act.end - DEFEND_AIM_AT);
    });
  }

  #card(source: ArtSource | null, rect: Rect): Phaser.GameObjects.Container {
    const scene = this.#scene;
    const height = sideCardHeight(rect);
    const width = height * CARD_ASPECT;
    const local: Rect = { x: -width / 2, y: -height / 2, width, height };
    const shadow = scene.add.graphics();
    fillCardShape(shadow.fillStyle(surface.ink.hex, 0.4), { ...local, x: local.x + 8, y: local.y + 10 });
    const image = source ? drawArt(scene, cardArt(scene).request(scene, source), local, { fit: "cover" }) : null;
    const frame = scene.add.graphics();
    if (!image) fillCardShape(frame.fillStyle(surface.parchment.hex, 1), local);
    strokeCardShape(frame.lineStyle(3, surface.ink.hex, 1), local);
    const at = centerOf(rect);
    const parts: Phaser.GameObjects.GameObject[] = [shadow, ...(image ? [image] : []), frame];
    return this.#add(scene.add.container(at.x, at.y, parts).setDepth(DEPTH));
  }

  #lunge(
    act: Extract<TimedVillainAct, { kind: "lunge" }>,
    startedAt: number,
    from: Rect,
    target: Rect,
    game: GameState,
    slot: Slot,
    /** Where the attacker's own card lies, when the table shows it: it goes from there and back. */
    spot?: CardSpot,
  ): void {
    const source = this.#sourceOf(act.card, game);
    const rest = centerOf(from);
    const goal = centerOf(target);
    const flight = spot
      ? characterCardFlight(
          this.#scene,
          spot,
          () => this.#card(source, from),
          <T extends Phaser.GameObjects.GameObject>(o: T) => this.#add(o),
        )
      : null;
    const card = flight ? null : this.#card(source, from);
    const tucked = spot !== undefined && spot.mode !== "shown";
    const go = startedAt + act.hit - LUNGE_STRIKE_MS;
    const dx = goal.x - rest.x;
    const dy = goal.y - rest.y;
    const far = Math.hypot(dx, dy) || 1;
    const along = (by: number): Point => ({ x: rest.x + (dx / far) * by, y: rest.y + (dy / far) * by });
    // A tucked card keeps its own slide, out and under its side.
    const back = tucked ? rest : along(-(this.#phone ? 10 : Math.min(26, far * 0.05)));
    const stop = Math.min(Math.min(target.width, target.height) * 0.55, far * 0.6);
    const struck = tucked ? between(rest, goal, 0.75) : along(far - stop);
    const tilt = tucked ? 0 : (dx < 0 ? -1 : 1) * Math.min(9, Math.max(6, Math.abs(dx) / 60));
    const aim = act.aim ? this.#add(this.#scene.add.graphics().setDepth(DEPTH - 1)) : null;
    this.#placers.push((now) => {
      const at = now - startedAt;
      const on = at >= act.start && at < act.end;
      // A card home again is the table's to show, with its counters.
      const moving = on && (tucked || now - go < LUNGE_HOME_MS);
      if (aim) aimLine(aim, rest, goal, at - act.start, AIM_MS);
      slot.setVisible(moving);
      card?.setVisible(moving);
      if (!moving) return void flight?.place(rest, 1, false);
      const t = now - go;
      const lean = span(t, 0, LUNGE_LEAN_MS);
      const strike = span(t, LUNGE_LEAN_MS, LUNGE_STRIKE_MS);
      const underAt = tucked ? lerp(LUNGE_STRIKE_MS + 180, LUNGE_BODY_MS, 0.55) : LUNGE_HOME_MS;
      const backAt = tucked ? LUNGE_STRIKE_MS + 180 : LUNGE_BACK_MS;
      let p = rest;
      let angle = 0;
      let scale = 1;
      let sliding = false;
      if (tucked && t >= underAt) {
        p = slidOut(spot, 1 - span(t, underAt, LUNGE_BODY_MS));
        sliding = true;
      } else if (t >= backAt) {
        const home = span(t, backAt, underAt);
        const eased = tucked ? easeOut(home) : HOME_EASE(home);
        p = between(struck, rest, eased);
        angle = lerp(tilt, 0, eased);
        scale = lerp(tucked ? 1.1 : 1.02, 1, eased);
      } else if (t >= LUNGE_LEAN_MS) {
        const eased = tucked ? strike ** 2 : STRIKE_EASE(strike);
        p = between(back, struck, eased);
        angle = lerp(-tilt, tilt, eased);
        scale = lerp(1.06, tucked ? 1.1 : 1.02, eased);
      } else if (tucked) {
        p = slidOut(spot, lean);
        sliding = true;
      } else if (t > 0) {
        p = between(rest, back, easeOut(lean));
        angle = lerp(0, -tilt, easeOut(lean));
        scale = lerp(1, 1.06, easeOut(lean));
      }
      card?.setPosition(p.x, p.y).setScale(scale).setAngle(angle);
      flight?.place(p, scale, true, sliding, angle);
    });
  }

  #burst(
    act: Extract<TimedVillainAct, { kind: "burst" }>,
    startedAt: number,
    rect: Rect,
    from: Rect | null,
    still: boolean,
    slot: number,
  ): void {
    const scene = this.#scene;
    const radius = Math.max(30, Math.min(64, Math.min(rect.width, rect.height) * 0.3));
    const points = Array.from({ length: 22 }, (_, i) => {
      const r = i % 2 === 0 ? radius : radius * 0.68;
      const a = (Math.PI * 2 * i) / 22;
      return new Phaser.Math.Vector2(Math.cos(a) * r * 1.2, Math.sin(a) * r);
    });
    const star = scene.add.graphics();
    star.fillStyle(act.tint ?? TONE[act.tone], 1).fillPoints(points, true);
    star.lineStyle(3, surface.ink.hex, 1).strokePoints(points, true, true);
    // The sign or the word says what happened, so the color is not all that does.
    const number = scene.add
      .text(0, 0, act.text, {
        ...textStyle(typeRole.stat, surface.paper.hex),
        fontSize: `${Math.round(radius * 0.75)}px`,
        stroke: cssOf(surface.ink.hex),
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    fitText(number, radius * 2, radius * 0.75);
    const half = { width: Math.max(radius * 1.2, number.width / 2), height: radius };
    const at = this.#window ? numberSpot(rect, comesFromRight(rect, from), half, this.#window) : centerOf(rect);
    const y = this.#window ? burstY(at.y, radius, radius * 1.4, slot, this.#window) : at.y;
    const burst = this.#add(scene.add.container(at.x, y, [star, number]).setDepth(DEPTH + 2));
    this.#placers.push((now) => {
      const t = now - startedAt;
      const on = t >= act.start && t < act.end;
      burst.setVisible(on);
      if (!on) return;
      if (still) burst.setAlpha(1 - span(t, act.end - 250, act.end));
      else {
        const pop = numberPop(t - act.start);
        burst
          .setScale(pop.scale)
          .setAngle(pop.angle)
          .setY(y + pop.dy)
          .setAlpha(pop.alpha);
      }
    });
  }

  #deal(act: Extract<TimedVillainAct, { kind: "deal" }>, startedAt: number, from: Rect, to: Rect): void {
    const card = this.#card(CARD_BACKS.encounter, from);
    const landed = Math.min(1, to.height / from.height);
    this.#placers.push((now) => {
      const t = now - startedAt;
      card.setVisible(t >= act.start && t < act.end);
      const flown = easeOut(span(t, act.start, act.end));
      const p = between(centerOf(from), centerOf(to), flown);
      card.setPosition(p.x, p.y).setScale(lerp(1, landed, flown));
    });
  }

  /** Facedown from the encounter deck onto the enemy it is for. */
  #boost(act: Extract<TimedVillainAct, { kind: "boost" }>, startedAt: number, from: Rect, to: Rect): void {
    const card = this.#card(CARD_BACKS.encounter, from);
    const landed = Math.min(1, (to.height * 0.5) / from.height);
    this.#placers.push((now) => {
      const at = now - startedAt;
      card.setVisible(at >= act.start && at < act.end);
      const flown = FLIGHT_EASE(span(at, act.start, BOOST_FLY_MS));
      const p = between(centerOf(from), centerOf(to), flown);
      card
        .setPosition(p.x, p.y)
        .setScale(lerp(1, landed, flown))
        .setAlpha(1 - span(at, BOOST_FLY_MS, act.end));
    });
  }

  /** A slanted red band across the screen, its ends never shown: in by a fifth of its time, out from four fifths. */
  #banner(act: Extract<TimedVillainAct, { kind: "banner" }>, startedAt: number): void {
    const window = this.#window;
    if (!window) return;
    const scene = this.#scene;
    const screen = scene.scale.gameSize;
    const height = this.#phone ? 84 : 150;
    const half = screen.width * 0.6;
    const rise = half * Math.tan((3 * Math.PI) / 180);
    const corners = [
      new Phaser.Math.Vector2(-half, -height / 2 + rise),
      new Phaser.Math.Vector2(half, -height / 2 - rise),
      new Phaser.Math.Vector2(half, height / 2 - rise),
      new Phaser.Math.Vector2(-half, height / 2 + rise),
    ];
    const g = scene.add.graphics();
    g.fillStyle(accent.heroRed.hex, 1).fillPoints(corners, true);
    g.lineStyle(5, surface.ink.hex, 1);
    g.lineBetween(corners[0]!.x, corners[0]!.y, corners[1]!.x, corners[1]!.y);
    g.lineBetween(corners[3]!.x, corners[3]!.y, corners[2]!.x, corners[2]!.y);
    const size = this.#phone ? 46 : 94;
    const text = scene.add
      .text(0, 0, t("board.villainBanner"), {
        ...textStyle(typeRole.screenTitle, surface.paper.hex),
        fontSize: `${size}px`,
      })
      .setOrigin(0.5)
      .setShadow(4, 4, cssOf(surface.ink.hex), 0)
      .setPadding(4, 4, 8, 8);
    fitText(text, window.width - 32, size);
    text.setAngle(-3);
    const x = window.x + window.width / 2;
    const y = screen.height * 0.4 + height / 2;
    // The text stays over the table while the band reaches under whatever stands beside it.
    text.y = -(x - screen.width / 2) * Math.tan((3 * Math.PI) / 180);
    text.x = x - screen.width / 2;
    const band = this.#add(scene.add.container(screen.width / 2, y, [g, text]).setDepth(DEPTH + 4));
    this.#placers.push((now) => {
      const t = now - startedAt;
      const length = act.end - act.start;
      band.setVisible(t < act.end);
      const coming = easeOut(span(t, 0, BANNER_HELD_AT));
      const going = span(t, length * 0.8, length) ** 2;
      band.x = screen.width / 2 + lerp(-screen.width * 1.15, 0, coming) + lerp(0, screen.width * 1.15, going);
    });
  }
}
