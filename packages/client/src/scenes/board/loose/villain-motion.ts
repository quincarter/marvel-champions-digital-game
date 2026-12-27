/**
 * Draws the villain phase's motion on a table of loose cards (`view/loose-villain-motion.ts` plans it): the enemy's
 * lunge, the number that lands, a card dealt facedown and the phase's banner.
 *
 * Plans are kept with the time they began, so a redraw (which clears the display list) goes on where each was, and a
 * later step's motion plays over the end of the one before. Nothing here is interactive or waits to be waited on: any
 * press ends it all with everything in place, and still does what it was pressed for.
 */
import Phaser from "phaser";
import { cardOf, getInstance, type GameState, type InstanceId } from "@mc/engine";
import { artFor, CARD_BACKS, type ArtSource } from "../../../art/art-source.js";
import { cardArt, drawArt } from "../../../art/card-art.js";
import { t } from "../../../i18n/translate.js";
import { accent, signal, surface, typeRole } from "../../../tokens.js";
import { fillCardShape, strokeCardShape } from "../../../ui/card-frame.js";
import { cssOf, textStyle } from "../../../ui/theme.js";
import { fitText } from "../../../ui/widgets.js";
import { faceOf, type BoardModel } from "../../../view/board-model.js";
import { CARD_ASPECT, type Rect } from "../../../view/layout.js";
import { sideCardHeight } from "../../../view/loose-motion.js";
import {
  afterStrike,
  burstY,
  type TimedVillainAct,
  type VillainMotionPlan,
  type VillainTone,
} from "../../../view/loose-villain-motion.js";
import { clampedProgress, lerp } from "../../../view/motion-math.js";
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

interface Running {
  readonly plan: VillainMotionPlan;
  readonly startedAt: number;
  cued: number;
  /** The place each of its texts has over its card, kept for as long as it shows. */
  readonly slots: ReadonlyMap<TimedVillainAct, number>;
  /** The table before this step, for a card the step took out of the game. */
  readonly before: GameState | null;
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

export class VillainMotion {
  readonly #scene: Phaser.Scene;
  #running: Running[] = [];
  /** The table as it was, while a lunge has not yet struck. */
  #held: (VillainLanding & { readonly until: number; readonly owner: Running }) | null = null;
  /** Where each card was last drawn: a lunge and its number go on there when the card has left the table. */
  readonly #seen = new Map<InstanceId, Rect>();
  #objects: Phaser.GameObjects.GameObject[] = [];
  #placers: ((now: number) => void)[] = [];
  /** The table the copies on screen were made from. */
  #game: GameState | null = null;
  /** The strip of the screen the table has, for the banner. */
  #window: Rect | null = null;
  /** Called as each moment comes, by the animation's name. Sounds hang here. */
  onCue: ((name: string, atMs: number) => void) | null = null;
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
    const plan = afterStrike(step, (this.#held?.until ?? now) - now);
    this.lastPlan = plan;
    const running: Running = { plan, startedAt: now, cued: 0, slots: this.#slotsFor(plan), before: landing.game };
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

  /** Puts up this draw's copies of what is moving. Called at the end of every Board draw. */
  render(frame: BoardFrame, game: GameState | null, window: Rect): void {
    this.#clearDrawn();
    this.#game = game;
    this.#window = window;
    for (const [id, rect] of frame.hitRects) this.#seen.set(id, rect);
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
        this.onCue?.(cue.name, cue.at);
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

  #rect(frame: BoardFrame, id: InstanceId): Rect | null {
    return (
      frame.hitRects.get(id) ??
      frame.focusRects.get(focusKey({ kind: "card", instanceId: id })) ??
      this.#seen.get(id) ??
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
      const to = frame.pileRects.get(pileKey("dealt", act.playerId)) ?? (hero ? this.#rect(frame, hero) : null);
      if (from && to) this.#deal(act, startedAt, from, to);
      return;
    }
    const target = this.#rect(frame, act.target);
    if (!target) return;
    if (act.kind === "burst") return this.#burst(act, startedAt, target, still, running.slots.get(act) ?? 0);
    const from = this.#rect(frame, act.card);
    const game = getInstance(this.#game!, act.card) ? this.#game : running.before;
    if (from && game) this.#lunge(act, startedAt, from, target, game, frame.sideShapes.has(act.card));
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
    /** The attacker has a whole side of the table, whose picture stays while the copy moves. */
    side: boolean,
  ): void {
    const printed = cardOf(game, act.card);
    // A card facedown as a minion (a Drone) keeps its back.
    const facedown = Boolean(getInstance(game, act.card)?.facedownAs);
    const source = facedown ? CARD_BACKS.encounter : artFor(printed, faceOf(game, act.card));
    const rest = centerOf(from);
    const goal = centerOf(target);
    const slot = this.#add(this.#scene.add.graphics().setDepth(DEPTH - 1));
    if (!side) fillCardShape(slot.fillStyle(surface.ink.hex, 0.72), from);
    const card = this.#card(source, from);
    const strike = startedAt + act.hit;
    const back = between(rest, goal, -0.08);
    const struck = between(rest, goal, 0.75);
    this.#placers.push((now) => {
      const at = now - startedAt;
      const on = at >= act.start && at < act.end;
      slot.setVisible(on);
      card.setVisible(on);
      if (!on) return;
      const home = span(now, strike + 180, startedAt + act.end);
      let p = between(rest, back, easeOut(span(at, 0, act.hit * 0.35)));
      if (now >= strike + 180) p = between(struck, rest, easeOut(home));
      else if (at >= act.hit * 0.35) p = between(back, struck, span(at, act.hit * 0.35, act.hit) ** 2);
      card.setPosition(p.x, p.y).setScale(lerp(1.1, 1, home));
    });
  }

  #burst(
    act: Extract<TimedVillainAct, { kind: "burst" }>,
    startedAt: number,
    rect: Rect,
    still: boolean,
    slot: number,
  ): void {
    const scene = this.#scene;
    const radius = Math.max(30, Math.min(64, Math.min(rect.width, rect.height) * 0.4));
    const points = Array.from({ length: 22 }, (_, i) => {
      const r = i % 2 === 0 ? radius : radius * 0.68;
      const a = (Math.PI * 2 * i) / 22;
      return new Phaser.Math.Vector2(Math.cos(a) * r * 1.2, Math.sin(a) * r);
    });
    const star = scene.add.graphics();
    star.fillStyle(TONE[act.tone], 1).fillPoints(points, true);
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
    const at = centerOf(rect);
    const y = this.#window ? burstY(at.y, radius, radius * 1.4, slot, this.#window) : at.y;
    const burst = this.#add(scene.add.container(at.x, y, [star, number]).setDepth(DEPTH + 2));
    this.#placers.push((now) => {
      const t = now - startedAt;
      const on = t >= act.start && t < act.end;
      burst.setVisible(on);
      if (!on) return;
      if (!still) burst.setScale(lerp(1.35, 1, easeOut(span(t, act.start, act.start + 160))));
      burst.setAlpha(1 - span(t, act.end - 250, act.end));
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

  /** A band across the table's window: in by a fifth of its time, out from four fifths. */
  #banner(act: Extract<TimedVillainAct, { kind: "banner" }>, startedAt: number): void {
    const window = this.#window;
    if (!window) return;
    const scene = this.#scene;
    const height = 72;
    const g = scene.add.graphics();
    g.fillStyle(surface.ink.hex, 0.96).fillRect(0, -height / 2, window.width, height);
    g.fillStyle(accent.heroRed.hex, 1)
      .fillRect(0, -height / 2, window.width, 5)
      .fillRect(0, height / 2 - 5, window.width, 5);
    const text = scene.add
      .text(window.width / 2, 0, t("board.villainBanner"), textStyle(typeRole.screenTitle, surface.paper.hex))
      .setOrigin(0.5)
      .setLetterSpacing(2);
    fitText(text, window.width - 48, typeRole.screenTitle.size);
    const band = this.#add(scene.add.container(window.x, window.y + window.height / 2, [g, text]).setDepth(DEPTH + 4));
    this.#placers.push((now) => {
      const t = now - startedAt;
      const length = act.end - act.start;
      band.setVisible(t < act.end);
      const coming = easeOut(span(t, 0, length * 0.2));
      const going = span(t, length * 0.8, length) ** 2;
      band.x = window.x + lerp(-window.width, 0, coming) + lerp(0, window.width, going);
      // Off the table it is under the panel beside it, so it fades with the way it goes.
      band.setAlpha(Math.min(coming, 1 - going));
    });
  }
}
