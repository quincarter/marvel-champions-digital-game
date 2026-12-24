/**
 * Setup deal & mulligan (W3, docs/phase4-screen-gaps.md §3 — D06, P13, L05).
 *
 * Shown once, before round 1: `TableSetupScene`'s "Deal it out" starts the
 * engine and routes here, never straight to the Board. Everything on screen
 * is driven by the engine's own setup steps and events (`view/setup-
 * walkthrough.ts` — see its own header for the composition, the checklist
 * rule and why an accumulator is needed at all), not a scripted sequence.
 *
 * **The mulligan itself answers the same `PendingChoice` the generic sheet
 * does, with the same `resolveChoice` command.** `view/choice-focus.ts`'s
 * `canConfirmChoice`/`cardChoiceDisplayOrder`/`initialChoiceSelection` are
 * reused unchanged rather than restated, so the two presentations can never
 * disagree about what counts as a legal answer —
 * `view/setup-walkthrough-parity.test.ts` proves the resulting command log
 * is byte-identical either way.
 *
 * **A game saved during setup resumes here** (`scenes/resume-save.ts`, Title's
 * Continue): the mulligan and any decision still pending are asked again.
 *
 * **A way out (issue #1677):** MENU in the header, Escape and the pad's
 * Start/Menu open the Board's own Pause over this screen.
 *
 * **A pending choice that isn't the mulligan** (an interrupt during the
 * villain/scheme's own "Setup:" ability, an identity's own setup search) is
 * not this scene's to answer — it launches the ordinary `ChoiceOverlay` on
 * top, exactly the way `BoardScene#syncChoiceOverlay` does, so no rule is
 * restated for a decision this screen doesn't otherwise know about. A pick
 * with nothing to choose between is answered without it
 * (`view/sole-target-answer.ts`), as on the Board.
 *
 * **Fidelity pass (2026-09-18), against D06/P13/L05 directly rather than the
 * structure alone:** section headers ("YOUR OPENING HAND — <hero>", "OTHER
 * SEATS") are a Bangers line with a rule running to the column's own right
 * edge (`#sectionHeader`), not a small gray label. The header's title and its
 * "Step N of M · …" caption sit inline on one line, not a title clipped at
 * the viewport's top edge beside a small badge in the far corner. Checklist
 * chips are uppercase and letter-spaced with a real state matrix (`CHIP_SKIN`):
 * a green-outlined dark wash for done, solid Hero Red for the one in
 * progress, a dim outline for what's ahead. The commit row is two compact
 * controls — "Mulligan N"/"Keep all N" — beside the mulligan rule's own
 * helper text, not two parchment slabs spanning the column; a card marked for
 * mulligan gets a dim wash under its art plus the same red tag the tile's
 * "DOWNTIME" card shows. Other seats are a side-by-side row of compact cards
 * on tablet-portrait/desktop (a monogram square, name, status, and a row of
 * facedown hand slots — dashed red for however many were just redrawn),
 * stacked only on phone. The sidebar's "Setup card revealed" panel is paper
 * with a red label and a Bangers name, and collapses to one line before
 * anything has been revealed; "Setup log" is an ink panel with a light
 * outline and paper-toned lines, reusing none of `LogPanel`'s parchment rail
 * skin (built for the Board's own paper-toned frame, not this screen's ink
 * ground). Phone pins the commit row to the bottom of the viewport, like the
 * Board's action bar, with "Keep all" on the left and "Mulligan" on the right
 * (P13's own order — the opposite of D06's, which is followed everywhere
 * else); the per-seat paged carousel P13 draws is still out of scope.
 */

import Phaser from "phaser";
import { cameoPlansOf, forgetCameoPlans } from "./cameo-game-plans.js";
import { t, tPlural } from "../i18n/translate.js";
import { onRoomState, talkedAnswer, type RoomState } from "../platform/room.js";
import { attackTargetNoteOf } from "../view/choice-tile-notes.js";
import { SoleTargetAnswerer, soleMandatoryTargetOf, soleTargetAnswerHeld } from "../view/sole-target-answer.js";
import { activeSeat } from "../platform/seat-play.js";
import { seatContext } from "../view/seat-context.js";
import { boardMustFollowSeat } from "../view/seat-move-model.js";
import { handVisibleTo } from "../view/hand-privacy.js";
import { cardRow } from "../view/layout.js";
import { CARD_BACKS } from "../art/art-source.js";
import { heldElsewhere } from "../view/seat-gate.js";
import { whoseTurnOf } from "../view/whose-turn.js";
import type { InstanceId, PendingChoice } from "@mc/engine";
import { gameDeps, gameCardsById } from "../content/game-deps.js";
import { accent, dotGrid, ink, signal, statHue, surface, typeRole, type TypeSpec } from "../tokens.js";
import { GlyphHints } from "../ui/glyph-hints.js";
import { setMask } from "../ui/rex.js";
import { cssOf, textStyle } from "../ui/theme.js";
import { McButton, McSelectionRing, dashedRect, fitText, label, paintDotGrid, paintPanel } from "../ui/widgets.js";
import { cardArt, drawArt, type CardArt } from "../art/card-art.js";
import { canConfirmChoice, cardChoiceDisplayOrder, initialChoiceSelection } from "../view/choice-focus.js";
import { wrapChipsToRows } from "../view/chip-layout.js";
import { commitStepDown, commitStepUp } from "../view/commit-row-nav.js";
import { stepFocus } from "../view/focus.js";
import { directionOf, type GamepadIntent } from "../view/gamepad.js";
import { spatialStep } from "../view/spatial-nav.js";
import { HandScroll, type RowDrag } from "../view/hand-scroll.js";
import type { Rect } from "../view/layout.js";
import { openingHandLayout, openingHandThumb, seatHandGrid } from "../view/opening-hand-layout.js";
import { setupMetrics } from "../view/setup-metrics.js";
import { setChoiceDock, setSheetKeepClear } from "../view/choice-dock.js";
import { cardHoverFactor, cardSizeFactor } from "../settings.js";
import {
  HoverPreview,
  hoverCardsOf,
  isMousePointer,
  noteHoverCard,
  resetHoverCards,
} from "../ui/card-hover-preview.js";
import { villainHoverArea } from "../view/card-hover.js";
import { formFactorFor } from "../view/layout.js";
import { floatingThemeSlot } from "../view/theme-button.js";
import { McScrollRegion } from "../ui/scroll-region.js";
import { VariableListScroll } from "../view/variable-list-scroll.js";
import { setupDecisionDock } from "../view/setup-decision-dock.js";
import { setupWalkthroughFocusOrder } from "../view/screen-focus.js";
import {
  emptySetupWalkthroughTracker,
  setupWalkthroughViewOf,
  trackSetupWalkthrough,
  type SetupSeatStatus,
  type SetupWalkthroughTracker,
  type SetupWalkthroughView,
} from "../view/setup-walkthrough.js";
import {
  CHECKLIST_HEIGHT,
  setupHeaderButton,
  setupTitleUnderSheet,
  setupWalkthroughLayout,
  type SetupWalkthroughLayout,
} from "../view/setup-walkthrough-layout.js";
import type { LogLine } from "../view/log-lines.js";
import type { HandCardView } from "../view/board-model.js";
import type { SessionState } from "../store/session-store.js";
import { appSession, holdGameArt } from "../session.js";
import { onArtChange, onLanguageChange } from "../language-change.js";
import { bindGamepad, bindKeyboard } from "./board/input.js";
import { addTapTarget } from "./board/tap-target.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import { missionGuideNow } from "./mission-guide/running-game.js";
import { showSeatNotices } from "./seat-notice.js";
import { destroyChildren } from "../ui/destroy-children.js";
import { fadeScreenIn, goToScreen } from "../ui/transitions.js";
import { fillCardShape, strokeCardShape, paintCardPanel } from "../ui/card-frame.js";

/**
 * The checklist's state matrix (fidelity pass): a green-outlined dark wash for a done step ("done fill"/"done
 * stroke" sampled off D06's own chips — the stroke lands exactly on `signal.heal`), solid Hero Red for the one in
 * progress, a dim paper-on-ink outline for what's still ahead.
 */
/** What a player can have open over the table while it is set up. */
const OVER_THE_TABLE = [
  SCENES.inspect,
  SCENES.pause,
  SCENES.seatMove,
  SCENES.manualAdjust,
  SCENES.playerStats,
  SCENES.rules,
  SCENES.settings,
];

const CHIP_SKIN: Readonly<
  Record<
    "done" | "current" | "pending",
    {
      readonly fill: number;
      readonly fillAlpha: number;
      readonly stroke: number;
      readonly strokeAlpha: number;
      readonly text: number;
      readonly textAlpha: number;
    }
  >
> = {
  done: {
    fill: 0x1c281c,
    fillAlpha: 1,
    stroke: signal.heal.hex,
    strokeAlpha: 1,
    text: surface.paper.hex,
    textAlpha: 1,
  },
  current: {
    fill: accent.heroRed.hex,
    fillAlpha: 1,
    stroke: accent.heroRed.hex,
    strokeAlpha: 1,
    text: surface.paper.hex,
    textAlpha: 1,
  },
  pending: {
    fill: surface.ink.hex,
    fillAlpha: 1,
    stroke: surface.paper.hex,
    strokeAlpha: 0.3,
    text: surface.paper.hex,
    textAlpha: ink.label,
  },
};
const CHIP_TYPE: TypeSpec = { ...typeRole.label, size: 10 };
/** The held-Y zoom stays below this y, clear of the A / Y / B legend strip that sits over the focused card. */
const ZOOM_TOP = 204;
/** Section headers ("YOUR OPENING HAND — <hero>", "OTHER SEATS", "SETUP LOG"): Bangers, then a rule to the column's own right edge. */
const SECTION_HEADER_TYPE: TypeSpec = typeRole.barTitle;
/** The header's inline step caption, beside the Bangers title. */
const STEP_CAPTION_TYPE: TypeSpec = {
  family: typeRole.body.family,
  size: 14,
  weight: 700,
  lineHeight: 1.3,
  letterSpacing: 0,
  uppercase: false,
};
/** A color for a seat's monogram square, cycling by seat index. Never Hero Red: that's the screen's one action color. */
const MONOGRAM_PALETTE: readonly number[] = [statHue.thw.hex, statHue.def.hex, statHue.sch.hex, statHue.rec.hex];
const OTHER_SEAT_SLOT_WIDTH = 16;
const OTHER_SEAT_SLOT_HEIGHT = 22;
/** Below this card width a seat column (tablet landscape) lists its hand as name-and-cost rows instead (#1265). */
const MIN_SEAT_CARD_WIDTH = 44;

/** A wheel that reads as up/down: more vertical than sideways, and not Shift held (Shift turns a wheel sideways). */
function isVerticalWheel(event: Event | undefined): boolean {
  if (!(event instanceof WheelEvent)) return false;
  return !event.shiftKey && Math.abs(event.deltaY) > Math.abs(event.deltaX);
}

/** "She-Hulk" → "SH", "Ms. Marvel" → "MM", "Captain Marvel" → "CM": first letter of each of the first two words, or the first two letters of one. */
function initialsOf(name: string): string {
  // "Spider-Man (Peter Parker)" is initialled by the hero name alone.
  const words = name
    .replace(/\(.*\)/, "")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return (words[0]!.charAt(0) + words[1]!.charAt(0)).toUpperCase();
  return (
    name
      .replace(/[^A-Za-z]/g, "")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

export class SetupDealScene extends Phaser.Scene {
  #unsubscribe: (() => void) | null = null;
  #artUnsubscribe: (() => void) | null = null;
  #handedOff = false;
  #choiceOpen = false;
  #tracker: SetupWalkthroughTracker = emptySetupWalkthroughTracker();
  #view: SetupWalkthroughView | null = null;
  #selected: string[] = [];
  #choiceId: string | null = null;
  #buttons: McButton[] = [];
  /** Keyboard/pad focus: what is focused, not where — the rect is re-read each rebuild (`ChoiceOverlay`'s own convention). */
  #focus: string | null = null;
  #route: readonly string[] = [];
  #focusRects = new Map<string, Rect>();
  #focusRing: McSelectionRing | null = null;
  #hints!: GlyphHints;
  /** The hand card Down left from, so Up from Mulligan / Keep returns to it. */
  #cameFrom: string | null = null;
  /**
   * The opening hand's sideways scroll, on a width where the cards would otherwise not read
   * (`view/opening-hand-layout.ts`). Every scrolled pixel redraws the scene, the way the Board's own tabbed hand
   * does (`scenes/board/hand.ts`): the gesture survives the redraw because `ui/hold-target.ts` keeps the press per
   * pointer, not per zone.
   */
  #hand = new HandScroll(() => this.#draw(), { wheelWithinX: true });
  /** The strip's clip shape — off the display list, so `children.removeAll` never reaches it and `#draw` destroys it by hand. */
  #stripMask: Phaser.GameObjects.Graphics | null = null;
  /** The body's vertical scroll while enlarged cards make it taller than the screen; kept across redraws. */
  #bodyScroll = new VariableListScroll();
  /** The Card size factor this draw uses (`cardSizeFactor`; 1 for Fit to screen). */
  #cardScale = 1;
  /** The desktop hover popover over the hand and the revealed setup card (`ui/card-hover-preview.ts`); takes no input. */
  #hover: HoverPreview | null = null;
  /** How far the body is scrolled, for the hover rects noted in content space; 0 when it is not in a scroll region. */
  #bodyShift = 0;
  /** Whether this draw drew the opening hand as a scrolling strip (and measured it). */
  #stripMeasured = false;
  /** The last draw's layout. */
  #layout: SetupWalkthroughLayout | null = null;
  /** This draw's body scroll region, when the body scrolls: a sideways drag on the hand strip holds it. */
  #bodyRegion: McScrollRegion | null = null;

  get #art(): CardArt {
    return cardArt(this);
  }

  constructor() {
    super(SCENES.setupDeal);
  }

  /** The opening hand's flick coasts frame by frame (`HandScroll#tick`). */
  override update(_time: number, deltaMs: number): void {
    this.#hand.tick(deltaMs);
  }

  create(): void {
    holdGameArt(this);
    this.#handedOff = false;
    this.#toBoard = false;
    this.#choiceOpen = false;
    this.#tracker = emptySetupWalkthroughTracker();
    this.#selected = [];
    this.#choiceId = null;
    this.#focus = null;
    this.#cameFrom = null;
    this.#resolving = false;
    this.#refusal = null;
    this.#view = null;
    this.#version = -1;
    this.#leaving = false;
    this.#answering = false;
    this.#visit = new AbortController();
    // A scene is reused from game to game.
    this.#soleTarget.clear();
    // Dev-only e2e hook (never referenced by product code): the focused stop and the route, in order.
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcSetupDealDebug?: unknown }).__mcSetupDealDebug = {
        focus: () => this.#focus,
        route: () => this.#route,
        selected: () => this.#selected,
        choiceId: () => this.#choiceId,
        rects: () => [...this.#focusRects],
        // How far the body and the hand strip are scrolled, and the other seats as on screen (#1371).
        bodyOffset: () => (this.#bodyShift > 0 ? this.#bodyScroll.offsetPx : 0),
        handScroll: () => this.#hand.scrollX,
        otherSeats: () => {
          const shift = this.#bodyShift > 0 ? this.#bodyScroll.offsetPx : 0;
          return (this.#layout?.otherSeats ?? []).map((rect) => ({ ...rect, y: rect.y - shift }));
        },
        handRow: () => {
          const shift = this.#bodyShift > 0 ? this.#bodyScroll.offsetPx : 0;
          const rect = this.#layout?.handRow;
          return rect ? { ...rect, y: rect.y - shift } : null;
        },
      };
    }
    this.#hints = new GlyphHints(this, () => [...this.#focusRects.values()]);
    this.#hand = new HandScroll(() => this.#draw(), { wheelWithinX: true });
    this.#bodyScroll = new VariableListScroll();
    resetHoverCards(this);
    this.#hover = new HoverPreview(this, {
      // Rects were noted in content space; a scrolled body has moved them.
      cards: () => {
        const shift = this.#bodyShift > 0 ? this.#bodyScroll.offsetPx : 0;
        if (shift === 0) return hoverCardsOf(this);
        return new Map([...hoverCardsOf(this)].map(([id, rect]) => [id, { ...rect, y: rect.y - shift }]));
      },
      area: (pointer) => {
        const { width, height } = this.scale.gameSize;
        // Desktop and mouse only, and nothing over the scene except the docked choice.
        const overlays = Object.values(SCENES).filter(
          (key) =>
            key !== SCENES.setupDeal &&
            key !== SCENES.board &&
            key !== SCENES.music &&
            !CHROME_SCENES.has(key) &&
            key !== SCENES.choice &&
            this.scene.isActive(key),
        );
        return villainHoverArea({
          formFactor: formFactorFor(width, height),
          mouse: isMousePointer(pointer),
          scale: appSession().settings.cardHoverScale,
          overlays,
          viewport: { x: 0, y: 0, width, height },
        });
      },
    });
    this.cameras.main.setBackgroundColor(cssOf(surface.void.hex));
    appSession().music?.playSetup(appSession().store.state.config?.scenarioId);

    const { store } = appSession();
    // A game left during setup never reached the table, which is what forgets the plans otherwise.
    forgetCameoPlans();
    this.#unsubscribe = store.subscribe((state) => this.#onState(state));
    const onResize = (): void => this.#draw();
    this.scale.on("resize", onResize, this);
    this.#artUnsubscribe = this.#art.onArrived(() => this.#draw());
    // The view model holds words (chips, seat lines, card names): a language switch from Pause builds it again.
    const languageOff = onLanguageChange(() => this.#onState(store.state));
    // A setting changed in Pause (Card size, hover) shows once it closes; the choice sheet or Pause may open it.
    const pause = this.scene.get(SCENES.pause) as Phaser.Scene | null;
    const onPauseClosed = (): void => {
      if (this.sys.isActive()) this.#draw();
    };
    pause?.events.on(Phaser.Scenes.Events.SHUTDOWN, onPauseClosed);
    // The same for the Mission guide (#1678), which this screen opens itself. It may not be registered yet.
    const onGuideClosed = (): void => {
      if (this.sys.isActive()) this.#draw();
    };
    let guide: Phaser.Scene | null = null;
    const watchGuide = (): void => {
      if (guide) return;
      guide = this.scene.get(SCENES.missionGuide) as Phaser.Scene | null;
      guide?.events.on(Phaser.Scenes.Events.SHUTDOWN, onGuideClosed);
    };
    watchGuide();
    // A community pack's picture URL lands after the view model asked for it (`art/pack-art.ts` reads it from the store
    // asynchronously): the model carries each card's picture source, so it is built again, not only redrawn. Otherwise
    // the opening hand stays blank until the next game state (#738).
    const artSourcesOff = onArtChange(() => this.#onState(store.state));
    // From the moment the scene runs, not before: it does not count as active in `create()`, so it could not leave.
    let roomOff = (): void => undefined;
    this.events.once(Phaser.Scenes.Events.CREATE, () => {
      roomOff = onRoomState((room) => this.#onRoom(room));
    });

    // For a host, whose own hero can move too; a guest's notice waits for the board.
    showSeatNotices(this, (room) => activeSeat() !== null && boardMustFollowSeat(room, "seat"));

    const binding = {
      blocked: () =>
        this.#choiceOpen ||
        this.scene.isActive(SCENES.pause) ||
        this.scene.isActive(SCENES.missionGuide) ||
        this.scene.isActive(SCENES.seatMove) ||
        this.scene.isActive(SCENES.inspect),
      onIntent: (intent: GamepadIntent) => this.#onIntent(intent),
      // Hold Y (or E) enlarges the focused card as the desktop hover does; a tap still opens Inspect.
      onInspectZoom: (zooming: boolean) => this.#setZoom(zooming),
      zoomEnabled: () => cardHoverFactor(appSession().settings.cardHoverScale) !== null,
    };
    bindKeyboard(this, binding);
    bindGamepad(this, binding);
    // A wheel/trackpad gesture over the hand strip scrolls it; a no-op wherever the hand fits in one row
    // (`HandScroll#measure` is only ever called for a strip, so `maxScroll` stays 0 otherwise).
    this.input.on("wheel", this.#onHandWheel, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", onResize, this);
      this.input.off("wheel", this.#onHandWheel, this);
      this.#stripMask?.destroy();
      this.#stripMask = null;
      this.#artUnsubscribe?.();
      this.#artUnsubscribe = null;
      artSourcesOff();
      languageOff();
      pause?.events.off(Phaser.Scenes.Events.SHUTDOWN, onPauseClosed);
      (guide as Phaser.Scene | null)?.events.off(Phaser.Scenes.Events.SHUTDOWN, onGuideClosed);
      roomOff();
      this.#visit.abort();
      this.#soleTarget.clear();
      setSheetKeepClear(null);
      this.#focusRing?.destroy();
      this.#focusRing = null;
      this.#hints.dispose();
      this.#unsubscribe?.();
      this.#unsubscribe = null;
      if (this.scene.isActive(SCENES.choice)) this.scene.stop(SCENES.choice);
      // Left for anything but the Board (Game over, a room that refused the start): what is open over the table closes
      // with it, as the Board's own shutdown does. The Board takes them over instead.
      if (!this.#toBoard)
        for (const overlay of OVER_THE_TABLE)
          if (this.scene.isActive(overlay) || this.scene.isSleeping(overlay)) this.scene.stop(overlay);
      setChoiceDock(null);
      this.#hover?.destroy();
      this.#hover = null;
    });

    // `store.subscribe` above delivers the current state synchronously, so the first `#draw()` has
    // already happened by the time we get here. A hand-over started by it keeps its fade out: a fade in would end it.
    if (!this.#handedOff) fadeScreenIn(this);
  }

  /**
   * The hand strip's wheel. While the body scrolls too (a phone held sideways, enlarged cards), the strip takes only
   * the sideways part of a gesture: a vertical wheel over it scrolls the body, so the other seats and the log under
   * the hand stay in reach (#1371). Where the body fits, every wheel over the strip is still the strip's.
   */
  #onHandWheel(pointer: Phaser.Input.Pointer, objects: unknown, deltaX: number, deltaY: number): void {
    if (this.#bodyShift > 0) {
      if (isVerticalWheel(pointer.event)) return;
      // Only the part of the strip the body shows: over the header or the pinned buttons the clipped hand is not there.
      const viewport = this.#layout?.body?.viewport;
      if (!viewport || pointer.y < viewport.y || pointer.y > viewport.y + viewport.height) return;
    }
    // The strip was measured in the body's content space: a scrolled body moved it up by the offset.
    const shift = this.#bodyShift > 0 ? this.#bodyScroll.offsetPx : 0;
    this.#hand.onWheel({ x: pointer.x, y: pointer.y + shift }, objects, deltaX, deltaY);
  }

  /** The words that say who the setup waits for, when the pending choice is another seat's (#881); null otherwise. */
  #waitingLine: string | null = null;

  #heldChoice(choice: PendingChoice): boolean {
    const room = seatContext();
    return room !== null && heldElsewhere(room.room, choice.playerId, room.seatGame);
  }

  #waitingWords(choice: PendingChoice): string | null {
    const room = seatContext();
    if (!room || !this.#heldChoice(choice)) return null;
    const line = whoseTurnOf(room.room, { playerId: choice.playerId, kind: "choice" });
    return line ? t(line.key, line.params) : null;
  }

  /**
   * A guest whose seat moved to another device while the hands were dealt (#886): the board follows the room for every
   * screen of a game (`BoardScene#followWhen`), so this one only hands over to it, and it opens the watch and says where
   * the seat went. A host whose own hero moved stays here, hosting. Whose decision the open one is can change with the
   * seats too, with no new game state.
   */
  #onRoom(room: RoomState): void {
    if (this.#handedOff || this.#leaving) return;
    if (activeSeat() && boardMustFollowSeat(room, "seat")) {
      this.#goToBoard();
      return;
    }
    const state = appSession().store.state;
    const choice = state.game?.pendingChoice ?? null;
    if (choice && this.#heldChoice(choice) !== this.#drawnHeld) this.#onState(state);
  }

  /** Hands the table to the Board, which owns whatever is open over it from here. */
  #goToBoard(): void {
    this.#handedOff = true;
    this.#toBoard = true;
    goToScreen(this, SCENES.board);
  }

  /** Whether the Board comes next: it keeps an open Pause, anything else does not. */
  #toBoard = false;

  /** Whether the open decision was another seat's when the screen was last drawn. */
  #drawnHeld = false;

  /** A guest's seat is being put away (#881): nothing more reaches the store from this screen. */
  #leaving = false;
  /** Aborts when this visit to the screen is over, as `BoardScene#holdForLeave`'s does. */
  #visit = new AbortController();
  /** The store version last read, to see an Undo take choice ids back. */
  #version = -1;
  /** A pick with nothing to choose between is on its way to the store: no sheet, no "waiting" line. */
  #answering = false;
  /** Sole-target picks sent, answered or refused, as on the Board (`view/sole-target-answer.ts`). */
  #soleTarget = new SoleTargetAnswerer(() => {
    if (!this.#leaving && !this.#handedOff && this.sys.isActive()) this.#onState(appSession().store.state);
  });

  /** Leaving the seat from Pause (`scenes/seat-drop.ts`): what `BoardScene#holdForLeave` does, for this screen. */
  holdForLeave(): AbortSignal {
    this.#leaving = true;
    for (const key of [SCENES.choice, SCENES.pause, SCENES.seatMove]) {
      if (this.scene.isActive(key)) this.scene.stop(key);
    }
    this.#choiceOpen = false;
    return this.#visit.signal;
  }

  /** GUIDE, beside MENU (#1678): the scenario's Mission guide over this screen. None without a scenario. */
  #drawGuideButton(): Rect | null {
    const data = missionGuideNow();
    if (!data) return null;
    const { width, height } = this.scale.gameSize;
    const { rect, hit: press } = setupHeaderButton(width, height, 1);
    const button = new McButton(this, {
      kind: "onInk",
      label: t("setupScreen.guide"),
      type: typeRole.label,
      rect,
      hit: press,
      onClick: () => this.#openGuide(),
    });
    this.#buttons.push(button);
    this.#focusRects.set("guide", rect);
    this.#hints.button(button, ["activate"], "ink", { when: () => this.#focus === "guide" });
    // The docked or full-screen sheet keeps both header buttons clear.
    const menu = setupHeaderButton(width, height, 0).hit;
    setSheetKeepClear({ ...press, width: menu.x + menu.width - press.x });
    return rect;
  }

  #openGuide(): void {
    const data = missionGuideNow();
    if (!data || this.#handedOff || this.#leaving || this.scene.isActive(SCENES.missionGuide)) return;
    this.scene.launch(SCENES.missionGuide, data);
  }

  /** The same Pause the Board opens: MENU, Escape, the pad's Start/Menu. */
  #openPause(): void {
    if (this.#handedOff || this.#leaving || this.scene.isActive(SCENES.pause)) return;
    this.scene.launch(SCENES.pause);
  }

  /** As `BoardScene#answerSoleTarget`: "manual" means the sheet asks. */
  #answerSoleTarget(state: SessionState): "sent" | "wait" | "hold" | "manual" {
    const choice = state.game?.pendingChoice;
    if (!state.game || !choice || choice.prompt.kind === "mulligan") return "manual";
    if (this.#leaving || soleTargetAnswerHeld(state.gameId)) return "manual";
    const local = !this.#heldChoice(choice);
    if (
      local &&
      soleMandatoryTargetOf(choice, local) !== null &&
      attackTargetNoteOf(state.game, choice, gameDeps()) !== null
    )
      return "manual";
    return this.#soleTarget.sync(
      choice,
      state.version,
      { leaving: false, replay: false, villainPhaseOpen: false, local, knownAnswer: talkedAnswer(choice, local) },
      appSession().store,
    );
  }

  #onState(state: SessionState): void {
    if (!state.game || this.#handedOff || this.#leaving) return;
    // Undo rewinds the engine's choice ids: an answer to a choice asked after the version it went back to is gone.
    if (state.version < this.#version) this.#soleTarget.rewoundTo(state.version);
    this.#version = state.version;
    // Read ahead of Cameo's search, which this screen opens after the mulligan.
    if (state.config) cameoPlansOf(state.game, state.config);

    // A finished game (a concession from Pause) goes straight to Game over, which reads only the session: handed to the
    // Board instead, the Board's own entrance fade swallows its hand-over and leaves the player on a finished table.
    if (state.game.outcome) {
      this.#handedOff = true;
      this.#tracker = trackSetupWalkthrough(this.#tracker, state, state.game, state.perspectiveId, gameDeps());
      appSession().gameLog = this.#tracker.log.log;
      goToScreen(this, SCENES.gameOver);
      return;
    }
    // Setup is over: hand off to the Board.
    if (state.game.step.phase !== "setup") {
      this.#goToBoard();
      return;
    }

    this.#tracker = trackSetupWalkthrough(this.#tracker, state, state.game, state.perspectiveId, gameDeps());
    this.#view = setupWalkthroughViewOf(state.game, this.#tracker.log, gameDeps(), gameCardsById(), (playerId) =>
      handVisibleTo({ room: seatContext()?.room ?? null, watching: false, handsHidden: false }, playerId),
    );
    // Pause's log and a bug report read the table's log: the last game's must not stand in for this one's.
    appSession().gameLog = this.#tracker.log.log;

    const choice = state.game.pendingChoice;
    const isMulligan = choice !== null && choice.prompt.kind === "mulligan";

    if (isMulligan && choice.choiceId !== this.#choiceId) {
      this.#choiceId = choice.choiceId;
      this.#selected = [...initialChoiceSelection(choice)];
      this.#focus = null;
    } else if (!isMulligan) {
      this.#choiceId = null;
    }

    const outcome = this.#answerSoleTarget(state);
    this.#answering = outcome !== "manual";
    // Drawn before the sheet opens, so the dock it docks in is already published.
    this.#draw();
    // Any other decision that opens during setup (a forced trigger while the villain/scheme's own "Setup:" ability
    // resolves) isn't this scene's to answer — the generic sheet handles it, same as the Board does for every other
    // in-game choice (`BoardScene#syncChoiceOverlay`).
    // A decision for another seat's hero is theirs (#881): this device only waits for it.
    if (outcome === "hold") return;
    // (A pick being answered opens no sheet, and closes an earlier one rather than flash a one-option sheet.)
    const openGeneric = outcome === "manual" && choice !== null && !isMulligan && !this.#heldChoice(choice);
    if (openGeneric && !this.#choiceOpen) {
      this.#choiceOpen = true;
      this.scene.launch(SCENES.choice);
    } else if (!openGeneric && this.#choiceOpen) {
      this.#choiceOpen = false;
      this.scene.stop(SCENES.choice);
    }
  }

  #draw(): void {
    const view = this.#view;
    if (!view) return;
    for (const button of this.#buttons) button.destroy();
    this.#buttons = [];
    this.#focusRing?.destroy();
    this.#focusRing = null;
    this.#focusRects.clear();
    this.#hints.reset();
    destroyChildren(this);
    this.#stripMask?.destroy();
    this.#stripMask = null;
    resetHoverCards(this);
    this.#bodyShift = 0;
    this.#bodyRegion = null;
    this.#stripMeasured = false;

    const { width, height } = this.scale.gameSize;
    this.#cardScale = Math.max(1, cardSizeFactor(appSession().settings.cardSize, width, height));
    const otherSeatCount = view.decidingPlayerId ? view.seats.length - 1 : view.seats.length;
    const { pad } = setupMetrics(width, height);
    // Five labels ("Villain & main scheme placed", "Setup cards revealed — N", …) truncate at phone width in one
    // equal-width row — the same problem `view/chip-layout.ts`'s own doc comment found for Title's quick filters —
    // so the checklist wraps exactly the way those chips do, and the pure layout just needs the row count.
    const checklistRows = wrapChipsToRows(
      view.checklist.map((item) => ({ id: item.key, text: item.label, item })),
      width - pad * 2,
    );
    const mulliganHandCount = this.#mulliganHandCount(view);
    const layout = setupWalkthroughLayout({
      width,
      height,
      otherSeatCount,
      seatCount: view.seats.length,
      checklistRows: checklistRows.length,
      hasRevealedCard: view.revealedCard !== null,
      cardScale: this.#cardScale,
      // Only while the mulligan hand is on screen (a docked decision keeps the usual layout and its room).
      ...(mulliganHandCount === null ? {} : { handCount: mulliganHandCount }),
    });

    this.#layout = layout;
    paintDotGrid(this, { x: 0, y: 0, width, height }, "ink", dotGrid.onInk);

    const choice = appSession().store.state.game?.pendingChoice ?? null;
    // A decision beside the setup, not over it: the sheet docks in the right-hand column where there is room.
    const hasDecision = choice !== null && choice.prompt.kind !== "mulligan" && !this.#answering;
    const dock = hasDecision ? setupDecisionDock(layout, height - pad, setupMetrics(width, height).gap) : null;
    // The sheet says which card asks and quotes it, docked or not (#1677).
    if (setChoiceDock(dock, { sourceStrip: true }) && this.#choiceOpen) {
      (this.scene.get(SCENES.choice) as unknown as { refresh?: () => void }).refresh?.();
    }

    // A sheet over the whole screen (no room to dock) would cut through the title: only the bar and its buttons stay.
    const heldDecision = choice !== null && this.#heldChoice(choice);
    this.#drawHeader(
      layout,
      view,
      setupTitleUnderSheet({ decision: hasDecision, held: heldDecision, docked: dock !== null }),
    );
    this.#drawChecklist(layout, checklistRows);

    // A mulligan for another seat's hero is theirs: no controls here, and the screen says who it waits for (#881).
    const waitingFor = choice ? this.#waitingWords(choice) : null;
    this.#waitingLine = waitingFor;
    this.#drawnHeld = choice !== null && this.#heldChoice(choice);
    const mulliganChoice = choice && choice.prompt.kind === "mulligan" && waitingFor === null ? choice : null;
    this.#route = setupWalkthroughFocusOrder({
      optionIds: mulliganChoice ? cardChoiceDisplayOrder(mulliganChoice.options, this.#selected) : [],
      mulligan: mulliganChoice !== null,
      guide: missionGuideNow() !== null,
    });

    if (layout.mode === "allSeats") this.#drawAllSeats(layout, view, mulliganChoice);
    else this.#drawFocusScrolled(layout, view, mulliganChoice);

    // No strip this draw (a rotation to a size where the hand fits, a hidden hand, a decision instead): forget the last
    // one's measurements, so no wheel or pad scrolls a hand that is not there (#1371).
    if (!this.#stripMeasured) this.#hand.release();
    this.#drawFocusRing();
    this.#hover?.onDraw();
  }

  /** The deciding seat's hand size while its mulligan is pending, else null. */
  #mulliganHandCount(view: SetupWalkthroughView): number | null {
    const choice = appSession().store.state.game?.pendingChoice ?? null;
    if (choice === null || choice.prompt.kind !== "mulligan") return null;
    return view.seats.find((seat) => seat.playerId === view.decidingPlayerId)?.handSize ?? null;
  }

  /** Title inline with "Step N of M · …" (fidelity pass): the caption follows the title's own measured width, so it always sits right beside it rather than a fixed far-corner box. */
  #drawHeader(layout: SetupWalkthroughLayout, view: SetupWalkthroughView, underSheet: boolean): void {
    const barG = this.add.graphics();
    barG
      .fillStyle(surface.ink.hex, 1)
      .fillRect(layout.headerBar.x, layout.headerBar.y, layout.headerBar.width, layout.headerBar.height);

    const menu = this.#drawMenuButton();
    // The leftmost header button: the caption keeps left of it.
    const headerButtons = this.#drawGuideButton() ?? menu;
    if (underSheet) return;
    const { titleRow } = layout;
    const title = this.add
      .text(
        titleRow.x,
        titleRow.y + titleRow.height / 2,
        t("setupScreen.title"),
        textStyle(typeRole.screenTitle, surface.paper.hex),
      )
      .setOrigin(0, 0.5);
    if (layout.compactHeader) {
      // Phone landscape's one-line header (#1371): the row is level with the dark mode tab floating at the top centre,
      // so the title keeps left of it and the step caption sits right-aligned past it.
      const tab = floatingThemeSlot({ width: this.scale.gameSize.width });
      const titleSize = Math.min(typeRole.screenTitle.size, Math.round(titleRow.height * 0.95));
      fitText(title, Math.min(titleRow.width * 0.62, tab.x - 12 - titleRow.x), titleSize);
      const captionLeft = Math.max(titleRow.x + title.width, tab.x + tab.width) + 12;
      const captionRight = Math.min(titleRow.x + titleRow.width, headerButtons.x - 12);
      if (captionRight - captionLeft > 40) {
        const caption = this.add
          .text(
            captionRight,
            titleRow.y + titleRow.height / 2,
            view.stepLabel,
            textStyle(STEP_CAPTION_TYPE, surface.paper.hex, ink.secondary),
          )
          .setOrigin(1, 0.5);
        fitText(caption, captionRight - captionLeft, STEP_CAPTION_TYPE.size);
      }
      return;
    }
    fitText(title, titleRow.width * 0.62, typeRole.screenTitle.size);

    const captionX = titleRow.x + title.width + 16;
    const captionWidth = titleRow.x + titleRow.width - captionX;
    if (captionWidth > 40) {
      const caption = this.add
        .text(
          captionX,
          titleRow.y + titleRow.height / 2,
          view.stepLabel,
          textStyle(STEP_CAPTION_TYPE, surface.paper.hex, ink.secondary),
        )
        .setOrigin(0, 0.5);
      fitText(caption, captionWidth, STEP_CAPTION_TYPE.size);
    }
  }

  /**
   * MENU, top right, clear of the dark mode tab at the top centre, with room beside it for a second small button. The
   * choice sheet leaves it uncovered (`setSheetKeepClear`), so it is in reach with a decision up.
   */
  #drawMenuButton(): Rect {
    const { width, height } = this.scale.gameSize;
    const { rect, hit: press } = setupHeaderButton(width, height, 0);
    const button = new McButton(this, {
      kind: "onInk",
      label: t("board.menu"),
      type: typeRole.label,
      rect,
      hit: press,
      onClick: () => this.#openPause(),
    });
    this.#buttons.push(button);
    this.#focusRects.set("menu", rect);
    this.#hints.button(button, ["pause"], "ink", { when: () => this.#focus !== "menu" });
    this.#hints.button(button, ["activate"], "ink", { when: () => this.#focus === "menu" });
    setSheetKeepClear(press);
    return rect;
  }

  /** A Bangers section label with a rule running to the column's own right edge (D06's "YOUR OPENING HAND — …"/"OTHER SEATS"). */
  #sectionHeader(x: number, y: number, width: number, text: string): void {
    const title = this.add.text(x, y, text, textStyle(SECTION_HEADER_TYPE, surface.paper.hex)).setOrigin(0, 0.5);
    fitText(title, width * 0.7, SECTION_HEADER_TYPE.size);
    const ruleX = x + title.width + 12;
    if (ruleX < x + width) {
      const rule = this.add.graphics();
      rule.fillStyle(surface.paper.hex, 0.3).fillRect(ruleX, y, x + width - ruleX, 1);
    }
  }

  /** `rows` is `wrapChipsToRows`' own split of the checklist's five labels, at the actual viewport width (`#draw`) — a narrow phone gets two rows instead of five truncated chips. */
  #drawChecklist(
    layout: SetupWalkthroughLayout,
    rows: readonly (readonly {
      readonly id: string;
      readonly text: string;
      readonly item: { readonly state: "done" | "current" | "pending"; readonly label: string };
    }[])[],
  ): void {
    // Phone landscape drops the strip (#1371): the step caption in the header says the same thing in one line.
    if (layout.checklist.height <= 0) return;
    rows.forEach((row, rowIndex) => {
      const rowY = layout.checklist.y + rowIndex * (CHECKLIST_HEIGHT + 6);
      const cellWidth = (layout.checklist.width - (row.length - 1) * 8) / row.length;
      row.forEach((cell, index) => {
        const item = cell.item;
        const rect: Rect = {
          x: layout.checklist.x + index * (cellWidth + 8),
          y: rowY,
          width: cellWidth,
          height: CHECKLIST_HEIGHT,
        };
        const skin = CHIP_SKIN[item.state];
        const g = this.add.graphics();
        g.fillStyle(skin.fill, skin.fillAlpha).fillRect(rect.x, rect.y, rect.width, rect.height);
        g.lineStyle(2, skin.stroke, skin.strokeAlpha).strokeRect(
          rect.x + 1,
          rect.y + 1,
          rect.width - 2,
          rect.height - 2,
        );
        const prefix = item.state === "done" ? "✓ " : item.state === "current" ? "▸ " : "";
        const text = this.add
          .text(rect.x + 10, rect.y + rect.height / 2, `${prefix}${item.label}`, {
            ...textStyle(CHIP_TYPE, skin.text, skin.textAlpha),
            fontStyle: "800",
          })
          .setOrigin(0, 0.5);
        fitText(text, rect.width - 18, CHIP_TYPE.size);
      });
    });
  }

  /** Phone/tablet-portrait/desktop: the deciding seat's own hand, other seats collapsed, a sidebar (folded on phone). */
  /**
   * `#drawFocus`, inside a vertical scroll region when enlarged cards make the body taller than its viewport (the
   * region translates what was drawn; nothing is cut off, it scrolls). The opening-hand strip's own clip moves with it.
   */
  #drawFocusScrolled(
    layout: SetupWalkthroughLayout,
    view: SetupWalkthroughView,
    mulliganChoice: PendingChoice | null,
  ): void {
    const body = layout.body;
    if (!body || body.contentHeight <= body.viewport.height + 0.5) {
      this.#bodyScroll.reset();
      this.#drawFocus(layout, view, mulliganChoice);
      return;
    }
    const heights = [body.contentHeight];
    /** Over the part of a scrolling hand strip the body shows. */
    const overStrip = (x: number, y: number): boolean => {
      if (!this.#hand.canScroll) return false;
      const hand = layout.handRow;
      const top = Math.max(hand.y - this.#bodyScroll.offsetPx, body.viewport.y);
      const bottom = Math.min(hand.y - this.#bodyScroll.offsetPx + hand.height, body.viewport.y + body.viewport.height);
      return x >= hand.x && x <= hand.x + hand.width && y >= top && y <= bottom;
    };
    const region = new McScrollRegion(this, {
      rect: body.viewport,
      heights,
      scroll: this.#bodyScroll,
      onScroll: (offset) => this.#stripMask?.setY(-offset),
      // Over a scrolling hand strip the body takes only vertical gestures (#1371): a sideways wheel is the strip's
      // (`#onHandWheel`), and a press is locked to the axis it shows (`lockAxisAt` below).
      enabled: () => {
        const pointer = this.input.activePointer;
        if (!overStrip(pointer.x, pointer.y)) return true;
        return !(pointer.event instanceof WheelEvent) || isVerticalWheel(pointer.event);
      },
      // A press on the strip waits until it shows its axis: up/down is the body's, sideways the strip's.
      lockAxisAt: (x, y) => overStrip(x, y),
    });
    this.#bodyRegion = region;
    const before = this.children.list.length;
    // A phone's commit row is pinned under the body, so it is drawn after the region, outside its clip.
    this.#bodyShift = 1;
    this.#drawFocus(layout, view, mulliganChoice, !layout.commitSticky);
    const drawn = this.children.list.slice(before);
    region.content.add(drawn);
    this.#stripMask?.setY(-this.#bodyScroll.offsetPx);
    region.refresh();
    const decider = view.seats.find((seat) => seat.playerId === view.decidingPlayerId) ?? null;
    if (layout.commitSticky && decider && mulliganChoice)
      this.#drawCommit(layout.commitRow, decider, mulliganChoice, true);
  }

  #drawFocus(
    layout: SetupWalkthroughLayout,
    view: SetupWalkthroughView,
    mulliganChoice: PendingChoice | null,
    withCommit = true,
  ): void {
    const decider = view.seats.find((seat) => seat.playerId === view.decidingPlayerId) ?? null;
    const others = view.seats.filter((seat) => seat.playerId !== view.decidingPlayerId);

    if (decider && mulliganChoice) {
      this.#sectionHeader(
        layout.handLabel.x,
        layout.handLabel.y + layout.handLabel.height / 2,
        layout.handLabel.width,
        t("setupScreen.handHeader", { name: decider.name }),
      );
      this.#drawOpeningHand(layout.handRow, decider);
      if (withCommit) this.#drawCommit(layout.commitRow, decider, mulliganChoice, layout.commitSticky);
    } else {
      this.#sectionHeader(
        layout.handLabel.x,
        layout.handLabel.y + layout.handLabel.height / 2,
        layout.handLabel.width,
        t("setupScreen.openingHands"),
      );
      const waiting =
        this.#waitingLine ??
        (this.#answering ? "" : t(view.handsDealt ? "setupScreen.waitingDecision" : "setupScreen.waitingDeal"));
      this.add
        .text(layout.handRow.x, layout.handRow.y, waiting, textStyle(typeRole.body, surface.paper.hex, ink.secondary))
        .setWordWrapWidth(layout.handRow.width);
      // The seat that is deciding is another person's: its hand shows as backs and a count (#887).
      if (decider?.handHidden && decider.handSize > 0) {
        const below = layout.handRow.y + 28;
        this.#drawBacks(
          { ...layout.handRow, y: below, height: Math.max(0, layout.handRow.y + layout.handRow.height - below) },
          decider.handSize,
        );
      }
    }

    // A solo game has no other seats, and a header over nothing reads as a bug.
    if (others.length > 0) {
      this.#sectionHeader(
        layout.otherSeatsLabel.x,
        layout.otherSeatsLabel.y + layout.otherSeatsLabel.height / 2,
        layout.otherSeatsLabel.width,
        // With nobody mulliganing, every seat is listed, this device's own among them.
        t(decider ? "setupScreen.otherSeats" : "setupScreen.seats"),
      );
    }
    others.forEach((seat, index) => {
      const rect = layout.otherSeats[index];
      if (rect) this.#drawOtherSeatCard(rect, seat);
    });

    if (layout.revealedPanel) this.#drawRevealedCard(layout.revealedPanel, view);
    if (layout.logPanel) this.#drawSetupLog(layout.logPanel, view.setupLog);
  }

  /** Tablet landscape (L05): one column per seat, every hand visible at once. */
  #drawAllSeats(
    layout: SetupWalkthroughLayout,
    view: SetupWalkthroughView,
    mulliganChoice: PendingChoice | null,
  ): void {
    view.seats.forEach((seat, index) => {
      const column = layout.seatColumns[index];
      if (column) this.#drawSeatColumn(column, seat, seat.playerId === view.decidingPlayerId);
    });

    const decider = view.seats.find((seat) => seat.playerId === view.decidingPlayerId) ?? null;
    if (layout.footerNote) {
      const kept = view.seats.filter((seat) => seat.state === "kept" || seat.state === "mulliganed").length;
      const note = decider
        ? tPlural("setupScreen.footer.kept", kept, { name: decider.name })
        : t(view.handsDealt ? "setupScreen.footer.allAnswered" : "setupScreen.waitingDeal");
      this.add
        .text(
          layout.footerNote.x,
          layout.footerNote.y + layout.footerNote.height / 2,
          note,
          textStyle(typeRole.body, surface.paper.hex, ink.secondary),
        )
        .setOrigin(0, 0.5)
        .setWordWrapWidth(layout.footerNote.width);
    }
    if (layout.footerCommit && decider && mulliganChoice)
      this.#drawCommit(layout.footerCommit, decider, mulliganChoice, false);
  }

  #drawSeatColumn(rect: Rect, seat: SetupSeatStatus, isDeciding: boolean): void {
    const g = this.add.graphics();
    paintPanel(g, rect, "card", isDeciding ? "selected" : "rest");

    let y = rect.y + 8;
    const nameColor = isDeciding ? accent.heroRed.hex : surface.ink.hex;
    this.add.text(rect.x + 8, y, seat.name, textStyle(typeRole.rowTitle, nameColor));
    y += 18;
    label(this, rect.x + 8, y, seat.statusLabel.toUpperCase(), typeRole.label, surface.ink.hex, ink.label);
    y += 20;

    if (seat.handHidden) {
      this.add.text(
        rect.x + 8,
        y,
        t("hand.hidden", { count: seat.handSize }),
        textStyle(typeRole.body, surface.ink.hex),
      );
      return;
    }
    // The hand as card pictures, in as many rows as make them largest (issue #1265: an Android tablet held sideways
    // only ever saw name-and-cost rows here). The deciding seat's cards toggle exactly as the focus layout's do.
    const handRect: Rect = { x: rect.x + 8, y, width: rect.width - 16, height: rect.y + rect.height - 8 - y };
    const grid = seatHandGrid(handRect, seat.hand.length);
    if (grid.length === seat.hand.length && (grid[0]?.width ?? 0) >= MIN_SEAT_CARD_WIDTH) {
      seat.hand.forEach((card, index) => {
        const slot = grid[index]!;
        if (isDeciding) {
          this.#drawMulliganCard(slot, card);
          return;
        }
        noteHoverCard(this, card.instanceId, slot);
        const cardG = this.add.graphics();
        paintCardPanel(cardG, slot, "rest");
        const inner: Rect = { x: slot.x + 3, y: slot.y + 3, width: slot.width - 6, height: slot.height - 6 };
        if (!drawArt(this, this.#art.request(this, card.art), inner, { fit: "contain" })) {
          this.add
            .text(
              inner.x + inner.width / 2,
              inner.y + inner.height / 2,
              card.name,
              textStyle(typeRole.label, surface.ink.hex),
            )
            .setOrigin(0.5)
            .setWordWrapWidth(inner.width - 4)
            .setMaxLines(3);
        }
        addTapTarget(this, slot, {
          onTap: () => this.#inspectInstance(card.instanceId),
          onInspect: () => this.#inspectInstance(card.instanceId),
        });
      });
      return;
    }
    const rowHeight = 32;
    seat.hand.forEach((card, index) => {
      const rowY = y + index * (rowHeight + 4);
      if (rowY + rowHeight > rect.y + rect.height) return;
      const picked = isDeciding && this.#selected.includes(card.instanceId);
      const rowRect: Rect = { x: rect.x + 6, y: rowY, width: rect.width - 12, height: rowHeight };
      if (picked) {
        const wash = this.add.graphics();
        wash.fillStyle(accent.heroRed.hex, 0.15).fillRect(rowRect.x, rowRect.y, rowRect.width, rowRect.height);
      }
      const costText = card.cost !== null ? String(card.cost) : "–";
      this.add
        .text(rowRect.x + 4, rowRect.y + rowRect.height / 2, costText, textStyle(typeRole.statSmall, surface.ink.hex))
        .setOrigin(0, 0.5);
      const nameText = this.add
        .text(rowRect.x + 26, rowRect.y + rowRect.height / 2, card.name, textStyle(typeRole.body, surface.ink.hex))
        .setOrigin(0, 0.5)
        .setMaxLines(1);
      fitText(nameText, rowRect.width - (picked ? 60 : 30), typeRole.body.size);
      if (picked) {
        label(
          this,
          rowRect.x + rowRect.width - 4,
          rowRect.y + rowRect.height / 2,
          t("setupScreen.swap"),
          typeRole.label,
          accent.heroRed.hex,
          1,
        ).setOrigin(1, 0.5);
      }
      if (isDeciding) {
        this.#focusRects.set(`option:${card.instanceId}`, rowRect);
        addTapTarget(this, rowRect, {
          onTap: () => this.#toggle(card.instanceId),
          onInspect: () => this.#inspect(card.instanceId, picked),
        });
      }
    });
  }

  /** A hand that is not this device's to read: card backs and their count, nothing to hover, tap or inspect (#887). */
  #drawBacks(rect: Rect, count: number): void {
    const key = this.#art.request(this, CARD_BACKS.player);
    for (const slot of cardRow(rect, count, { maxHeight: rect.height })) {
      const g = this.add.graphics();
      fillCardShape(g.fillStyle(surface.ink.hex, 1), slot, 1);
      fillCardShape(g.fillStyle(surface.parchment.hex, 1), slot);
      drawArt(this, key, slot, { fit: "cover" });
      strokeCardShape(g.lineStyle(1, surface.paper.hex, 0.9), slot, 0.5);
    }
  }

  /**
   * A single row for as many cards as read legibly at this width. Where they wouldn't — a five- or six-card hand in
   * a phone's ~360px column — the hand becomes a sideways-scrolling strip of full-height cards instead
   * (`view/opening-hand-layout.ts` decides which, and lays out both). The strip replaced the P13 two-row grid after
   * a Pixel 9 Pro XL report (2026-09-19): halving each card's height to fit two rows made the cards "nearly
   * impossible to see", and a card's height is what its text reads by. Nothing changes at tablet-landscape/desktop
   * widths, where a single row already reads fine (`ScreensDesktop_05-06`).
   *
   * The strip is clipped to its own viewport (a masked container, the same `ui/rex.ts` mask `McScrollRegion` uses,
   * everything drawn eagerly then reparented — `TableSetupScene#captureInto`'s trick), drags sideways on any card
   * (`addTapTarget`'s `onDrag`, exactly the Board's tabbed hand), takes a wheel/trackpad gesture (`create`), and
   * carries a thin indicator under it so the player can see there is more hand to the right.
   */
  #drawOpeningHand(rect: Rect, decider: SetupSeatStatus): void {
    if (decider.handHidden) {
      this.#drawBacks(rect, decider.handSize);
      return;
    }
    const layout = openingHandLayout(rect, decider.hand.length, this.#cardScale > 1);
    if (layout.mode === "row") {
      decider.hand.forEach((card, index) => {
        const slot = layout.slots[index];
        if (slot) this.#drawMulliganCard(slot, card);
      });
      return;
    }

    this.#hand.measure(layout.viewport, layout.viewport.x + layout.contentWidth);
    this.#stripMeasured = true;
    const scrollX = this.#hand.scrollX;
    // One press scrolls one way (#1371): the body locks a press on the strip to its axis (`lockAxisAt`, the same rule
    // as the card's own hold gesture), so a press the body took as vertical never also slides the strip.
    const ownsPress = (): boolean => this.#bodyRegion?.dragAxis !== "y";
    // The cards scrolled out of the strip are masked, not gone: without a clip a hidden card past the strip's right
    // edge took presses meant for the other seats beside it, and one scrolled up under the header took a press there
    // (#1371). Read at each press, so it follows the body's scroll without a redraw.
    const stripRect = layout.viewport;
    const clip: Rect = {
      x: stripRect.x,
      width: stripRect.width,
      get y(): number {
        return visibleBand().top;
      },
      get height(): number {
        const band = visibleBand();
        return Math.max(0, band.bottom - band.top);
      },
    };
    const visibleBand = (): { top: number; bottom: number } => {
      const shift = this.#bodyShift > 0 ? this.#bodyScroll.offsetPx : 0;
      const body = this.#bodyShift > 0 ? this.#layout?.body?.viewport : undefined;
      const top = stripRect.y - shift;
      const bottom = top + stripRect.height;
      return body ? { top: Math.max(top, body.y), bottom: Math.min(bottom, body.y + body.height) } : { top, bottom };
    };
    const onDrag: RowDrag = {
      onDrag: (deltaX) => {
        if (ownsPress()) this.#hand.drag.onDrag(deltaX);
      },
      onDragEnd: (velocity) => {
        if (ownsPress()) this.#hand.drag.onDragEnd(velocity);
      },
    };

    const strip = this.add.container(0, 0);
    const mask = this.make.graphics({}, false);
    mask
      .fillStyle(0xffffff)
      .fillRect(layout.viewport.x, layout.viewport.y, layout.viewport.width, layout.viewport.height);
    this.#stripMask = mask;
    setMask(strip, mask, "world");

    const before = this.children.list.length;
    decider.hand.forEach((card, index) => {
      const slot = layout.slots[index];
      if (slot) this.#drawMulliganCard({ ...slot, x: slot.x - scrollX }, card, onDrag, clip);
    });
    const drawn = this.children.list.slice(before);
    if (drawn.length > 0) strip.add(drawn);

    const thumb = openingHandThumb(layout, scrollX);
    if (layout.indicator && thumb) {
      const track = this.add.graphics();
      track
        .fillStyle(surface.paperOnInk.hex, 0.15)
        .fillRect(layout.indicator.x, layout.indicator.y, layout.indicator.width, layout.indicator.height);
      track.fillStyle(surface.paperOnInk.hex, 0.7).fillRect(thumb.x, thumb.y, thumb.width, thumb.height);
    }
  }

  /**
   * A card marked for mulligan gets a dim wash under its art, a red outline (`paintPanel`'s own "selected" skin
   * already draws that), and a red "MULLIGAN" tag near the bottom — D06's "DOWNTIME" card. `onDrag` is given only
   * inside the scrolling strip, where a sideways drag on a card scrolls the hand instead of toggling the card.
   */
  #drawMulliganCard(slot: Rect, card: HandCardView, drag?: RowDrag, clip?: Rect): void {
    const picked = this.#selected.includes(card.instanceId);
    this.#focusRects.set(`option:${card.instanceId}`, slot);
    noteHoverCard(this, card.instanceId, slot);

    const g = this.add.graphics();
    paintCardPanel(g, slot, picked ? "selected" : "rest");
    const inner: Rect = { x: slot.x + 3, y: slot.y + 3, width: slot.width - 6, height: slot.height - 6 };
    const key = this.#art.request(this, card.art);
    const drawn = drawArt(this, key, inner, { fit: "contain" });
    if (!drawn) {
      this.add
        .text(
          inner.x + inner.width / 2,
          inner.y + inner.height / 2,
          card.name,
          textStyle(typeRole.rowTitle, surface.ink.hex),
        )
        .setOrigin(0.5)
        .setWordWrapWidth(inner.width - 8)
        .setMaxLines(3);
    }
    if (picked) {
      // The dim wash: this card leaves the hand, so its art reads as already half-gone.
      const dim = this.add.graphics();
      dim.fillStyle(surface.ink.hex, 0.55).fillRect(inner.x, inner.y, inner.width, inner.height);

      const tagWidth = Math.min(inner.width - 8, 96);
      const tagHeight = 20;
      const band: Rect = {
        x: inner.x + (inner.width - tagWidth) / 2,
        y: inner.y + inner.height - tagHeight - 6,
        width: tagWidth,
        height: tagHeight,
      };
      const bandG = this.add.graphics();
      bandG.fillStyle(accent.heroRed.hex, 1).fillRect(band.x, band.y, band.width, band.height);
      const tagText = this.add
        .text(
          band.x + band.width / 2,
          band.y + band.height / 2,
          t("setupScreen.mulliganTag"),
          textStyle(typeRole.label, surface.paper.hex),
        )
        .setOrigin(0.5);
      fitText(tagText, band.width - 6, typeRole.label.size);
    }

    addTapTarget(this, slot, {
      onTap: () => this.#toggle(card.instanceId),
      onInspect: () => this.#inspect(card.instanceId, picked),
      onDrag: drag?.onDrag,
      onDragEnd: drag?.onDragEnd,
      clip,
      // Stable across the redraw every scrolled pixel causes, so a press that began on this card is still a tap
      // on it when it ends (`ui/hold-target.ts`'s own doc comment).
      key: card.instanceId as unknown as string,
    });
  }

  /** A compact seat card: a colored monogram square, the seat's name, its status, and a row of facedown hand slots (dashed red for however many were just redrawn). */
  #drawOtherSeatCard(rect: Rect, seat: SetupSeatStatus, index = 0): void {
    const g = this.add.graphics();
    paintPanel(g, rect, "onInk", "rest");

    const monoSize = Math.min(28, rect.height - 16);
    const monoRect: Rect = { x: rect.x + 8, y: rect.y + 8, width: monoSize, height: monoSize };
    const monoColor = MONOGRAM_PALETTE[Math.abs(hashOf(seat.playerId as unknown as string)) % MONOGRAM_PALETTE.length]!;
    const monoG = this.add.graphics();
    monoG.fillStyle(monoColor, 1).fillRect(monoRect.x, monoRect.y, monoRect.width, monoRect.height);
    monoG.lineStyle(1.5, surface.ink.hex, 1).strokeRect(monoRect.x, monoRect.y, monoRect.width, monoRect.height);
    this.add
      .text(
        monoRect.x + monoRect.width / 2,
        monoRect.y + monoRect.height / 2,
        initialsOf(seat.name),
        textStyle({ ...typeRole.rowTitle, size: 11 }, surface.paper.hex),
      )
      .setOrigin(0.5);

    const textLeft = monoRect.x + monoRect.width + 8;
    this.add.text(textLeft, rect.y + 8, seat.name, textStyle(typeRole.rowTitle, surface.paper.hex)).setMaxLines(1);
    label(
      this,
      textLeft,
      rect.y + 8 + 16,
      seat.statusLabel.toUpperCase(),
      typeRole.label,
      surface.paper.hex,
      seat.state === "waiting" ? ink.secondary : 1,
    );

    const scale = rect.height > 96 ? this.#cardScale : 1;
    const slotsTop = monoRect.y + monoRect.height + 10;
    const count = Math.max(0, seat.handSize);
    const gap = 3;
    const available = rect.width - 16;
    const slotWidth =
      count > 0
        ? Math.max(9, Math.min(OTHER_SEAT_SLOT_WIDTH * scale, (available - gap * (count - 1)) / count))
        : OTHER_SEAT_SLOT_WIDTH * scale;
    const slotHeight = Math.min(OTHER_SEAT_SLOT_HEIGHT * scale, rect.y + rect.height - slotsTop - 4);
    if (slotHeight > 8) {
      const redrawn = seat.state === "mulliganed" ? (seat.mulliganedCount ?? 0) : 0;
      for (let i = 0; i < count; i++) {
        const sx = rect.x + 8 + i * (slotWidth + gap);
        const isRedrawn = i >= count - redrawn;
        const slotRect: Rect = { x: sx, y: slotsTop, width: slotWidth, height: slotHeight };
        if (isRedrawn) {
          dashedRect(this.add.graphics(), slotRect, 1.5);
          this.add
            .graphics()
            .lineStyle(1.5, accent.heroRed.hex, 1)
            .strokeRect(slotRect.x, slotRect.y, slotRect.width, slotRect.height);
        } else {
          const slotG = this.add.graphics();
          slotG.fillStyle(surface.void.hex, 1).fillRect(slotRect.x, slotRect.y, slotRect.width, slotRect.height);
          slotG
            .lineStyle(1, surface.paper.hex, 0.3)
            .strokeRect(slotRect.x, slotRect.y, slotRect.width, slotRect.height);
        }
      }
    }
    void index;
  }

  #drawRevealedCard(rect: Rect, view: SetupWalkthroughView): void {
    const g = this.add.graphics();
    paintPanel(g, rect, "card", "rest");
    label(this, rect.x + 10, rect.y + 8, t("setupScreen.revealedCaption"), typeRole.label, accent.heroRed.hex, 1);

    if (!view.revealedCard) {
      this.add
        .text(
          rect.x + 10,
          rect.y + 8 + 16,
          t("setupScreen.noneRevealed"),
          textStyle(typeRole.body, surface.ink.hex, ink.secondary),
        )
        .setWordWrapWidth(rect.width - 20);
      return;
    }
    const card = view.revealedCard;
    noteHoverCard(this, card.instanceId, rect);
    const nameY = rect.y + 8 + 16;
    const name = this.add.text(rect.x + 10, nameY, card.name, textStyle(typeRole.barTitle, surface.ink.hex));
    fitText(name, rect.width - 20, typeRole.barTitle.size);
    let y = nameY + name.height + 4;
    const artHeight = Math.min((rect.y + rect.height - y) * 0.5, 90 * this.#cardScale);
    if (artHeight > 30) {
      const artRect: Rect = { x: rect.x + 10, y, width: rect.width - 20, height: artHeight };
      const key = this.#art.request(this, card.art);
      if (!drawArt(this, key, artRect, { fit: "contain" })) {
        const ground = this.add.graphics();
        fillCardShape(ground.fillStyle(surface.parchment.hex, 1), artRect);
      }
      y = artRect.y + artRect.height + 6;
    }
    const rulesHeight = Math.max(0, rect.y + rect.height - y - 8);
    if (rulesHeight > 14) {
      this.add
        .text(rect.x + 10, y, card.rulesText, textStyle(typeRole.body, surface.ink.hex, ink.secondary))
        .setWordWrapWidth(rect.width - 20)
        .setMaxLines(Math.max(1, Math.floor(rulesHeight / 15)));
    }
    addTapTarget(this, rect, {
      onTap: () => this.#inspectInstance(card.instanceId),
      onInspect: () => this.#inspectInstance(card.instanceId),
    });
  }

  /** "SETUP LOG": an ink panel with a light outline and paper-toned lines — never `LogPanel`'s parchment rail, which is built for the Board's own paper-toned frame. */
  #drawSetupLog(rect: Rect, lines: readonly LogLine[]): void {
    const g = this.add.graphics();
    g.lineStyle(1, surface.paper.hex, 0.25).strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1);
    const header = this.add.text(
      rect.x + 10,
      rect.y + 8,
      t("setupScreen.log"),
      textStyle(typeRole.barTitle, surface.paper.hex),
    );
    fitText(header, rect.width - 20, typeRole.barTitle.size);

    const top = rect.y + 8 + header.height + 6;
    const bottom = rect.y + rect.height - 8;
    const lineGap = 6;
    let y = top;
    let shown = 0;
    for (const line of lines) {
      const text = this.add
        .text(rect.x + 10, y, line.text, textStyle(typeRole.body, surface.paper.hex, ink.secondary))
        .setWordWrapWidth(rect.width - 20);
      if (y + text.height > bottom) {
        text.destroy();
        break;
      }
      y += text.height + lineGap;
      shown += 1;
    }
    const hidden = lines.length - shown;
    if (hidden > 0 && y < bottom) {
      label(
        this,
        rect.x + 10,
        y,
        t("setupScreen.more", { count: hidden }),
        typeRole.label,
        surface.paper.hex,
        ink.meta,
      );
    }
  }

  /** "Mulligan N" / "Keep all N" — compact controls, not two column-spanning slabs, plus the mulligan rule's own helper text beside them where there's room (D06). Phone (P13) swaps the order: "Keep all" left, "Mulligan" right, since that's what the phone tile itself draws. */
  #drawCommit(rect: Rect, decider: SetupSeatStatus, choice: PendingChoice, phoneOrder: boolean): void {
    const canCommit = canConfirmChoice(choice, this.#selected.length);
    const mulliganLabel =
      this.#selected.length > 0
        ? t("setupScreen.mulliganCount", { count: this.#selected.length })
        : t("setupScreen.mulligan");
    const keepLabel = t("setupScreen.keepAll", { count: decider.handSize });

    if (this.#refusal) {
      this.add
        .text(
          rect.x,
          rect.y - 6,
          t("setupScreen.notAccepted", { reason: this.#refusal }),
          textStyle(typeRole.body, surface.paper.hex, 1),
        )
        .setOrigin(0, 1)
        .setWordWrapWidth(rect.width);
    }

    const mulliganWidth = Math.min(200, rect.width * 0.4);
    const keepWidth = Math.min(150, rect.width * 0.32);
    const gap = 12;

    const mulliganRect: Rect = phoneOrder
      ? { x: rect.x + keepWidth + gap, y: rect.y, width: mulliganWidth, height: rect.height }
      : { x: rect.x, y: rect.y, width: mulliganWidth, height: rect.height };
    const keepRect: Rect = phoneOrder
      ? { x: rect.x, y: rect.y, width: keepWidth, height: rect.height }
      : { x: rect.x + mulliganWidth + gap, y: rect.y, width: keepWidth, height: rect.height };

    this.#buttons.push(
      new McButton(this, {
        kind: "primary",
        label: mulliganLabel,
        type: typeRole.barTitle,
        rect: mulliganRect,
        enabled: canCommit && this.#selected.length > 0,
        reason: t("setupScreen.chooseOne"),
        onClick: () => void this.#confirm(),
      }),
    );
    this.#focusRects.set("confirm", mulliganRect);
    // A presses it while it has the ring (a glyph only then: A on a card selects, so it must not promise Mulligan).
    this.#hints.button(this.#buttons.at(-1)!, ["activate"], "ink", { when: () => this.#focus === "confirm" });

    this.#buttons.push(
      new McButton(this, {
        kind: "quiet",
        label: keepLabel,
        type: typeRole.barTitle,
        rect: keepRect,
        onClick: () => {
          this.#selected = [];
          void this.#confirm();
        },
      }),
    );
    this.#focusRects.set("decline", keepRect);
    this.#hints.button(this.#buttons.at(-1)!, ["activate"], "paper", { when: () => this.#focus === "decline" });

    if (!phoneOrder) {
      const noteX = rect.x + mulliganWidth + gap + keepWidth + 16;
      const noteWidth = rect.x + rect.width - noteX;
      if (noteWidth > 100) {
        this.add
          .text(
            noteX,
            rect.y + rect.height / 2,
            // RRG v1.8 Appendix II step 15: the discards are not shuffled back in at this time (issue #1270).
            t("setup.mulliganNote"),
            textStyle(typeRole.body, surface.paper.hex, ink.secondary),
          )
          .setOrigin(0, 0.5)
          .setWordWrapWidth(noteWidth);
      }
    }
  }

  #toggle(instanceId: InstanceId): void {
    const choice = appSession().store.state.game?.pendingChoice;
    if (!choice || choice.prompt.kind !== "mulligan") return;
    const id = instanceId as unknown as string;
    const at = this.#selected.indexOf(id);
    if (at >= 0) this.#selected = this.#selected.filter((selectedId) => selectedId !== id);
    else if (this.#selected.length < choice.maxSelections) this.#selected = [...this.#selected, id];
    this.#draw();
  }

  #inspect(instanceId: InstanceId, picked: boolean): void {
    this.scene.launch(SCENES.inspect, {
      instanceId,
      choice: {
        optionId: instanceId as unknown as string,
        label: t(picked ? "setupScreen.deselect" : "setupScreen.select"),
      },
    });
  }

  #inspectInstance(instanceId: InstanceId): void {
    this.scene.launch(SCENES.inspect, { instanceId });
  }

  /** True from a commit until the pending choice changes: a double press must not resolve twice. */
  #resolving = false;
  /** Why the last answer was refused, shown beside the mulligan controls until the next try. */
  #refusal: string | null = null;

  async #confirm(): Promise<void> {
    // (The board is on its way up: what is still on screen is no longer this device's to answer.)
    if (this.#resolving || this.#handedOff || this.#leaving) return;
    this.#resolving = true;
    this.#refusal = null;
    try {
      const accepted = await appSession().store.resolveChoice(this.#selected);
      // A refused answer (a seat's proposal the host turned down) says why on the screen, never a silent re-ask.
      this.#refusal = accepted ? null : (appSession().store.state.error ?? t("setupScreen.notAcceptedFallback"));
      if (!accepted && this.sys.isActive()) this.#draw();
    } finally {
      this.#resolving = false;
    }
  }

  #onIntent(intent: GamepadIntent): void {
    const pending = appSession().store.state.game?.pendingChoice;
    // The mulligan's controls are on the route only while it is this device's to answer; MENU always is.
    const choice = pending?.prompt.kind === "mulligan" && this.#route.includes("confirm") ? pending : null;
    switch (intent) {
      case "next":
      case "previous":
      case "up":
      case "down":
      case "left":
      case "right": {
        const direction = directionOf(intent);
        const down = direction === "down" ? commitStepDown(this.#focus, (key) => this.#focusRects.get(key)) : null;
        const up = direction === "up" ? commitStepUp(this.#focus, this.#cameFrom, this.#route) : null;
        if (down) {
          // The commit row sits under only the leftmost cards: Down from any card reaches the nearer button.
          this.#cameFrom = this.#focus;
          this.#focus = down;
        } else if (up) {
          this.#focus = up;
        } else if (direction) {
          // The arrows and the D-pad: the nearest card or button that way (issue #206).
          this.#focus = spatialStep(this.#route, (key) => this.#focusRects.get(key), this.#focus, direction);
        } else {
          const at = this.#route.indexOf(this.#focus ?? "");
          const next = stepFocus(this.#route, at, intent === "next" ? 1 : -1);
          this.#focus = next >= 0 ? (this.#route[next] ?? null) : null;
        }
        // A card off the edge of the hand strip comes on screen before it is ringed (a redraw, which re-registers
        // every focus rect at the new offset); the ring is drawn either way.
        const focused = this.#focus ? this.#focusRects.get(this.#focus) : undefined;
        if (focused && this.#focus?.startsWith("option:")) this.#hand.scrollIntoView(focused);
        this.#drawFocusRing();
        // A held Y follows the step: the popover re-reads which card has focus.
        if (this.#hover?.pinned) this.#hover.onDraw();
        break;
      }
      case "activate":
        if (this.#focus === "menu") this.#openPause();
        else if (this.#focus === "guide") this.#openGuide();
        else if (choice) this.#activate(choice);
        break;
      case "inspect":
        if (this.#focus?.startsWith("option:")) {
          const instanceId = this.#focus.slice("option:".length) as InstanceId;
          this.#inspect(instanceId, this.#selected.includes(this.#focus.slice("option:".length)));
        }
        break;
      case "pause":
        this.#openPause();
        break;
      case "cancel":
        // Escape / B drops the ring first; with nothing focused it is the keyboard and pad way to Pause, as on the table.
        if (this.#focus === null) this.#openPause();
        else {
          this.#focus = null;
          this.#drawFocusRing();
        }
        break;
    }
  }

  #activate(choice: PendingChoice): void {
    const focus = this.#focus;
    if (!focus) return;
    if (focus.startsWith("option:")) {
      this.#toggle(focus.slice("option:".length) as InstanceId);
      return;
    }
    if (focus === "decline") {
      this.#selected = [];
      void this.#confirm();
      return;
    }
    if (focus === "confirm" && canConfirmChoice(choice, this.#selected.length) && this.#selected.length > 0)
      void this.#confirm();
  }

  /** Hold Y: the focused card enlarged beside it, following the focus while held; release closes it. */
  #setZoom(zooming: boolean): void {
    if (!zooming) {
      this.#hover?.unpin();
      return;
    }
    this.#hover?.pin(() => {
      const focus = this.#focus;
      const rect = focus?.startsWith("option:") ? this.#focusRects.get(focus) : undefined;
      const { width, height } = this.scale.gameSize;
      // Below the legend strip, and at least 1.6x the card's height: the mulligan cards are already as large as the
      // popover setting makes them, so a same-size copy would show nothing new.
      return focus && rect
        ? {
            id: focus.slice("option:".length) as InstanceId,
            rect,
            area: { x: 0, y: ZOOM_TOP, width, height: height - ZOOM_TOP },
            minHeight: rect.height * 1.6,
          }
        : null;
    });
  }

  /** Static, not pulsing: the ring says "here you are", not "act now" — the same convention `ChoiceOverlay` uses. */
  #drawFocusRing(): void {
    this.#focusRing?.destroy();
    this.#focusRing = null;
    const focus = this.#focus;
    this.#hints.refresh();
    const { width, height } = this.scale.gameSize;
    const cardRect = focus?.startsWith("option:") ? (this.#focusRects.get(focus) ?? null) : null;
    this.#hints.legend(cardRect, { x: 0, y: 0, width, height }, "back");
    if (!focus) return;
    if (!this.#route.includes(focus)) {
      this.#focus = null;
      return;
    }
    const rect = this.#focusRects.get(focus);
    if (!rect) return;
    this.#focusRing = new McSelectionRing(this, undefined, true);
    this.#focusRing.show(rect, "static", true);
  }
}

/** A small, stable string hash for picking a monogram color deterministically from a player id — never `Math.random`, so a seat's color doesn't change between redraws. */
function hashOf(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) | 0;
  return hash;
}
