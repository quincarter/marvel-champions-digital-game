/**
 * Setup played on the table of loose cards (#659), for a layout that sets its table (`TableLayout.setTable`): the same
 * steps and the same mulligan as the setup screen, which still owns every decision (`setup-deal.ts`). This draws the
 * table under them, brings the cards in, and hands over to the Board with every card where the Board draws it. It reads
 * what the engine says is there and decides nothing.
 */

import type Phaser from "phaser";
import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import { CARD_BACKS } from "../../art/art-source.js";
import type { CardArt } from "../../art/card-art.js";
import { t } from "../../i18n/translate.js";
import { seatContext } from "../../view/seat-context.js";
import { roomState } from "../../platform/room.js";
import { appSession } from "../../session.js";
import { cardSizeFactor } from "../../settings.js";
import { boardLayout } from "../../table-layouts/board-layout.js";
import { cardGroups, drawnOf } from "../../table-layouts/card-groups.js";
import { chooseTableLayout, currentTableLayout, tableLayoutEntry } from "../../table-layouts/index.js";
import type { TableSetting } from "../../table-layouts/table-layout.js";
import { signal, surface, typeRole } from "../../tokens.js";
import { noteHoverCard, resetHoverCards } from "../../ui/card-hover-preview.js";
import { ensureFirstPlayerTokenTexture, FirstPlayerTokenView } from "../../ui/first-player-token.js";
import { addPressShield } from "../../ui/press-shield.js";
import { onTap } from "../../ui/tap.js";
import { textStyle } from "../../ui/theme.js";
import { fitText, fitWrapped, McButton } from "../../ui/widgets.js";
import type { BoardModel } from "../../view/board-model.js";
import { wrapChipsToRows } from "../../view/chip-layout.js";
import { CARD_ASPECT, type Rect } from "../../view/layout.js";
import type { LogLine, LogState } from "../../view/log-lines.js";
import {
  centreOf,
  closingPlan,
  cuesBetween,
  dealPose,
  endOf,
  flightPose,
  heldPose,
  heldSize,
  heroSlamPose,
  landAt,
  openingPlan,
  outPose,
  progress,
  SETUP_TIMING,
  shakeAt,
  shownPose,
  shownRects,
  sideLeft,
  writingShown,
  barPose,
  swapInPose,
  swapPlan,
  tokenPose,
  type ClosingPlan,
  type OpeningPlan,
  type SetupCue,
  type SetupCueName,
  type SwapPlan,
} from "../../view/setup-timeline.js";
import {
  captionAt,
  captionedVillain,
  openingCaptions,
  SETUP_STEPS,
  swapCaption,
  villainsAsTold,
  type SetupCaption,
} from "../../view/setup-captions.js";
import { isPhoneSetup, setupStepPanelParts } from "../../view/setup-table-places.js";
import { openingHandPlaces, type OpeningHandPlaces } from "../../view/opening-hand-places.js";
import { CHECKLIST_HEIGHT } from "../../view/setup-walkthrough-layout.js";
import type { SetupSeatStatus, SetupWalkthroughView } from "../../view/setup-walkthrough.js";
import { tableLayoutFor } from "../../view/table-view-model.js";
import type { HandCardView } from "../../view/board-model.js";
import { pileKey } from "../board/context.js";
import { boardTokenSize, boardTokenSpot } from "../board/first-player-token.js";
import { SIDE_ART, SIDE_HEALTH, SIDE_STATS, slideKeyOf } from "../board/slide-tag.js";
import { drawBacks, drawChecklist, drawRevealedCard, drawSetupLog } from "../setup-panels.js";
import { drawTable, tableModel, tableTools, type DrawnTable, type SetupPart, type TableTools } from "./draw-table.js";
import { makeGhost } from "./ghosts.js";
import { drawHeldPanel } from "./held-card.js";
import {
  mulliganWords,
  reviewWords,
  drawHandHeading,
  drawMulliganBox,
  measureBoxText,
  type BoxLink,
} from "./mulligan-box.js";

/** What the setup screen keeps to itself and lends the table: its decisions, its buttons and its focus. */
export interface SetupTableHost {
  readonly scene: Phaser.Scene;
  readonly art: CardArt;
  readonly focusRects: Map<string, Rect>;
  readonly buttons: McButton[];
  view(): SetupWalkthroughView | null;
  log(): LogState;
  /** Another seat's decision: the line saying who is waited for. */
  waitingLine(): string | null;
  /** Why the last answer was turned down, said where the box asks; null when none was. */
  refusal(): string | null;
  /** The seat whose new hand waits to be read (`view/mulligan-review.ts`); null otherwise. */
  reviewing(): PlayerId | null;
  /** The one button that ends the wait, over both answers' places. */
  drawContinue(rect: Rect): void;
  /** The mulligan this device may answer, if one is open. */
  mulligan(): { readonly choiceId: string; readonly playerId: PlayerId } | null;
  drawMulliganCard(slot: Rect, card: HandCardView): void;
  /** The mulligan's two answers, in their places. */
  drawCommit(keep: Rect, swap: Rect, decider: SetupSeatStatus): void;
  drawSeatColumn(rect: Rect, seat: SetupSeatStatus): void;
  inspect(id: InstanceId): void;
  openPause(): void;
  /** Null where the scenario has no Mission guide. */
  guide(): (() => void) | null;
  keepClear(menu: Rect): void;
  redraw(): void;
  /** An animation ended: what waited for it (a setup decision's sheet) may open. */
  settled(): void;
  leaveForBoard(): void;
}

/** Above the table: cards on the move, then what setup says and asks, then the press that finishes a motion. */
const DEPTH = { ghost: 1500, shield: 3000 } as const;
const TOKEN_DEPTH = 900;
/** The panel's title on a phone: up to two lines beside the buttons. */
const PHONE_TITLE = 16;
/** The step being done, or who is waited for, in up to two lines under it. */
const PHONE_WORDS = 12;
/** When both of a table's sides are in. */
const SIDES_IN_MS = SETUP_TIMING.sideAfter + SETUP_TIMING.sideGap + SETUP_TIMING.side;
/** How long setup waits for a layout's code and ground before going on without. */
export const SETUP_WAIT_MS = 2500;

interface Based {
  readonly object: Phaser.GameObjects.Components.Alpha & { x: number; y: number; active: boolean; type: string };
  readonly alpha: number;
  readonly x: number;
  readonly y: number;
}

/** A piece's objects with where they were drawn, so a pose can be applied over and over. A tap zone never moves. */
function basedOn(objects: readonly Phaser.GameObjects.GameObject[]): Based[] {
  return (objects as unknown as Based["object"][])
    .filter((object) => object.type !== "Zone" && typeof object.alpha === "number")
    .map((object) => ({ object, alpha: object.alpha, x: object.x, y: object.y }));
}

function show(based: readonly Based[], alpha: number, dy = 0, dx = 0): void {
  for (const { object, alpha: full, x, y } of based) {
    if (!object.active) continue;
    object.alpha = full * alpha;
    object.y = y + dy;
    if (dx !== 0 || object.x !== x) object.x = x + dx;
  }
}

/** One card of a part, with how it was drawn, to be moved, turned and sized about its own middle. */
interface Piece {
  readonly centre: { readonly x: number; readonly y: number } | null;
  readonly objects: readonly {
    readonly object: ReturnType<typeof drawnOf> & { active: boolean; angle?: number; depth?: number };
    readonly x: number;
    readonly y: number;
    readonly alpha: number;
    readonly scaleX: number;
    readonly scaleY: number;
    readonly angle: number;
    readonly depth: number;
  }[];
}

/** The box round all of `rects`. */
function boundsOf(rects: readonly Rect[]): Rect {
  const x = Math.min(...rects.map((rect) => rect.x));
  const y = Math.min(...rects.map((rect) => rect.y));
  return {
    x,
    y,
    width: Math.max(...rects.map((rect) => rect.x + rect.width)) - x,
    height: Math.max(...rects.map((rect) => rect.y + rect.height)) - y,
  };
}

export function piecesOf(objects: readonly Phaser.GameObjects.GameObject[], whole?: Piece["centre"]): Piece[] {
  const groups = whole ? [{ objects, centre: whole }] : cardGroups(objects);
  return groups.map(({ objects: drawn, centre }) => ({
    centre,
    objects: (drawn.map(drawnOf) as Piece["objects"][number]["object"][])
      .filter((object) => object.type !== "Zone" && typeof object.alpha === "number")
      .map((object) => ({
        object,
        x: object.x,
        y: object.y,
        alpha: object.alpha!,
        scaleX: object.scaleX ?? 1,
        scaleY: object.scaleY ?? 1,
        angle: object.angle ?? 0,
        depth: object.depth ?? 0,
      })),
  }));
}

/** Shows a card `scale` times its size about its middle, turned, and `dx`, `dy` off its place; `above` lifts it. */
export function placePiece(
  { centre, objects }: Piece,
  pose: { alpha: number; dx?: number; dy?: number; scale?: number; angle?: number; above?: number },
): void {
  const { alpha, dx = 0, dy = 0, scale = 1, angle = 0, above } = pose;
  const turn = (angle * Math.PI) / 180;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (const each of objects) {
    const { object } = each;
    if (!object.active) continue;
    object.alpha = each.alpha * alpha;
    if (!centre) {
      object.x = each.x + dx;
      object.y = each.y + dy;
      continue;
    }
    const [ox, oy] = [(each.x - centre.x) * scale, (each.y - centre.y) * scale];
    object.x = centre.x + ox * cos - oy * sin + dx;
    object.y = centre.y + ox * sin + oy * cos + dy;
    object.scaleX = each.scaleX * scale;
    object.scaleY = each.scaleY * scale;
    object.angle = each.angle + angle;
    object.depth = above ?? each.depth;
  }
}

/** A card of the hand as it was last drawn, for the cards a mulligan sends away. */
interface LastHand {
  readonly choiceId: string;
  readonly playerId: PlayerId;
  readonly cards: readonly HandCardView[];
  readonly rects: ReadonlyMap<InstanceId, Rect>;
}

interface Swap {
  readonly playerId: PlayerId;
  readonly out: readonly { readonly card: HandCardView; readonly rect: Rect }[];
  readonly from: ReadonlyMap<InstanceId, Rect>;
}

/** A plan is made for the cards on the table; `shape` says which, so a change of them plans again. */
type Motion = { shape?: string } & (
  | { readonly kind: "opening"; plan: OpeningPlan | null; groundMs?: number }
  | { readonly kind: "swap"; readonly swap: Swap; plan: SwapPlan | null }
  | { readonly kind: "closing"; plan: ClosingPlan | null }
);

/** A place in the hand held large: a card, or the back of a hand this device may not see. */
interface Slot {
  readonly key: string;
  readonly rect: Rect;
  readonly face: { readonly art: HandCardView["art"]; readonly name: string };
  readonly down: boolean;
}

function planned<M extends Motion>(
  motion: M,
  shape: string,
  make: () => NonNullable<M["plan"]>,
): NonNullable<M["plan"]> {
  if (motion.shape !== shape) motion.plan = null;
  motion.shape = shape;
  return (motion.plan ??= make()) as NonNullable<M["plan"]>;
}

/** Every villain on the table, the active one alone where there is one. */
const villainsOf = (model: BoardModel) =>
  model.villains.length > 1 ? model.villains.map((v) => v.panel) : model.villain ? [model.villain] : [];

export class SetupTable {
  readonly #host: SetupTableHost;
  /** Built when the table is first drawn: the default screen lays nothing out and mounts no scenery. */
  #tools: TableTools | null = null;
  /** "screen": the setup screen draws itself. "pending": the chosen layout's code is on its way. */
  #mode: "screen" | "pending" | "ready" = "screen";
  #drawn: DrawnTable | null = null;
  #motion: Motion | null = null;
  /** Scene time the running motion began, once its first frame is in. */
  #startedAt: number | null = null;
  #passed = -1;
  #cues: readonly SetupCue[] = [];
  /** Poses the running motion at a time; rebuilt by each draw. */
  #pose: ((t: number) => void) | null = null;
  #total = 0;
  #closeNext = false;
  /** The hands arrived while the table was still coming in: whose to deal next. */
  #dealNext: PlayerId | null = null;
  /** A queued motion began and has had no frame: the press that finished the last one is not for it too. */
  #justQueued = false;
  /** The table was set with no hand yet to deal. */
  #handDue = false;
  #details = false;
  /** Puts a part of the opening on the panel drawn last: its words and how many steps are lit. */
  #say: ((caption: SetupCaption) => void) | null = null;
  #last: LastHand | null = null;
  /** The last hand drawn large, which the first turn's hand comes down from. */
  #held: LastHand | null = null;
  #gone = false;
  #cueLog: SetupCueName[] = [];
  /** Makes a cue's sound as it passes; what it returns cuts the sound short. A skipped motion makes none. */
  onCue: (cue: SetupCueName) => () => void = () => () => {};
  /** The running motion's sounds, to stop with it when it is skipped. */
  #hush: (() => void)[] = [];

  constructor(host: SetupTableHost) {
    this.#host = host;
    const saved = tableLayoutFor(appSession().settings, appSession().store.state.game, roomState());
    // What a player with no choice gets is in the bundle and sets up on this screen: nothing to wait for or change.
    if (tableLayoutEntry(saved) === tableLayoutEntry(null)) return;
    this.#mode = "pending";
    // A save resumed before its first command has its history; a room's guest catches up with one too, and is new.
    const { version, resumedHistory } = appSession().store.state;
    if (version === 0 && (resumedHistory.length === 0 || seatContext()?.room)) {
      this.#motion = { kind: "opening", plan: null };
    }
    let chosen = false;
    const go = (): void => {
      clearTimeout(cap);
      if (this.#gone || this.#mode !== "pending") return;
      // Without the layout's code there is no table to draw: the setup screen keeps this game.
      this.#mode = chosen ? "ready" : "screen";
      host.redraw();
    };
    const cap = setTimeout(go, SETUP_WAIT_MS);
    void chooseTableLayout(saved)
      .then(() => {
        chosen = true;
        const players = appSession().store.state.game?.players.length ?? 1;
        return this.#looseAt(players) ? currentTableLayout().prepare?.() : undefined;
      })
      .catch(() => {})
      .then(go);
  }

  #looseAt(playerCount: number): boolean {
    const { width, height } = this.#host.scene.scale.gameSize;
    return boardLayout({ x: 0, y: 0, width, height }, { playerCount }).looseCards === true;
  }

  /** Whether this draw is the table's, the setup screen's, or neither yet. */
  mode(): "screen" | "pending" | "table" {
    if (this.#mode === "pending") return "pending";
    const view = this.#host.view();
    if (!appSession().store.state.game || !view) return "screen";
    if (this.#mode === "ready" && currentTableLayout().setTable && this.#looseAt(view.seats.length)) return "table";
    this.#stepAside();
    return "screen";
  }

  /** The setup screen draws this size: a motion the table was playing is dropped, and what waited for it goes on. */
  #stepAside(): void {
    const dropped = this.#motion;
    this.#handDue = false;
    this.#dealNext = null;
    if (!dropped) return;
    this.#silence();
    const over = dropped.kind === "closing" || this.#closeNext;
    this.#motion = null;
    this.#pose = null;
    this.#closeNext = false;
    // After the draw that asked.
    queueMicrotask(() => {
      if (this.#gone) return;
      if (over) this.#host.leaveForBoard();
      else this.#host.settled();
    });
  }

  /** A motion is running: no decision is offered over it. */
  get busy(): boolean {
    return this.#motion !== null && this.mode() !== "screen";
  }

  get detailsOpen(): boolean {
    return this.#details;
  }

  /**
   * Before the screen reads a new state: was the mulligan on the table just answered? And a team row's View, which
   * here opens the list of every seat's hand: the table itself stays with whoever is deciding.
   */
  observe(game: GameState): void {
    if (appSession().store.state.peekSeat !== null && this.mode() === "table") {
      this.#details = true;
      // After this state is read: ending the look is a new one.
      queueMicrotask(() => appSession().store.endSeatPeek());
    }
    const asked = game.pendingChoice;
    if (this.#handDue && asked?.prompt.kind === "mulligan" && this.mode() === "table") {
      // A setup choice came before the hands: this one is dealt as it arrives.
      this.#handDue = false;
      if (this.#motion?.kind === "opening") this.#dealNext = asked.playerId;
      else this.#deal(asked.playerId);
      return;
    }
    const last = this.#last;
    if (!last || game.pendingChoice?.choiceId === last.choiceId || this.mode() !== "table") return;
    this.#last = null;
    this.finish();
    const after = new Set<InstanceId>(game.players.find((p) => p.playerId === last.playerId)?.hand ?? []);
    const before = new Set(last.cards.map((card) => card.instanceId));
    const out = last.cards
      .filter((card) => !after.has(card.instanceId))
      .flatMap((card) => {
        const rect = last.rects.get(card.instanceId);
        return rect ? [{ card, rect }] : [];
      });
    if (out.length === 0 && [...after].every((id) => before.has(id))) return;
    this.#begin({ kind: "swap", swap: { playerId: last.playerId, out, from: last.rects }, plan: null });
  }

  /** Setup is over. True: the table finishes first and then hands over to the Board itself. */
  close(): boolean {
    if (this.mode() !== "table" || !this.#drawn) return false;
    this.#details = false;
    if (this.#motion?.kind === "closing" || this.#closeNext) return true;
    if (this.#motion) this.#closeNext = true;
    else this.#begin({ kind: "closing", plan: null });
    this.#host.redraw();
    return true;
  }

  #deal(playerId: PlayerId): void {
    this.#begin({ kind: "swap", swap: { playerId, out: [], from: new Map() }, plan: null });
  }

  #begin(motion: Motion): void {
    this.#motion = motion;
    this.#startedAt = null;
    this.#passed = -1;
    this.#pose = null;
  }

  /** Jumps to the end of the running motion. */
  finish(): void {
    if (!this.#motion || !this.#pose || this.#justQueued) return;
    this.#silence();
    this.#complete();
  }

  #silence(): void {
    for (const stop of this.#hush.splice(0)) stop();
  }

  #complete(): void {
    const done = this.#motion;
    if (!done) return;
    this.#motion = null;
    this.#pose = null;
    this.#cues = [];
    // Shown to its end, its last sound rings out.
    this.#hush = [];
    if (done.kind === "closing") {
      this.#host.leaveForBoard();
      return;
    }
    const dealTo = this.#dealNext;
    if (dealTo || this.#closeNext) {
      this.#dealNext = null;
      if (dealTo) this.#deal(dealTo);
      else {
        this.#closeNext = false;
        this.#begin({ kind: "closing", plan: null });
      }
      this.#justQueued = true;
      this.#host.redraw();
      return;
    }
    this.#host.redraw();
    this.#host.settled();
  }

  update(now: number): void {
    this.#justQueued = false;
    if (!this.#motion || !this.#pose) return;
    this.#startedAt ??= now;
    const elapsed = now - this.#startedAt;
    for (const cue of cuesBetween(this.#cues, this.#passed, elapsed)) {
      this.#cueLog.push(cue);
      this.#hush.push(this.onCue(cue));
    }
    this.#passed = elapsed;
    if (elapsed >= this.#total) this.#complete();
    else this.#pose(elapsed);
  }

  /** Draws the table and everything setup lays over it, and returns the focus route. */
  draw(baseRoute: readonly string[]): readonly string[] {
    const { scene, art } = this.#host;
    const game = appSession().store.state.game;
    const view = this.#host.view();
    if (!game || !view) return [];
    this.release();
    const motion = this.#motion;
    const closing = motion?.kind === "closing";
    const review = this.#host.reviewing();
    const seat =
      motion?.kind === "swap"
        ? motion.swap.playerId
        : review !== null
          ? review
          : closing
            ? appSession().store.state.perspectiveId
            : (view.decidingPlayerId ?? appSession().store.state.perspectiveId);
    if (!seat) return [];
    const model = tableModel(game, seat);
    this.#tools ??= tableTools(
      scene,
      () => this.#host.redraw(),
      (id) => this.#host.inspect(id),
    );
    const drawn = drawTable({
      scene,
      art,
      tools: this.#tools,
      game,
      model,
      withHand: closing,
      log: this.#host.log(),
      buttons: this.#host.buttons,
      inspect: (id) => this.#host.inspect(id),
      onMenu: () => this.#host.openPause(),
      onLog: () => this.toggleDetails(),
      redraw: () => this.#host.redraw(),
    });
    this.#drawn = drawn;
    const menu = drawn.menu;
    if (menu) {
      this.#host.keepClear(menu);
      this.#host.focusRects.set("menu", menu);
    }
    for (const [id, rect] of drawn.frame.hitRects) {
      noteHoverCard(scene, id, drawn.frame.hoverSizeRects.get(id) ?? rect);
    }

    if (closing) {
      this.#drawClosing(model, drawn, motion);
      return this.#finishDraw([]);
    }

    const route: string[] = [];
    const decider = view.seats.find((s) => s.playerId === (review ?? view.decidingPlayerId)) ?? null;
    const others = view.seats.filter((s) => s.playerId !== seat);
    // Hands waiting for the table to be in are not on it yet.
    const later = motion?.kind === "opening" && this.#dealNext !== null;
    // (After a mulligan the engine has moved on: the hand to read is the one on the table now.)
    const dealing = motion?.kind === "swap" || review !== null;
    const row = dealing ? model.hand : later ? [] : (decider?.hand ?? []);
    const hidden = dealing ? model.handHidden : !later && (decider?.handHidden ?? false);
    const count = hidden ? (view.seats.find((s) => s.playerId === seat)?.handSize ?? 0) : row.length;
    const places = openingHandPlaces({
      viewport: { x: 0, y: 0, width: scene.scale.gameSize.width, height: scene.scale.gameSize.height },
      layout: drawn.layout,
      count,
      others: others.length,
      cardScale: cardSizeFactor(appSession().settings.cardSize),
      guide: this.#host.guide() !== null,
      text: measureBoxText(scene, this.#host.refusal(), review === null ? mulliganWords() : reviewWords()),
      refused: this.#host.refusal() !== null,
    });

    const cardObjects = new Map<string, Based[]>();
    const slots: Slot[] = [];
    const lay = (slot: Slot, draw: () => void): void => {
      const from = scene.children.list.length;
      draw();
      cardObjects.set(slot.key, basedOn(scene.children.list.slice(from)));
      slots.push(slot);
    };
    places.cards.forEach((rect, i) => {
      if (hidden) {
        const face = { art: CARD_BACKS.player, name: "" };
        lay({ key: `back:${i}`, rect, face, down: true }, () => drawBacks(scene, art, rect, 1));
        return;
      }
      const card = row[i];
      if (!card) return;
      lay({ key: card.instanceId, rect, face: card, down: false }, () => this.#host.drawMulliganCard(rect, card));
    });
    const rects = new Map(row.map((card, i) => [card.instanceId, places.cards[i]!] as const));

    const mine = this.#host.mulligan();
    const asking = motion === null && mine !== null && decider !== null && !hidden;
    this.#last = asking ? { choiceId: mine.choiceId, playerId: decider.playerId, cards: row, rects } : this.#last;
    if (!hidden && row.length > 0) {
      this.#held = { choiceId: "", playerId: seat, cards: row, rects };
    }
    const reading = motion === null && review !== null && decider !== null;
    const links =
      asking || reading
        ? this.#drawBox(view, decider!, others, places, reading)
        : this.#drawPanel(view, others, places.panel);
    if (asking || reading) route.push(...baseRoute.filter((key) => key !== "menu" && key !== "guide"));
    route.push(...links, "menu");

    if (motion?.kind === "opening") {
      const hand = { count, name: hidden ? null : (view.seats.find((s) => s.playerId === seat)?.name ?? "") };
      this.#drawOpening(game, view, model, drawn, motion, slots, cardObjects, count > 0 ? hand : null);
    } else if (motion?.kind === "swap") this.#drawSwap(drawn, motion, slots, cardObjects);

    if (this.#details && !motion) return this.#drawDetails(view, seat);
    for (const id of drawn.frame.hitRects.keys()) {
      const rect = drawn.frame.hitRects.get(id)!;
      this.#host.focusRects.set(`card:${id}`, rect);
      route.push(`card:${id}`);
    }
    return this.#finishDraw(route);
  }

  /** The press that finishes a running motion goes over everything, and the motion is posed where it had got to. */
  #finishDraw(route: readonly string[]): readonly string[] {
    if (!this.#motion) return route;
    const { scene } = this.#host;
    const { width, height } = scene.scale.gameSize;
    const shield = addPressShield(scene, { x: 0, y: 0, width, height }).setDepth(DEPTH.shield);
    onTap(shield, () => this.finish(), "setup-skip");
    this.#pose?.(Math.max(0, this.#passed));
    return [];
  }

  /** The mulligan's yellow box under the hand, and on a phone the heading over it. */
  #drawBox(
    view: SetupWalkthroughView,
    decider: SetupSeatStatus,
    others: readonly SetupSeatStatus[],
    places: OpeningHandPlaces,
    reading: boolean,
  ): string[] {
    const { scene } = this.#host;
    const { width, height } = scene.scale.gameSize;
    const viewport: Rect = { x: 0, y: 0, width, height };
    const guide = this.#host.guide();
    const { parts } = places;
    const name = view.seats.length > 1 ? decider.name : null;
    const narrow = isPhoneSetup(viewport) && width < height;
    const seats: BoxLink[] = others.map((seat) => ({
      key: `seat:${seat.playerId}`,
      // A phone held upright has no room for both on one line.
      label: narrow ? `${seat.name}\n${seat.statusLabel}` : `${seat.name} · ${seat.statusLabel}`,
      press: () => this.toggleDetails(),
    }));
    const links: string[] = [];
    const said = reading ? reviewWords() : mulliganWords();
    this.#say = null;
    drawMulliganBox({
      scene,
      said,
      box: places.box,
      parts,
      phone: isPhoneSetup(viewport),
      name,
      refused: this.#host.refusal(),
      seats,
      guide: guide ? { key: "guide", label: t("setupScreen.guide"), press: guide } : null,
      log: { key: "log", label: t("setupScreen.logButton"), press: () => this.toggleDetails() },
      button: (made) => this.#host.buttons.push(made),
      placed: (key, rect) => {
        this.#host.focusRects.set(key, rect);
        links.push(key);
      },
    });
    if (places.heading) drawHandHeading(scene, places.heading, name, this.#host.refusal(), parts.note === null, said);
    if (reading) this.#host.drawContinue(boundsOf([parts.keep, parts.swap]));
    else this.#host.drawCommit(parts.keep, parts.swap, decider);
    return links;
  }

  /** The panel along the foot while the table is on the move or waits for someone else: the step being done. */
  #drawPanel(view: SetupWalkthroughView, others: readonly SetupSeatStatus[], rect: Rect): string[] {
    const { scene } = this.#host;
    const { width, height } = scene.scale.gameSize;
    const viewport: Rect = { x: 0, y: 0, width, height };
    const phone = isPhoneSetup(viewport);
    const links: { key: string; label: string; press: () => void }[] = [];
    // On a phone's strip Skip stands alone while something moves: any press ends the motion then.
    if (!phone || !this.#motion) {
      const guide = this.#host.guide();
      if (guide) links.push({ key: "guide", label: t("setupScreen.guide"), press: guide });
      links.push({ key: "log", label: t("setupScreen.logButton"), press: () => this.toggleDetails() });
    }
    if (this.#motion) links.push({ key: "skip", label: t("setupScreen.skip"), press: () => this.finish() });
    // Under the panel's own buttons.
    drawHeldPanel(scene, rect);
    const parts = setupStepPanelParts(rect, viewport, others.length, links.length);

    // One pip a part of the opening, the mulligan the last; the engine's own checklist is in the setup log.
    const steps = view.checklist;
    const pips = scene.add.graphics();
    const pipWidth = (parts.pips.width - (SETUP_STEPS - 1) * 6) / SETUP_STEPS;
    const light = (upTo: number): void => {
      pips.clear();
      for (let i = 0; i < SETUP_STEPS; i++) {
        const x = parts.pips.x + i * (pipWidth + 6);
        const lit = i < upTo;
        pips
          .fillStyle(lit ? signal.caution.hex : surface.paper.hex, lit ? 1 : 0.2)
          .fillRect(x, parts.pips.y, pipWidth, parts.pips.height);
      }
    };
    // Before the hands are dealt the table is as far as its decks.
    light(view.handsDealt ? SETUP_STEPS : 3);

    // The other seats' line, over the title; their hands are in the team's own places and in the setup log.
    const line = parts.seats ?? rect;
    const seatWidth = (line.width - (others.length - 1) * 6) / Math.max(1, others.length);
    // Each also opens the list of every hand: the team's places on the table may lie under the hand held large.
    const seats = others.map((seat, i) => {
      const at: Rect = { ...line, x: line.x + i * (seatWidth + 6), width: seatWidth };
      const key = `seat:${seat.playerId}`;
      this.#host.buttons.push(
        new McButton(scene, {
          kind: "onInk",
          label: `${seat.name} · ${seat.statusLabel}`,
          type: typeRole.label,
          rect: at,
          hit: { ...at, y: at.y - 8, height: 40 },
          onClick: () => this.toggleDetails(),
        }),
      );
      this.#host.focusRects.set(key, at);
      return key;
    });
    links.forEach((link, i) => {
      const at = parts.links[i]!;
      this.#host.buttons.push(
        new McButton(scene, { kind: "onInk", label: link.label, type: typeRole.label, rect: at, onClick: link.press }),
      );
      this.#host.focusRects.set(link.key, at);
    });

    const current = steps.find((step) => step.state === "current") ?? steps.at(-1);
    const fitTitle = (text: Phaser.GameObjects.Text): void =>
      fitText(text, parts.title.width, phone ? PHONE_TITLE : typeRole.barTitle.size);
    const title = scene.add.text(
      parts.title.x,
      parts.title.y,
      t("setupScreen.title"),
      textStyle(typeRole.barTitle, surface.paper.hex),
    );
    fitTitle(title);
    const waiting = this.#host.waitingLine();
    const under = waiting ?? current?.label ?? view.stepLabel;
    const words = scene.add.text(parts.words.x, parts.words.y, under, textStyle(typeRole.body, surface.paper.hex));
    const fitWords = (): void => {
      if (phone) fitWrapped(words, parts.words.width, parts.wordLines, PHONE_WORDS);
      else words.setWordWrapWidth(parts.words.width).setMaxLines(parts.wordLines);
    };
    fitWords();
    this.#say = (caption) => {
      if (!words.active) return;
      light(caption.step);
      fitTitle(title.setText(caption.title));
      // Who the table waits for matters more than what is happening on it.
      if (waiting !== null) return;
      words.setText(caption.words);
      fitWords();
    };
    return [...seats, ...links.map((link) => link.key).filter((key) => key !== "skip")];
  }

  /** Opens or shuts the list of what setup did. */
  toggleDetails(): void {
    if (this.#motion) return;
    this.#details = !this.#details;
    this.#host.redraw();
  }

  /** Everything the setup screen lists beside the hand: the checklist, the revealed card, the log, the other hands. */
  #drawDetails(view: SetupWalkthroughView, seat: PlayerId): readonly string[] {
    const { scene, art } = this.#host;
    const { width, height } = scene.scale.gameSize;
    const full: Rect = { x: 0, y: 0, width, height };
    addPressShield(scene, full);
    // What lies under the list no longer answers the mouse.
    resetHoverCards(scene);
    scene.add.graphics().fillStyle(surface.void.hex, 0.94).fillRect(0, 0, width, height);
    const pad = 20;
    const inner = width - pad * 2;
    // Under the app's own corner buttons, which stay drawn over every screen.
    const close: Rect = { x: width - pad - 120, y: 52, width: 120, height: 44 };
    this.#host.buttons.push(
      new McButton(scene, {
        kind: "onInk",
        label: t("log.close"),
        type: typeRole.label,
        rect: close,
        onClick: () => this.toggleDetails(),
      }),
    );
    this.#host.focusRects.clear();
    this.#host.focusRects.set("log", close);
    scene.add.text(pad, 62, view.stepLabel, textStyle(typeRole.body, surface.paper.hex)).setWordWrapWidth(inner - 140);

    const rows = wrapChipsToRows(
      view.checklist.map((item) => ({ id: item.key, text: item.label, item })),
      inner,
    );
    const listHeight = rows.length * (CHECKLIST_HEIGHT + 6);
    drawChecklist(scene, { checklist: { x: pad, y: 108, width: inner, height: listHeight } }, rows);

    const top = 108 + listHeight + 10;
    const others = view.seats.filter((s) => s.playerId !== seat);
    const seatsHeight = others.length > 0 ? Math.round((height - top) * 0.45) : 0;
    const bodyHeight = height - top - seatsHeight - pad;
    const half = (inner - 12) / 2;
    const route = ["log"];
    const revealed: Rect = { x: pad, y: top, width: half, height: bodyHeight };
    drawRevealedCard(scene, art, revealed, view, { cardScale: 1, inspect: (id) => this.#host.inspect(id) });
    if (view.revealedCard) {
      this.#host.focusRects.set(`card:${view.revealedCard.instanceId}`, revealed);
      route.push(`card:${view.revealedCard.instanceId}`);
    }
    const lines: readonly LogLine[] = view.setupLog;
    drawSetupLog(scene, { x: pad + half + 12, y: top, width: half, height: bodyHeight }, lines);
    const columnWidth = Math.min(300, (inner - 8 * (others.length - 1)) / Math.max(1, others.length));
    others.forEach((other, i) => {
      this.#host.drawSeatColumn(
        { x: pad + i * (columnWidth + 8), y: top + bodyHeight + 10, width: columnWidth, height: seatsHeight - 10 },
        other,
      );
    });
    return route;
  }

  // ---------------------------------------------------------------- motions

  /**
   * The cards come onto the table: the ground, the villain and then the main scheme held up, the rest dropping in, the
   * obligations going into the encounter deck, the hand dealt.
   */
  #drawOpening(
    game: GameState,
    view: SetupWalkthroughView,
    model: BoardModel,
    drawn: DrawnTable,
    motion: Extract<Motion, { kind: "opening" }>,
    slots: readonly Slot[],
    cardObjects: ReadonlyMap<string, readonly Based[]>,
    hand: { readonly count: number; readonly name: string | null } | null,
  ): void {
    const { scene, art } = this.#host;
    const { width, height } = scene.scale.gameSize;
    const viewport: Rect = { x: 0, y: 0, width, height };
    const based = new Map<SetupPart, Based[]>(
      [...drawn.parts].map(([name, objects]) => [name, basedOn(objects)] as const),
    );
    if (appSession().settings.reducedMotion) {
      this.#run([], SETUP_TIMING.fade, (t) => {
        const alpha = Math.min(1, t / SETUP_TIMING.fade);
        for (const piece of based.values()) show(piece, alpha);
        for (const card of cardObjects.values()) show(card, alpha);
      });
      return;
    }

    const at = (id: InstanceId): Rect | null =>
      drawn.frame.hoverSizeRects.get(id) ?? drawn.frame.hitRects.get(id) ?? null;
    // A table with two sides has the villain and the hero on them: those come in with the ground, not as cards.
    const { sides } = drawn.layout;
    const sideParts = (sides && !drawn.layout.compactPlayerRow ? (["me", "villain"] as const) : []).filter(
      (name) => (based.get(name)?.length ?? 0) > 0,
    );
    // A side's painted ground and picture slide, its health bar and numbers slam in after, and the rest of what is
    // written on it fades in. One with no ground slides whole.
    const sidePieces = sideParts.map((name) => {
      const objects = drawn.parts.get(name)!;
      const art = objects.filter((object) => slideKeyOf(object) === SIDE_ART);
      if (art.length === 0) return { slides: based.get(name)!, writing: [], bars: [] };
      const id = (name === "me" ? model.me : model.villain)?.instanceId;
      const middle = id ? drawn.frame.sideHealth?.get(id) : undefined;
      // Each pops about its own middle: the bar's, or the numbers' own.
      const bars = [SIDE_HEALTH, SIDE_STATS].flatMap((key) => {
        const these = objects.filter((object) => slideKeyOf(object) === key);
        const rects = [...(drawn.frame.statRects ?? [])].flatMap(([stat, rect]) =>
          stat.startsWith(`${id}:`) ? [rect] : [],
        );
        const about = key === SIDE_STATS && rects.length > 0 ? boundsOf(rects) : middle;
        return these.length === 0 ? [] : piecesOf(these, about ? centreOf(about) : { x: 0, y: 0 });
      });
      const barred = new Set<string | undefined>([SIDE_ART, SIDE_HEALTH, SIDE_STATS]);
      return {
        slides: basedOn(art),
        writing: basedOn(objects.filter((object) => !barred.has(slideKeyOf(object)))),
        bars,
      };
    });
    const villains = villainsOf(model);
    const carded = sideParts.includes("villain")
      ? villains.filter(({ instanceId: id }) => id !== model.villain?.instanceId && !drawn.frame.sideShapes?.has(id))
      : villains;
    // Held up one at a time: each villain, then the main scheme; each brings the pieces it lies in.
    const candidates = [
      ...carded.map((villain) => ({
        id: villain.instanceId,
        art: villain.art,
        name: villain.name,
        parts: ["enemies", ...(sideParts.includes("villain") ? [] : ["villain"])],
      })),
      { id: model.mainScheme.instanceId, art: model.mainScheme.art, name: model.mainScheme.name, parts: ["threat"] },
    ];
    // A campaign game holds no card up: its mat rolls out slowly and the cards drop straight in.
    const campaign = appSession().store.state.config?.campaign !== undefined;
    const held = (campaign ? [] : candidates).flatMap((card) => {
      const rect = at(card.id);
      if (!rect) return [];
      // Held up it keeps a card's proportions, also where it lands as a small tile or a wide one.
      const scheme = card.parts[0] === "threat";
      const width = scheme ? Math.min(rect.width, rect.height / CARD_ASPECT) : rect.height * CARD_ASPECT;
      return [{ ...card, rect: { ...rect, x: rect.x + (rect.width - width) / 2, width } }];
    });
    const claimed = new Set<string>([...sideParts, ...held.flatMap((card) => card.parts)]);
    const landing = (
      ["me", "threat", "enemies", "villain", "encounter", "myPiles", "playArea", "team"] as const
    ).filter((name) => !claimed.has(name) && (based.get(name)?.length ?? 0) > 0);

    // Whether the ground has an entrance is settled by the first frame: one whose code arrives late is simply there,
    // never brought in under the cards. Not asked again, since asking hides what it would bring in.
    const still: TableSetting = { durationMs: 0, pose: () => {} };
    const setting =
      motion.groundMs === 0 ? still : (currentTableLayout().setTable?.(scene, drawn.layout, drawn.ground) ?? still);
    const groundMs = (motion.groundMs ??= setting.durationMs);
    const encounterDeck = drawn.frame.pileRects.get(pileKey("encounterDeck")) ?? null;
    const shown = campaign || !encounterDeck ? [] : view.obligations;
    const shape = `${model.perspectiveId} ${held.length} ${landing.length} ${shown.length} ${slots.length}`;
    const plan = planned(motion, shape, () =>
      openingPlan({
        // The sides are in before a card is held up.
        groundMs: sideParts.length > 0 ? Math.max(groundMs, SIDES_IN_MS) : groundMs,
        sides: sideParts.length > 0,
        held: held.length,
        lands: landing.length,
        shown: shown.length,
        cards: slots.length,
        campaign,
      }),
    );

    const ghosts = held.map((card) => {
      const size = heldSize(card.rect, viewport);
      const ghost = makeGhost(scene, art, size, card);
      ghost.box.setDepth(DEPTH.ghost);
      return { ...card, size, ghost };
    });
    const told = villainsAsTold(
      villains.filter((villain) => !carded.includes(villain)),
      villains.filter((villain) => held.some((card) => card.id === villain.instanceId)),
    );
    const captions = openingCaptions({
      plan,
      campaign,
      hero: model.me.name,
      against: model.villain?.name ?? null,
      villains: (told.length > 0 ? told : [villains.slice(0, 1)]).map((some) =>
        some.map((villain) => captionedVillain(game, villain)),
      ),
      scheme: model.mainScheme.name,
      obligations: view.obligations.map((one) => one.name),
      hand,
    });
    const say = this.#say;
    let said: SetupCaption | null = null;
    const obligations = shownRects(shown.length, viewport).map((rect, i) => {
      const ghost = makeGhost(scene, art, rect, shown[i]!);
      ghost.box.setDepth(DEPTH.ghost);
      return { rect, ghost };
    });
    const deck = drawn.frame.pileRects.get(pileKey("deck", model.perspectiveId));
    const source = deck ? centreOf(deck) : { x: width - 60, y: height - 60 };
    const dealt = slots.map((slot) => {
      const ghost = makeGhost(scene, art, slot.rect, slot.face, slot.down ? null : CARD_BACKS.player);
      ghost.box.setDepth(DEPTH.ghost);
      return { ...slot, ghost, scale: deck ? deck.width / slot.rect.width : 0.4 };
    });
    // A part two cards lie in (two villains) shows once both are down; the first waits in its place till then.
    const shownAt = new Map<string, number>(
      [...claimed]
        .filter((name) => !(sideParts as readonly string[]).includes(name))
        .map((name) => [
          name,
          Math.max(...ghosts.flatMap((one, i) => (one.parts.includes(name) ? [endOf(plan.held[i]!)] : []))),
        ]),
    );

    const sideWidth = (name: "me" | "villain"): number => {
      const rect = name === "me" ? sides!.hero.rect : sides!.villain.rect;
      return name === "me" ? rect.x + rect.width : width - rect.x;
    };
    this.#handDue = slots.length === 0 && this.#dealNext === null;
    // The encounter deck is a piece of its own, since it alone shakes.
    const deckKey = pileKey("encounterDeck");
    let shaken: Piece | undefined;
    const dropping = landing.map((name) => {
      const objects = drawn.parts.get(name) ?? [];
      const deck = encounterDeck ? objects.filter((object) => slideKeyOf(object) === deckKey) : [];
      if (deck.length === 0) return piecesOf(objects);
      const [pile] = piecesOf(deck, centreOf(encounterDeck!));
      shaken = pile;
      return [pile!, ...piecesOf(objects.filter((object) => !deck.includes(object)))];
    });
    this.#run(plan.cues, plan.total, (t) => {
      setting.pose(t);
      const caption = captionAt(captions, t);
      if (caption && caption !== said) say?.((said = caption));
      for (const name of sideParts) {
        const order = name === "me" ? 0 : 1;
        const left = sideLeft(t, order);
        const { slides, writing, bars } = sidePieces[order]!;
        show(slides, left < 1 ? 1 : 0, 0, (order === 0 ? -1 : 1) * left * sideWidth(name) * 1.05);
        show(writing, writingShown(t));
        for (const piece of bars) placePiece(piece, barPose(t, order));
      }
      ghosts.forEach((one, i) => {
        const span = plan.held[i]!;
        const resting = t >= endOf(span) && t < Math.max(...one.parts.map((name) => shownAt.get(name)!));
        const scale = one.rect.width / one.size.width;
        one.ghost.place(
          resting
            ? { ...centreOf(one.rect), scaleX: scale, scaleY: scale, angle: 0, alpha: 1 }
            : heldPose(t, span, one.size, one.rect, viewport),
        );
      });
      for (const [name, at] of shownAt) show(based.get(name as SetupPart) ?? [], t >= at ? 1 : 0);
      dropping.forEach((pieces, i) => {
        const span = plan.lands[i];
        if (!span) return;
        const drop = landAt(t, span);
        const shake = plan.shake && t > plan.shake.start ? shakeAt(t, plan.shake) : null;
        for (const piece of pieces) placePiece(piece, piece === shaken && shake ? { ...drop, ...shake } : drop);
      });
      obligations.forEach(({ rect, ghost }, i) => ghost.place(shownPose(t, plan.shown[i]!, rect, encounterDeck!)));
      dealt.forEach((one, i) => {
        const span = plan.deals[i]!;
        const from = { ...source, scale: one.scale };
        if (t >= endOf(span)) one.ghost.place(null);
        else if (one.down) {
          one.ghost.place(flightPose(t, span, { ...from, angle: 12 }, { ...centreOf(one.rect), scale: 1, angle: 0 }));
        } else {
          const pose = dealPose(t, span, from, centreOf(one.rect));
          one.ghost.place(pose, pose?.faceUp ?? true);
        }
        show(cardObjects.get(one.key) ?? [], t >= endOf(span) ? 1 : 0);
      });
    });
  }

  /** The swapped cards fly to the discard pile and the new ones arrive from the deck. */
  #drawSwap(
    drawn: DrawnTable,
    motion: Extract<Motion, { kind: "swap" }>,
    slots: readonly Slot[],
    cardObjects: ReadonlyMap<string, readonly Based[]>,
  ): void {
    const { scene, art } = this.#host;
    const { swap } = motion;
    const incoming = slots.filter((slot) => !swap.from.has(slot.key as InstanceId));
    if (appSession().settings.reducedMotion) {
      this.#run([], SETUP_TIMING.fade, (t) => {
        for (const slot of incoming) show(cardObjects.get(slot.key) ?? [], t / SETUP_TIMING.fade);
      });
      return;
    }
    const plan = planned(motion, `${swap.out.length} ${incoming.length}`, () =>
      swapPlan(swap.out.length, incoming.length),
    );
    const { width, height } = scene.scale.gameSize;
    const pile = (kind: "deck" | "discard"): { x: number; y: number; scale: number } => {
      const rect = drawn.frame.pileRects.get(pileKey(kind, swap.playerId));
      return rect
        ? { ...centreOf(rect), scale: rect.width / (slots[0]?.rect.width ?? rect.width) }
        : { x: width - 60, y: height - 60, scale: 0.4 };
    };
    const discard = pile("discard");
    const deck = pile("deck");
    const leaving = swap.out.map(({ card, rect }) => {
      const ghost = makeGhost(scene, art, rect, card);
      ghost.box.setDepth(DEPTH.ghost);
      return { rect, ghost };
    });
    const arriving = incoming.map((slot) => {
      const ghost = makeGhost(scene, art, slot.rect, slot.face, slot.down ? null : CARD_BACKS.player);
      ghost.box.setDepth(DEPTH.ghost);
      return { ...slot, ghost };
    });
    const kept = slots.flatMap((slot) => {
      const was = swap.from.get(slot.key as InstanceId);
      return was ? [{ objects: cardObjects.get(slot.key) ?? [], was, now: slot.rect }] : [];
    });

    // What a mulligan drew, said once the old cards have left.
    const caption = leaving.length > 0 && arriving.length > 0 && !arriving.some((one) => one.down);
    const drew = caption ? swapCaption(arriving.length, isPhoneSetup({ x: 0, y: 0, width, height })) : null;
    const say = this.#say;
    let said = false;

    this.#run(plan.cues, plan.total, (t) => {
      if (drew && !said && t >= drew.at) {
        said = true;
        say?.(drew);
      }
      leaving.forEach((one, i) => {
        one.ghost.place(outPose(t, plan.outs[i]!, centreOf(one.rect), discard));
      });
      arriving.forEach((one, i) => {
        const span = plan.ins[i]!;
        if (t >= endOf(span)) one.ghost.place(null);
        else if (leaving.length > 0) one.ghost.place(swapInPose(t, span, deck, centreOf(one.rect)), !one.down);
        else {
          const pose = dealPose(t, span, deck, centreOf(one.rect));
          one.ghost.place(pose, one.down || (pose?.faceUp ?? true));
        }
        show(cardObjects.get(one.key) ?? [], t >= endOf(span) ? 1 : 0);
      });
      // A kept card closes up to its new place as the others leave.
      const closeUp = 1 - (1 - progress(t, { start: 0, duration: 300 })) ** 3;
      for (const one of kept) {
        const dx = (one.was.x - one.now.x) * (1 - closeUp);
        const dy = (one.was.y - one.now.y) * (1 - closeUp);
        for (const { object, y } of one.objects) {
          const moved = object as unknown as { x: number; y: number; baseX?: number; active: boolean };
          if (!moved.active) continue;
          moved.baseX ??= moved.x;
          moved.x = moved.baseX + dx;
          moved.y = y + dy;
        }
      }
    });
  }

  /** The hand comes down into its own place and the first player token drops in. */
  #drawClosing(model: BoardModel, drawn: DrawnTable, motion: Extract<Motion, { kind: "closing" }>): void {
    const { scene, art } = this.#host;
    const hand = basedOn(drawn.parts.get("hand") ?? []);
    const token = this.#token(model, drawn);
    if (appSession().settings.reducedMotion) {
      this.#run([], SETUP_TIMING.fade, (t) => {
        show(hand, t / SETUP_TIMING.fade);
        token?.view.body.setAlpha(t / SETUP_TIMING.fade);
      });
      return;
    }
    const held = this.#held?.playerId === model.perspectiveId ? this.#held : null;
    const deck = drawn.frame.pileRects.get(pileKey("deck", model.perspectiveId));
    const cards = model.handHidden ? [] : model.hand;
    const { width, height } = scene.scale.gameSize;
    // On a phone the hand lay over the hero and the piles; where the hero is a side of the table it never did.
    const uncover =
      isPhoneSetup({ x: 0, y: 0, width, height }) && !drawn.layout.sides && (drawn.parts.get("me")?.length ?? 0) > 0;
    const plan = planned(motion, `${cards.length} ${uncover}`, () => closingPlan(cards.length, uncover));
    // The hero's card moves as one, about the middle of its place.
    const place = drawn.frame.hitRects.get(model.me.instanceId);
    const hero = plan.hero && place ? piecesOf(drawn.parts.get("me") ?? [], centreOf(place)) : [];
    const piles = plan.hero ? piecesOf(drawn.parts.get("myPiles") ?? []) : [];
    const moving = cards.flatMap((card) => {
      const landing = drawn.frame.handTurns.get(card.instanceId);
      if (!landing) return [];
      const was = held?.rects.get(card.instanceId) ?? deck;
      const from = was
        ? { ...centreOf(was), scale: was.width / landing.rect.width, angle: 0 }
        : { ...centreOf(landing.rect), scale: 1, angle: 0 };
      const ghost = makeGhost(scene, art, landing.rect, card);
      ghost.box.setDepth(DEPTH.ghost);
      return [{ ghost, from, to: { ...centreOf(landing.rect), scale: 1, angle: landing.angle } }];
    });

    this.#run(plan.cues, plan.total, (t) => {
      const settled = plan.settles.every((span) => t >= endOf(span));
      show(hand, settled ? 1 : 0);
      moving.forEach((one, i) => {
        const span = plan.settles[i]!;
        const waiting = { x: one.from.x, y: one.from.y, scaleX: one.from.scale, scaleY: one.from.scale };
        one.ghost.place(
          settled
            ? null
            : t < span.start
              ? { ...waiting, angle: 0, alpha: 1 }
              : { ...flightPose(t, span, one.from, one.to, "inOut")!, alpha: 1 },
        );
      });
      piles.forEach((piece, i) => placePiece(piece, landAt(t, plan.piles[Math.min(i, plan.piles.length - 1)]!)));
      if (plan.hero) {
        const slam = heroSlamPose(t, plan.hero);
        const down = t >= endOf(plan.hero);
        for (const piece of hero) {
          placePiece(piece, {
            alpha: slam.alpha,
            dx: (width / 2 - piece.centre!.x) * (1 - slam.mix),
            dy: (height * 0.46 - piece.centre!.y) * (1 - slam.mix),
            scale: slam.scale,
            angle: slam.angle,
            ...(down ? {} : { above: DEPTH.ghost + 100 }),
          });
        }
      }
      if (!token) return;
      const pose = tokenPose(t, plan.token, token.spot);
      token.view.body.setAlpha(t < plan.token.start ? 0 : pose.alpha);
      token.view.place({
        x: pose.x,
        y: pose.y,
        lift: pose.lift,
        scaleX: pose.scaleX,
        scaleY: pose.scaleY,
        angle: pose.angle,
      });
      token.view.shadow.setVisible(t >= plan.token.start);
    });
  }

  #token(model: BoardModel, drawn: DrawnTable): { view: FirstPlayerTokenView; spot: { x: number; y: number } } | null {
    const first = model.firstPlayerId;
    const identity =
      first === model.perspectiveId
        ? model.me.instanceId
        : model.team.find((row) => row.playerId === first)?.identityInstanceId;
    const { hitRects, tokenSpots } = drawn.frame;
    const anchor = identity ? (tokenSpots.get(identity) ?? hitRects.get(identity)) : undefined;
    if (!anchor) return null;
    ensureFirstPlayerTokenTexture(this.#host.scene);
    const size = boardTokenSize(anchor);
    const spot = boardTokenSpot(anchor, size);
    return { view: new FirstPlayerTokenView(this.#host.scene, spot, size).setDepth(TOKEN_DEPTH), spot };
  }

  #run(cues: readonly SetupCue[], total: number, pose: (t: number) => void): void {
    this.#cues = cues;
    this.#total = total;
    this.#pose = pose;
    pose(Math.max(0, this.#passed));
  }

  /** Where the table stands, for the dev hook. */
  debug(): object {
    return {
      mode: this.mode(),
      motion: this.#motion?.kind ?? null,
      elapsed: this.#passed,
      total: this.#total,
      cues: this.#cueLog,
      cards: [...(this.#drawn?.frame.hitRects ?? [])],
      zones: this.#drawn?.layout.zones ?? null,
      seat: seatContext()?.room ? "room" : "local",
    };
  }

  /** Frees what the last draw holds, before the screen clears its display list. */
  release(): void {
    this.#pose = null;
    this.#drawn?.dispose();
    this.#drawn = null;
  }

  destroy(): void {
    this.#gone = true;
    this.#silence();
    this.#tools?.hints.dispose();
    this.#tools?.scenery?.destroy();
    this.#motion = null;
    this.release();
  }
}
