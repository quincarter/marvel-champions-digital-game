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
 * An encounter card revealed on a player's turn (a card effect that reveals one) plays here too, in order with the flips,
 * under its own setting (`encounterSpotlight`, #1531): it comes facedown out of the encounter deck (from the bottom of
 * the screen on a phone), turns over at a press and goes at the next (`ui/encounter-spotlight.ts`).
 *
 * Once a card's face is up, its Inspect button (or Y, or the Inspect key) opens the card's Inspect sheet over this, and
 * Auto stops so the card is still there when the sheet closes.
 *
 * Rock, Paper, Scissors' versus scene (`view/rps-versus.ts`, #1655) and Tic-Tac-Toe's three in a line
 * (`view/tic-tac-toe-placed.ts`) play here too: each goes on its own after a few seconds whatever those settings say,
 * and any press sends it on sooner.
 *
 * The table under it already shows what the command did (the damage, the boost card in the encounter discard pile), so
 * a near-opaque scrim covers it from the first frame, with a window left over the card the number flies to.
 */
import Phaser from "phaser";
import { artFor } from "../art/art-source.js";
import { cardArt } from "../art/card-art.js";
import { cardOf, type InstanceId } from "@mc/engine";
import { appSession } from "../session.js";
import { surface } from "../tokens.js";
import { drawBoostSpotlight } from "../ui/boost-spotlight.js";
import {
  HoverPreview,
  hoverCardHitsOf,
  hoverCardIdsOf,
  resetHoverCards,
  screenHoverArea,
} from "../ui/card-hover-preview.js";
import { destroyChildren } from "../ui/destroy-children.js";
import { syncSceneClock } from "../ui/scene-clock.js";
import type { McButton } from "../ui/widgets.js";
import { drawEncounterSpotlight, encounterSpotlightCardRect } from "../ui/encounter-spotlight.js";
import { spotlightSounds } from "../audio/spotlight-sounds.js";
import type { AnimationSound } from "../view/animation-sounds.js";
import { drawRpsVersus } from "../ui/rps-versus.js";
import { drawTicTacToePlaced } from "../ui/tic-tac-toe-placed.js";
import type { SpotlightTiming } from "../view/boost-spotlight.js";
import {
  cardSpotlightEndAt,
  cardSpotlightInspect,
  cardSpotlightPress,
  cardSpotlightTimingOf,
  encounterFrameAt,
  type CardSpotlight,
  type CardSpotlightTiming,
  type EncounterTiming,
} from "../view/encounter-spotlight.js";
import { formFactorFor } from "../view/layout.js";
import type { Rect } from "../view/layout.js";
import { cardName } from "../view/names.js";
import { seatContext } from "../view/seat-context.js";
import { narrationViewer } from "../view/seat-gate.js";
import type { VersusSpotlight } from "../view/rps-versus.js";
import { looseVersusAt, looseVersusCues } from "../view/rps-versus-motion.js";
import type { MotionCue } from "../view/motion-sounds.js";
import { linePopCues } from "../view/tic-tac-toe-placed.js";
import { TABLE_SCENE_TIMING, tableSceneEndAt, type TableSceneTiming } from "../view/table-scene.js";
import type { GridSpotlight } from "../view/tic-tac-toe-placed.js";
import { bindExtraInput } from "./extra-input.js";
import { lockInput, releaseInput, type SilencedInput } from "./overlay/silenced-input.js";
import { SCENES } from "./keys.js";

/** Anything this overlay plays. */
export type TurnSpotlight = CardSpotlight | TableScene;
/** A scene of a card's own (#1655): it goes on its own after a few seconds, or at any press. */
export type TableScene = VersusSpotlight | GridSpotlight;

export interface TurnBoostSpotlightData {
  readonly spots: readonly TurnSpotlight[];
}

type Playing =
  | {
      readonly timed: false;
      readonly spot: CardSpotlight;
      readonly startedAt: number;
      readonly timing: CardSpotlightTiming;
      /** The sounds it has made, on a table of loose cards (`view/spotlight-motion.ts`). */
      readonly sounded: Set<AnimationSound>;
    }
  | {
      readonly timed: true;
      readonly spot: TableScene;
      readonly startedAt: number;
      readonly timing: TableSceneTiming;
    };

/** What the overlay needs of the Board under it. */
interface TableUnder {
  readonly looseCards: boolean;
  tableCardRect(id: string, stat?: "ATK" | "SCH"): Rect | null;
  tablePileRect(pile: "encounterDeck"): Rect | null;
  releaseOutcome(from: "turnBoostSpotlight"): void;
  looseCardsShown?(): boolean;
}

/**
 * The table's input, off while this is up, through the shared leases (`overlay/silenced-input.ts`): it comes back only
 * once every overlay holding it has let go, whatever order they close in. The decision sheet covers itself while this is
 * up (`ChoiceOverlay.update`), so a sheet that opens or comes back under it is held too.
 */
const COVERED = [SCENES.board] as const;

/** How dark the table is under the spotlight: enough that what the command already did on it cannot be read. */
const TABLE_SCRIM_ALPHA = 0.9;

export class TurnBoostSpotlightOverlay extends Phaser.Scene {
  #queue: TurnSpotlight[] = [];
  #cued: Phaser.Time.TimerEvent[] = [];
  #playing: Playing | null = null;
  #timer: Phaser.Time.TimerEvent | null = null;
  /** Keys already played or queued, so a redraw of the same command never plays a flip twice. */
  #seen = new Set<string>();
  /** Its leases on the input of the scenes under it, given back when it goes. */
  #leases: SilencedInput[] = [];
  #hover: HoverPreview | null = null;
  /** The card of the scene now up that Inspect opened last. */
  #read: InstanceId | null = null;

  constructor() {
    super(SCENES.turnBoostSpotlight);
  }

  create(data: TurnBoostSpotlightData): void {
    this.#queue = [];
    this.#playing = null;
    this.#timer = null;
    this.#seen = new Set();
    this.#leases = [];
    this.enqueue(data.spots);
    // The first card is timed from here, and a scene's clock still reads its last run inside `create`: a redraw (the
    // card's picture arriving) would find the card long over.
    syncSceneClock(this);
    const press = (): void => this.#continue();
    // The shared guarded bindings: a held key's repeat, a chord, a key typed in a field or one meant for a screen above
    // this one sends nothing on, and a pad press is one press.
    bindExtraInput(this, {
      keys: { enter: press, escape: press, " ": press },
      keysOncePerPress: true,
      shortcuts: { inspect: () => this.#inspect() },
      intents: { activate: press, cancel: press, inspect: () => this.#inspect() },
    });
    this.scale.on("resize", this.#draw, this);
    // The card's picture can arrive after its first frame: redraw with it, as the villain phase does.
    const artOff = cardArt(this).onArrived(() => this.#draw());
    // The card hover popover over the spotlit card, as everywhere a card is shown (the card notes itself as it is drawn).
    this.#hover = new HoverPreview(this, {
      hits: () => hoverCardHitsOf(this),
      // An encounter card notes itself by its card id (`drawEncounterSpotlight`).
      cardIds: () => hoverCardIdsOf(this),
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
      // A pad button still down from the last press is this overlay's, not the table's (`holdForPad`).
      releaseInput(this.#leases, true);
      this.#leases = [];
      if (__MC_TEST_HOOKS__) {
        const hooks = window as unknown as Record<string, unknown>;
        delete hooks.__mcRpsVersusDebug;
        delete hooks.__mcGridPlacedDebug;
        delete hooks.__mcBoostSpotlightDebug;
        delete hooks.__mcEncounterSpotlightDebug;
      }
      this.#board()?.releaseOutcome("turnBoostSpotlight");
    });
    this.#next();
  }

  /** More flips, from a command that came in while this plays: they play after the ones already queued. */
  enqueue(spots: readonly TurnSpotlight[]): void {
    for (const spot of spots) {
      if (this.#seen.has(spot.key)) continue;
      this.#seen.add(spot.key);
      this.#queue.push(spot);
    }
  }

  #board(): TableUnder | null {
    return this.scene.isActive(SCENES.board) ? (this.scene.get(SCENES.board) as unknown as TableUnder) : null;
  }

  /** Takes one lease on each covered scene that is up and not leased by this yet. */
  #cover(): void {
    for (const key of COVERED) {
      const scene = this.scene.get(key);
      if (!scene || !this.scene.isActive(key) || this.#leases.some((lease) => lease.scene === scene)) continue;
      this.#leases.push(lockInput(scene));
    }
  }

  /** A table paused or asleep when a card started is locked the moment it is back, not at the next card. */
  override update(): void {
    if (this.#playing !== null) this.#cover();
  }

  /** A loose table's versus has sounds of its own, each in its time. */
  #cueVersus(result: VersusSpotlight["result"]): void {
    if (!this.#loose() || appSession().settings.reducedMotion) return;
    this.#cue(looseVersusCues(result));
  }

  /** A pop for each mark of Tic-Tac-Toe's line, as it is struck through. */
  #cueLine(): void {
    if (this.#loose() && !appSession().settings.reducedMotion) this.#cue(linePopCues());
  }

  #cue(cues: readonly MotionCue[]): void {
    this.#cued = cues.map(({ name, at }) =>
      this.time.delayedCall(at, () => void appSession().music?.playAnimationSound(name as AnimationSound)),
    );
  }

  #loose(): boolean {
    return this.#board()?.looseCardsShown?.() === true;
  }

  #next(): void {
    for (const timer of this.#cued.splice(0)) timer.remove();
    this.#read = null;
    const spot = this.#queue.shift();
    if (!spot) {
      this.#playing = null;
      this.scene.stop();
      return;
    }
    const startedAt = this.time.now;
    if (spot.kind === "versus" || spot.kind === "grid") {
      this.#playing = { timed: true, spot, startedAt, timing: TABLE_SCENE_TIMING };
      if (spot.kind === "versus") {
        appSession().music?.playEffect("versus-whoosh");
        this.#cueVersus(spot.result);
      } else this.#cueLine();
    } else {
      const timing = cardSpotlightTimingOf(spot, appSession().settings);
      this.#playing = { timed: false, spot, startedAt, timing, sounded: new Set() };
    }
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
    const end = playing.timed ? tableSceneEndAt(playing.timing) : cardSpotlightEndAt(playing.spot, playing.timing);
    if (!Number.isFinite(end)) return;
    this.#timer = this.time.delayedCall(Math.max(0, end - (this.time.now - playing.startedAt)), () => this.#next());
  }

  /**
   * A press: a boost card's first sends it on (its number flies), an encounter card's turns it over and its next sends
   * it on; one while it is going ends it at once (`cardSpotlightPress`).
   */
  #continue(): void {
    const playing = this.#playing;
    if (playing === null) return;
    if (playing.timed) {
      this.#next();
      return;
    }
    const timing = cardSpotlightPress(playing.spot, playing.timing, this.time.now - playing.startedAt);
    if (timing === "end") {
      this.#next();
      return;
    }
    this.#playing = { ...playing, timing };
    this.#arm();
    this.#draw();
  }

  /**
   * The Inspect button, Y or the Inspect key: opens the spotlit card's Inspect sheet once its face is up, by its printed
   * card (an encounter card can still be facedown in the game the table draws), and stops Auto (`cardSpotlightHeld`).
   */
  #inspect(): void {
    const playing = this.#playing;
    const game = appSession().store.state.game;
    if (playing === null || !game) return;
    if (playing.timed) {
      // The key reads the scene's cards in turn, the discarded one first: the other the player has often just picked.
      const { spot } = playing;
      // Not the discarded card while it still lies facedown.
      const down =
        this.#loose() &&
        !appSession().settings.reducedMotion &&
        !looseVersusAt(this.time.now - playing.startedAt).faceUp;
      const cards =
        spot.kind === "versus"
          ? [down ? null : spot.discarded, spot.chosen].filter((id) => id !== null)
          : spot.paidWith;
      const read = this.#read === null ? -1 : cards.indexOf(this.#read);
      return this.#inspectScene(cards[(read + 1) % Math.max(1, cards.length)] ?? spot.source);
    }
    const elapsed = this.time.now - playing.startedAt;
    const press = cardSpotlightInspect(playing.spot, playing.timing, elapsed, cardOf(game, playing.spot.card)?.id);
    if (press === null) return;
    const { cardId, timing } = press;
    if (timing !== playing.timing) {
      this.#playing = { ...playing, timing };
      this.#arm();
      this.#draw();
    }
    this.scene.launch(SCENES.inspect, { card: { cardId, face: { kind: "front" } } });
  }

  /** Inspect on one of a table scene's cards, which then stays until a press, as a spotlit card does. */
  #inspectScene(id: InstanceId): void {
    const playing = this.#playing;
    const game = appSession().store.state.game;
    const cardId = game && cardOf(game, id)?.id;
    if (!playing?.timed || !cardId) return;
    this.#read = id;
    if (playing.timing.endMs !== null) {
      this.#playing = { ...playing, timing: { endMs: null } };
      this.#arm();
      this.#draw();
    }
    this.scene.launch(SCENES.inspect, { card: { cardId, face: { kind: "front" } } });
  }

  #drawScene(playing: Extract<Playing, { timed: true }>, width: number, height: number): void {
    const { store, settings } = appSession();
    const game = store.state.game;
    if (!game) return;
    this.#scrim(width, height, null);
    const { spot, timing } = playing;
    const shared = {
      game,
      view: { x: 0, y: 0, width, height },
      elapsedMs: this.time.now - playing.startedAt,
      timing,
      still: settings.reducedMotion,
      onPress: () => this.#continue(),
      onInspect: (id: InstanceId) => this.#inspectScene(id),
    };
    const hooks = window as unknown as { __mcRpsVersusDebug?: unknown; __mcGridPlacedDebug?: unknown };
    const hover = (): string | null => this.#hover?.shownKey ?? null;
    if (spot.kind === "grid") {
      const layout = drawTicTacToePlaced(this, { ...shared, spot });
      if (__MC_TEST_HOOKS__) hooks.__mcGridPlacedDebug = { ...spot, layout, hover };
    } else {
      // This device's own hero, not whoever must act: another seat's win goes to their hand, not "your hand" (#1017).
      const room = seatContext();
      const viewer = narrationViewer(room?.room ?? null, store.state.perspectiveId, room?.seatGame ?? false);
      const layout = drawRpsVersus(this, { ...shared, spot, viewer, loose: this.#loose() });
      if (__MC_TEST_HOOKS__)
        hooks.__mcRpsVersusDebug = { ...spot, chosenRect: layout.chosen, discardedRect: layout.discarded, hover };
    }
    this.#hover?.onDraw();
  }

  #draw(): void {
    destroyChildren(this);
    resetHoverCards(this);
    const playing = this.#playing;
    const game = appSession().store.state.game;
    if (playing === null || !game) return;
    const { width, height } = this.scale.gameSize;
    if (__MC_TEST_HOOKS__) {
      const hooks = window as unknown as Record<string, unknown>;
      hooks.__mcRpsVersusDebug = null;
      hooks.__mcGridPlacedDebug = null;
      hooks.__mcBoostSpotlightDebug = null;
      hooks.__mcEncounterSpotlightDebug = null;
    }
    if (playing.timed) return this.#drawScene(playing, width, height);
    const { spot, startedAt, timing } = playing;
    const board = this.#board();
    // The Inspect button, for the debug hooks: its rect while it shows.
    let inspect: McButton | null = null;
    // A boost card's number goes to its enemy's ATK or its scheme; an encounter card has no number and points nowhere.
    const aim = spot.kind === "boost" && spot.target.kind !== "unknown" ? spot.target : null;
    const target = aim
      ? (board?.tableCardRect(aim.instanceId, aim.kind === "attack" ? "ATK" : undefined) ?? null)
      : null;
    // An encounter card comes off the encounter deck on the table; from the bottom of the screen on a phone.
    const pile =
      spot.kind === "encounter" && formFactorFor(width, height) !== "phone"
        ? (board?.tablePileRect("encounterDeck") ?? null)
        : null;
    // The whole card the number goes to stays readable through the scrim, as does the deck an encounter card comes out
    // of; everything else on the table is covered.
    const open = aim ? (board?.tableCardRect(aim.instanceId) ?? target ?? null) : pile;
    this.#scrim(width, height, open);
    if (__MC_TEST_HOOKS__) {
      const hooks = window as unknown as { __mcBoostSpotlightDebug?: unknown; __mcEncounterSpotlightDebug?: unknown };
      const shown = {
        ...spot,
        name: cardName(game, spot.card),
        targetRect: target,
        pileRect: pile,
        cardRect: encounterSpotlightCardRect({ x: 0, y: 0, width, height }),
        queued: this.#queue.length,
        // The card hover popover over the spotlit card, read when asked (it opens after its hover delay).
        hover: () => this.#hover?.shownKey ?? null,
        // An encounter card turned over yet (Auto turns it without a redraw), read when asked.
        turned: () => {
          const now = this.#playing;
          if (now?.spot.key !== spot.key || now.spot.kind !== "encounter") return null;
          return encounterFrameAt(this.time.now - now.startedAt, now.timing as EncounterTiming, now.spot.faceUp).turned;
        },
        inspectRect: () => (inspect?.container.visible ? inspect.rect : null),
      };
      hooks.__mcBoostSpotlightDebug = spot.kind === "boost" ? shown : null;
      hooks.__mcEncounterSpotlightDebug = spot.kind === "encounter" ? shown : null;
    }
    const art = artFor(cardOf(game, spot.card), { kind: "front" });
    const name = cardName(game, spot.card);
    const elapsedMs = this.time.now - startedAt;
    const motion = spotlightSounds(board?.looseCards, playing.sounded);
    if (spot.kind === "boost")
      inspect = drawBoostSpotlight(this, {
        spotlight: spot,
        art,
        name,
        view: { x: 0, y: 0, width, height },
        target,
        elapsedMs,
        timing: timing as SpotlightTiming,
        onContinue: () => this.#continue(),
        onInspect: () => this.#inspect(),
        ...motion,
      }).inspect;
    else
      inspect = drawEncounterSpotlight(this, {
        spotlight: spot,
        art,
        name,
        cardId: cardOf(game, spot.card)?.id ?? null,
        view: { x: 0, y: 0, width, height },
        // Off the encounter deck on the table; from the bottom of the screen on a phone.
        pile,
        elapsedMs,
        timing: timing as EncounterTiming,
        onPress: () => this.#continue(),
        onInspect: () => this.#inspect(),
        ...motion,
      }).inspect;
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
