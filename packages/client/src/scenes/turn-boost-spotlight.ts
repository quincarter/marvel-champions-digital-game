/**
 * The boost card spotlight over the table (#1404): a boost card turned faceup outside the villain phase (an event that
 * makes the villain attack on a player's turn, a treachery or nemesis revealed then, a villainous minion's Quickstrike)
 * gets the same spotlight the villain phase gives its own flips (#1388), one card after another. The Board launches it
 * with a command's flips (`view/boost-spotlight.ts`'s `turnBoostSpotlightsOf`) and adds any that a later command turns
 * up while it plays.
 *
 * It follows the same setting: "Click to continue" waits for a tap, a click, Enter / Space / Escape or A / B; "Auto" goes
 * on its own after the chosen time. While it is up the Board and the decision sheet take neither pointer nor keys, so a
 * decision the attack opened waits under it, and a game the attack ended shows Game over once it has played
 * (`BoardScene.releaseOutcome`).
 *
 * The table under it already shows what the command did (the damage, the boost card in the encounter discard pile), so
 * a near-opaque scrim covers it from the first frame, with a window left over the card the number flies to.
 */
import Phaser from "phaser";
import { artFor } from "../art/art-source.js";
import { cardArt } from "../art/card-art.js";
import { cardOf } from "@mc/engine";
import { appSession } from "../session.js";
import { boostSpotlightSeconds } from "../settings.js";
import { surface } from "../tokens.js";
import { drawBoostSpotlight } from "../ui/boost-spotlight.js";
import { HoverPreview, hoverCardHitsOf, resetHoverCards, screenHoverArea } from "../ui/card-hover-preview.js";
import { destroyChildren } from "../ui/destroy-children.js";
import {
  autoSpotlightHoldMs,
  SPOTLIGHT_OUTRO_MS,
  spotlightEndAt,
  type BoostSpotlight,
  type SpotlightTiming,
} from "../view/boost-spotlight.js";
import type { Rect } from "../view/layout.js";
import { cardName } from "../view/names.js";
import { bindExtraInput } from "./extra-input.js";
import { SCENES } from "./keys.js";

export interface TurnBoostSpotlightData {
  readonly spots: readonly BoostSpotlight[];
}

/** What the overlay needs of the Board under it. */
interface TableUnder {
  tableCardRect(id: string, stat?: "ATK" | "SCH"): Rect | null;
  releaseOutcome(from: "turnBoostSpotlight"): void;
}

/** The scenes this overlay switches off while it is up: the table, and the decision sheet over it. */
const COVERED = [SCENES.board, SCENES.choice] as const;

/** How dark the table is under the spotlight: enough that what the command already did on it cannot be read. */
const TABLE_SCRIM_ALPHA = 0.9;

export class TurnBoostSpotlightOverlay extends Phaser.Scene {
  #queue: BoostSpotlight[] = [];
  #playing: { readonly spot: BoostSpotlight; readonly startedAt: number; readonly timing: SpotlightTiming } | null =
    null;
  #timer: Phaser.Time.TimerEvent | null = null;
  /** Keys already played or queued, so a redraw of the same command never plays a flip twice. */
  #seen = new Set<string>();
  /** The scenes under it whose input it switched off, to switch back on when it goes. */
  #covered = new Map<Phaser.Scene, { readonly pointer: boolean; readonly keyboard: boolean }>();
  #hover: HoverPreview | null = null;

  constructor() {
    super(SCENES.turnBoostSpotlight);
  }

  create(data: TurnBoostSpotlightData): void {
    this.#queue = [];
    this.#playing = null;
    this.#timer = null;
    this.#seen = new Set();
    this.#covered = new Map();
    this.enqueue(data.spots);
    const press = (): void => this.#continue();
    // The shared guarded bindings: a held key's repeat, a chord, a key typed in a field or one meant for a screen above
    // this one sends nothing on, and a pad press is one press.
    bindExtraInput(this, {
      keys: { enter: press, escape: press, " ": press },
      keysOncePerPress: true,
      intents: { activate: press, cancel: press },
    });
    this.scale.on("resize", this.#draw, this);
    // The card's picture can arrive after its first frame: redraw with it, as the villain phase does.
    const artOff = cardArt(this).onArrived(() => this.#draw());
    // The card hover popover over the spotlit card, as everywhere a card is shown (the card notes itself as it is drawn).
    this.#hover = new HoverPreview(this, {
      hits: () => hoverCardHitsOf(this),
      skipLarge: false,
      area: (pointer) => screenHoverArea(this, pointer, { beneath: [SCENES.choice, SCENES.villainPhase] }),
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      artOff();
      this.#hover?.destroy();
      this.#hover = null;
      this.scale.off("resize", this.#draw, this);
      this.#timer?.remove();
      this.#timer = null;
      // Only what this switched off goes back on: a scene that was already locked by another overlay is left to it (and
      // to its own close, which may have come first).
      for (const [scene, before] of this.#covered) {
        if (before.pointer) scene.input.enabled = true;
        if (before.keyboard && scene.input.keyboard) scene.input.keyboard.enabled = true;
      }
      this.#covered.clear();
      if (__MC_TEST_HOOKS__)
        delete (window as unknown as { __mcBoostSpotlightDebug?: unknown }).__mcBoostSpotlightDebug;
      this.#board()?.releaseOutcome("turnBoostSpotlight");
    });
    this.#next();
  }

  /** More flips, from a command that came in while this plays: they play after the ones already queued. */
  enqueue(spots: readonly BoostSpotlight[]): void {
    for (const spot of spots) {
      if (this.#seen.has(spot.key)) continue;
      this.#seen.add(spot.key);
      this.#queue.push(spot);
    }
  }

  #board(): TableUnder | null {
    return this.scene.isActive(SCENES.board) ? (this.scene.get(SCENES.board) as unknown as TableUnder) : null;
  }

  /**
   * Switches off input on the table and the decision sheet, if up: on every frame, since a command that comes in while
   * a card waits for a press (a followed host's) can open a decision sheet that was not there when it started.
   */
  #cover(): void {
    for (const key of COVERED) {
      const scene = this.scene.get(key);
      if (!scene || !this.scene.isActive(key)) continue;
      if (!this.#covered.has(scene)) {
        this.#covered.set(scene, { pointer: scene.input.enabled, keyboard: scene.input.keyboard?.enabled ?? true });
      }
      scene.input.enabled = false;
      if (scene.input.keyboard) scene.input.keyboard.enabled = false;
    }
  }

  override update(): void {
    if (this.#playing !== null) this.#cover();
  }

  #next(): void {
    const spot = this.#queue.shift();
    if (!spot) {
      this.#playing = null;
      this.scene.stop();
      return;
    }
    const settings = appSession().settings;
    const timing: SpotlightTiming = {
      holdMs:
        settings.boostSpotlight === "auto"
          ? autoSpotlightHoldMs(boostSpotlightSeconds(settings.boostSpotlightTime))
          : null,
      releaseMs: null,
    };
    this.#playing = { spot, startedAt: this.time.now, timing };
    this.#cover();
    this.#arm();
    this.#draw();
  }

  /** Ends the card when its timing says it is over, if that is known yet ("Click to continue" waits). */
  #arm(): void {
    this.#timer?.remove();
    this.#timer = null;
    const playing = this.#playing;
    if (playing === null) return;
    const end = spotlightEndAt(playing.timing);
    if (!Number.isFinite(end)) return;
    this.#timer = this.time.delayedCall(Math.max(0, end - (this.time.now - playing.startedAt)), () => this.#next());
  }

  /** A press: the first sends the card on (its number flies), one while it is going ends it at once. */
  #continue(): void {
    const playing = this.#playing;
    if (playing === null) return;
    const elapsed = this.time.now - playing.startedAt;
    const leaving = playing.timing.releaseMs !== null || elapsed >= spotlightEndAt(playing.timing) - SPOTLIGHT_OUTRO_MS;
    if (leaving) {
      this.#next();
      return;
    }
    this.#playing = { ...playing, timing: { ...playing.timing, releaseMs: elapsed } };
    this.#arm();
    this.#draw();
  }

  #draw(): void {
    destroyChildren(this);
    resetHoverCards(this);
    const playing = this.#playing;
    const game = appSession().store.state.game;
    if (playing === null || !game) return;
    const { spot, startedAt, timing } = playing;
    const { width, height } = this.scale.gameSize;
    const board = this.#board();
    const target =
      spot.target.kind === "unknown"
        ? null
        : (board?.tableCardRect(spot.target.instanceId, spot.target.kind === "attack" ? "ATK" : undefined) ?? null);
    // The whole card the number goes to stays readable through the scrim; everything else on the table is covered.
    const open =
      spot.target.kind === "unknown" ? null : (board?.tableCardRect(spot.target.instanceId) ?? target ?? null);
    this.#scrim(width, height, open);
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcBoostSpotlightDebug?: unknown }).__mcBoostSpotlightDebug = {
        ...spot,
        name: cardName(game, spot.card),
        targetRect: target,
        queued: this.#queue.length,
        // The card hover popover over the spotlit card, read when asked (it opens after its hover delay).
        hover: () => this.#hover?.shownKey ?? null,
      };
    }
    drawBoostSpotlight(this, {
      spotlight: spot,
      art: artFor(cardOf(game, spot.card), { kind: "front" }),
      name: cardName(game, spot.card),
      view: { x: 0, y: 0, width, height },
      target,
      elapsedMs: this.time.now - startedAt,
      timing,
      onContinue: () => this.#continue(),
    });
    this.#hover?.onDraw();
  }

  /** The table's scrim, in four bands around `open` (the target card) when there is one. */
  #scrim(width: number, height: number, open: Rect | null): void {
    const g = this.add.graphics().fillStyle(surface.void.hex, TABLE_SCRIM_ALPHA);
    if (open === null) {
      g.fillRect(0, 0, width, height);
      return;
    }
    const top = Math.max(0, open.y);
    const bottom = Math.min(height, open.y + open.height);
    g.fillRect(0, 0, width, top);
    g.fillRect(0, bottom, width, height - bottom);
    g.fillRect(0, top, Math.max(0, open.x), bottom - top);
    g.fillRect(open.x + open.width, top, Math.max(0, width - open.x - open.width), bottom - top);
  }
}
