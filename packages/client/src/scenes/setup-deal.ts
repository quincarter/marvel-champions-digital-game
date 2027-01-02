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
 * **On a table of loose cards** (#659) a layout that sets its own table (`TableLayout.setTable`) has these same steps
 * and this same mulligan played on the table itself: this scene keeps every decision, and `setup-table/` draws it.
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
import { onRoomState, roomState, talkedAnswer, type RoomState } from "../platform/room.js";
import type { SoleTargetOutcome } from "../view/sole-target-answer.js";
import { TableAnswerer } from "../view/table-answer.js";
import { activeSeat } from "../platform/seat-play.js";
import { seatContext } from "../view/seat-context.js";
import { boardMustFollowSeat } from "../view/seat-move-model.js";
import { handVisibleTo } from "../view/hand-privacy.js";
import { heldElsewhere } from "../view/seat-gate.js";
import { inRoomGame, whoseTurnOf } from "../view/whose-turn.js";
import type { GameState, InstanceId, PendingChoice } from "@mc/engine";
import { gameDeps, gameCardsById } from "../content/game-deps.js";
import { accent, dotGrid, ink, surface, typeRole, type TypeSpec } from "../tokens.js";
import { GlyphHints } from "../ui/glyph-hints.js";
import { setMask } from "../ui/rex.js";
import { clearChromeBar } from "../ui/chrome-state.js";
import { cssOf, textStyle } from "../ui/theme.js";
import {
  McButton,
  McSelectionRing,
  fitText,
  label,
  paintDotGrid,
  paintPanel,
  type McButtonOptions,
} from "../ui/widgets.js";
import { cardArt, drawArt, type CardArt } from "../art/card-art.js";
import { canConfirmChoice, cardChoiceDisplayOrder, initialChoiceSelection } from "../view/choice-focus.js";
import { wrapChipsToRows } from "../view/chip-layout.js";
import { commitStepDown, commitStepUp } from "../view/commit-row-nav.js";
import { stepFocus } from "../view/focus.js";
import { GAMEPAD_BUTTON, directionOf, type GamepadIntent } from "../view/gamepad.js";
import { spatialStep } from "../view/spatial-nav.js";
import { HandScroll, type RowDrag } from "../view/hand-scroll.js";
import type { Rect } from "../view/layout.js";
import { openingHandLayout, openingHandThumb, seatHandGrid } from "../view/opening-hand-layout.js";
import { setupMetrics } from "../view/setup-metrics.js";
import { choiceDock, setChoiceDock, setSheetBase } from "../view/choice-dock.js";
import { choicePeeking, peekBanner } from "../view/choice-peek.js";
import { PAUSE_SHEETS, ROOM_SHEETS } from "./scene-order.js";
import { showOutcome } from "./show-outcome.js";
import { cardHoverFactor, cardSizeFactor } from "../settings.js";
import {
  HoverPreview,
  hoverCardsOf,
  isMousePointer,
  noteHoverCard,
  resetHoverCards,
} from "../ui/card-hover-preview.js";
import { villainHoverArea } from "../view/card-hover.js";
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
  setupHeaderButton,
  setupTitleUnderSheet,
  setupWalkthroughLayout,
  type SetupWalkthroughLayout,
} from "../view/setup-walkthrough-layout.js";
import type { HandCardView } from "../view/board-model.js";
import type { SessionState } from "../store/session-store.js";
import { appSession, holdGameArt } from "../session.js";
import { onArtChange, onLanguageChange } from "../language-change.js";
import { bindGamepad, bindKeyboard } from "./board/input.js";
import { addTapTarget } from "./board/tap-target.js";
import { drawHandCard, drawHeldCard } from "./setup-table/held-card.js";
import { mulliganBoxStep } from "../view/opening-hand-places.js";
import {
  continueArmed,
  mulliganReviewOf,
  type AnsweredMulligan,
  type MulliganReview,
} from "../view/mulligan-review.js";
import { YELLOW_TINT } from "./yellow-box.js";
import { pressOverMotion } from "./setup-table/press.js";
import { SetupTable, type SetupTableHost } from "./setup-table/setup-table.js";
import { drawBacks, drawChecklist, drawOtherSeatCard, drawRevealedCard, drawSetupLog } from "./setup-panels.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import { missionGuideNow } from "./mission-guide/running-game.js";
import { showSeatNotices } from "./seat-notice.js";
import { destroyChildren } from "../ui/destroy-children.js";
import { fadeScreenIn, goToScreen } from "../ui/transitions.js";
import { paintCardPanel } from "../ui/card-frame.js";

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
/** Below this card width a seat column (tablet landscape) lists its hand as name-and-cost rows instead (#1265). */
const MIN_SEAT_CARD_WIDTH = 44;

/** A wheel that reads as up/down: more vertical than sideways, and not Shift held (Shift turns a wheel sideways). */
function isVerticalWheel(event: Event | undefined): boolean {
  if (!(event instanceof WheelEvent)) return false;
  return !event.shiftKey && Math.abs(event.deltaY) > Math.abs(event.deltaX);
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
  /** The mouse hover popover over the hand and the revealed setup card (`ui/card-hover-preview.ts`); takes no input. */
  #hover: HoverPreview | null = null;
  /** How far the body is scrolled, for the hover rects noted in content space; 0 when it is not in a scroll region. */
  #bodyShift = 0;
  /** Whether this draw drew the opening hand as a scrolling strip (and measured it). */
  #stripMeasured = false;
  /** The last draw's layout. */
  #layout: SetupWalkthroughLayout | null = null;
  /** This draw's body scroll region, when the body scrolls: a sideways drag on the hand strip holds it. */
  #bodyRegion: McScrollRegion | null = null;

  /** Setup played on the layout's own table, for a layout that does (`setup-table/`). */
  #table: SetupTable | null = null;

  get #art(): CardArt {
    return cardArt(this);
  }

  constructor() {
    super(SCENES.setupDeal);
  }

  /** The opening hand's flick coasts frame by frame (`HandScroll#tick`). */
  override update(time: number, deltaMs: number): void {
    this.#hand.tick(deltaMs);
    this.#table?.update(time);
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
    this.#answered = null;
    this.#review = null;
    this.#continuedAt = null;
    this.#newMarks = null;
    this.#setupVersion = null;
    this.#version = -1;
    this.#leaving = false;
    this.#answering = false;
    this.#visit = new AbortController();
    // A scene is reused from game to game.
    this.#soleTarget.clear();
    // Dev-only e2e hook (never referenced by product code): the focused stop and the route, in order.
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcSetupDealDebug?: unknown }).__mcSetupDealDebug = {
        // The hover popover and the sheet docked beside it (#1687).
        hoverRects: () => [...hoverCardsOf(this)],
        hoverRect: () => this.#hover?.shownRect ?? null,
        dock: choiceDock,
        focus: () => this.#focus,
        route: () => this.#route,
        table: () => this.#table?.debug() ?? null,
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
      covers: () => [choiceDock(), peekBanner()],
      area: (pointer) => {
        const { width, height } = this.scale.gameSize;
        // A mouse only, and nothing over the scene except a choice docked beside it or tucked into its
        // banner.
        const overlays = Object.values(SCENES).filter(
          (key) =>
            key !== SCENES.setupDeal &&
            key !== SCENES.board &&
            key !== SCENES.music &&
            !CHROME_SCENES.has(key) &&
            !(key === SCENES.choice && (choiceDock() !== null || choicePeeking())) &&
            this.scene.isActive(key),
        );
        return villainHoverArea({
          mouse: isMousePointer(pointer),
          scale: appSession().settings.cardHoverScale,
          overlays,
          viewport: { x: 0, y: 0, width, height },
        });
      },
    });
    this.cameras.main.setBackgroundColor(cssOf(surface.void.hex));
    appSession().music?.playSetup(appSession().store.state.config?.scenarioId);

    this.#table = new SetupTable(this.#tableHost());
    this.#table.onCue = (cue) => appSession().music?.playAnimationSound(cue) ?? (() => {});
    if (this.#table.mode() !== "screen") appSession().music?.prepareAnimationSounds();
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
    const onOverlayClosed = (): void => {
      if (this.sys.isActive()) this.#draw();
    };
    pause?.events.on(Phaser.Scenes.Events.SHUTDOWN, onOverlayClosed);
    // The same for the Mission guide (#1678).
    const guide = this.scene.get(SCENES.missionGuide) as Phaser.Scene | null;
    guide?.events.on(Phaser.Scenes.Events.SHUTDOWN, onOverlayClosed);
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
        this.scene.isActive(SCENES.campaignLost) ||
        this.scene.isActive(SCENES.inspect),
      onIntent: (intent: GamepadIntent) => this.#onIntent(intent),
      // Hold Y (or E) enlarges the focused card as the mouse hover does; a tap still opens Inspect.
      onInspectZoom: (zooming: boolean) => this.#setZoom(zooming),
      zoomEnabled: () => cardHoverFactor(appSession().settings.cardHoverScale) !== null,
    };
    // Before the bindings, so an intent knows whether its key is only being held down.
    // Whether the table was already on the move when this press came: a press never finishes the motion it starts
    // (Continue after the last mulligan starts the closing one).
    let busyAtPress = false;
    const notePress = (): void => void (busyAtPress = this.#table?.busy === true);
    const onKeyHeld = (event: KeyboardEvent): void => {
      this.#keyHeld = event.repeat;
      notePress();
    };
    const onKeyLifted = (): void => void (this.#keyHeld = false);
    this.input.keyboard?.on("keydown", onKeyHeld);
    this.input.keyboard?.on("keyup", onKeyLifted);
    this.input.gamepad?.on("down", notePress);
    bindKeyboard(this, binding);
    bindGamepad(this, binding);
    // Any key or button finishes the table's motion, one with no meaning of its own too (bound after the two above).
    // (Escape, B and Start are left to their intent, which opens Pause before it finishes: finishing first would hand
    // a closing table over to the Board with the press lost.)
    const onAnyKey = (event: KeyboardEvent): void => {
      if (busyAtPress && event.key !== "Escape" && !event.repeat) this.#table?.finish();
    };
    const onAnyButton = (_pad: unknown, button: { readonly index: number }): void => {
      if (busyAtPress && button.index !== GAMEPAD_BUTTON.b && button.index !== GAMEPAD_BUTTON.menu)
        this.#table?.finish();
    };
    this.input.keyboard?.on("keydown", onAnyKey);
    this.input.gamepad?.on("down", onAnyButton);
    // A wheel/trackpad gesture over the hand strip scrolls it; a no-op wherever the hand fits in one row
    // (`HandScroll#measure` is only ever called for a strip, so `maxScroll` stays 0 otherwise).
    this.input.on("wheel", this.#onHandWheel, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", onResize, this);
      this.input.keyboard?.off("keydown", onAnyKey);
      this.input.keyboard?.off("keydown", onKeyHeld);
      this.input.keyboard?.off("keyup", onKeyLifted);
      this.input.gamepad?.off("down", onAnyButton);
      this.input.gamepad?.off("down", notePress);
      this.#table?.destroy();
      this.#table = null;
      this.input.off("wheel", this.#onHandWheel, this);
      this.#stripMask?.destroy();
      this.#stripMask = null;
      this.#artUnsubscribe?.();
      this.#artUnsubscribe = null;
      artSourcesOff();
      languageOff();
      pause?.events.off(Phaser.Scenes.Events.SHUTDOWN, onOverlayClosed);
      guide?.events.off(Phaser.Scenes.Events.SHUTDOWN, onOverlayClosed);
      roomOff();
      this.#visit.abort();
      this.#soleTarget.clear();
      setSheetBase(null);
      this.#focusRing?.destroy();
      this.#focusRing = null;
      this.#hints.dispose();
      this.#unsubscribe?.();
      this.#unsubscribe = null;
      if (this.scene.isActive(SCENES.choice)) this.scene.stop(SCENES.choice);
      // Left for anything but the Board (Game over, a room that refused the start): what is open over the table closes
      // with it, as the Board's own shutdown does. The Board takes them over instead.
      if (!this.#toBoard) this.#closeSheets([...PAUSE_SHEETS, ...ROOM_SHEETS]);
      setChoiceDock(null);
      clearChromeBar(SCENES.setupDeal);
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
    // (Not while a new hand is read: no decision is on screen, and the one behind it is read at Continue.)
    if (!this.#review && choice && this.#heldChoice(choice) !== this.#drawnHeld) this.#onState(state);
    // A seat that moved here, or away, can change what Continue says.
    else if (this.#review && this.#askedWhileReading() !== this.#drawnAsked) this.#draw();
  }

  /** The last version read with setup still running: the command after it is the Board's first to log. */
  #setupVersion: number | null = null;

  /** Hands the table to the Board, which owns whatever is open over it from here. */
  #goToBoard(): void {
    this.#handedOff = true;
    this.#toBoard = true;
    // The Board logs from the command that ended setup, whatever has run since (a new hand held, a last motion).
    const data = this.#setupVersion === null ? {} : { logFrom: this.#setupVersion + 1 };
    // From the table itself the Board opens at once, with every card where it lies.
    if (this.#table?.mode() === "table") goToScreen(this, SCENES.board, { ...data, seated: true }, 0);
    else goToScreen(this, SCENES.board, data);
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
  #soleTarget = new TableAnswerer(() => {
    if (!this.#leaving && !this.#handedOff && this.sys.isActive()) this.#onState(appSession().store.state);
  }, talkedAnswer);

  /** Leaving the seat from Pause (`scenes/seat-drop.ts`): what `BoardScene#holdForLeave` does, for this screen. */
  holdForLeave(): AbortSignal {
    this.#leaving = true;
    for (const key of [SCENES.choice, SCENES.pause, SCENES.missionGuide, SCENES.seatMove]) {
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
    const both = { ...press, width: menu.x + menu.width - press.x };
    setSheetBase({ keepClear: both, quotesSource: true, opensPause: true });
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
  #answerSoleTarget(state: SessionState): SoleTargetOutcome {
    const choice = state.game?.pendingChoice;
    if (!state.game || !choice || choice.prompt.kind === "mulligan") return "manual";
    return this.#soleTarget.answer(
      state,
      { leaving: this.#leaving, replay: false, villainPhaseOpen: false, local: !this.#heldChoice(choice) },
      gameDeps(),
      appSession().store,
    );
  }

  /** As `BoardScene#showOutcome`: a campaign issue lost at a new layout's table is shown there, else Game over. */
  #showOutcome({ game, config }: SessionState): void {
    const looseCards = this.#table?.mode() === "table";
    const inRoom = activeSeat() !== null || inRoomGame(roomState());
    showOutcome(this, SCENES.setupDeal, { game, config, looseCards, inRoom }, () => {
      this.#closeSheets([SCENES.choice, SCENES.inspect, ...PAUSE_SHEETS, ...ROOM_SHEETS]);
      this.#choiceOpen = false;
    });
  }

  #closeSheets(keys: readonly string[]): void {
    for (const key of keys) if (this.scene.isActive(key) || this.scene.isSleeping(key)) this.scene.stop(key);
  }

  #onState(state: SessionState): void {
    if (!state.game || this.#handedOff || this.#leaving) return;
    // Undo rewinds the engine's choice ids: an answer to a choice asked after the version it went back to is gone.
    if (state.version < this.#version) this.#soleTarget.rewoundTo(state.version);
    this.#version = state.version;
    // Read ahead of Cameo's search, which this screen opens after the mulligan.
    if (state.config) cameoPlansOf(state.game, state.config);

    this.#table?.observe(state.game);

    // A finished game (a concession from Pause) goes straight to its result, which reads only the session: handed to the
    // Board instead, the Board's own entrance fade swallows its hand-over and leaves the player on a finished table.
    if (state.game.outcome) {
      this.#handedOff = true;
      this.#tracker = trackSetupWalkthrough(this.#tracker, state, state.game, state.perspectiveId, gameDeps());
      appSession().gameLog = this.#tracker.log.log;
      this.#showOutcome(state);
      return;
    }
    if (state.game.step.phase === "setup") this.#setupVersion = state.version;
    if (this.#holdForReview(state, state.game)) return;

    // Setup is over: hand off to the Board.
    if (state.game.step.phase !== "setup") {
      // Said first, so a table set here plays its last motion before the Board takes over.
      if (this.#table?.close()) return;
      this.#goToBoard();
      return;
    }

    this.#readState(state, state.game);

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
    const openGeneric =
      outcome === "manual" && choice !== null && !isMulligan && !this.#heldChoice(choice) && !this.#table?.busy;
    if (openGeneric && !this.#choiceOpen) {
      this.#choiceOpen = true;
      this.scene.launch(SCENES.choice);
    } else if (!openGeneric && this.#choiceOpen) {
      this.#choiceOpen = false;
      this.scene.stop(SCENES.choice);
    }
  }

  /**
   * The setup log and the view of the table, from this state. Also once the phase has moved on, while the last
   * mulligan's new hand is read: its discards are this log's, and the Board starts its own.
   */
  #readState(state: SessionState, game: GameState): void {
    this.#tracker = trackSetupWalkthrough(this.#tracker, state, game, state.perspectiveId, gameDeps());
    this.#view = setupWalkthroughViewOf(game, this.#tracker.log, gameDeps(), gameCardsById(), (playerId) =>
      handVisibleTo({ room: seatContext()?.room ?? null, watching: false, handsHidden: false }, playerId),
    );
    // Pause's log and a bug report read the table's log: the last game's must not stand in for this one's.
    appSession().gameLog = this.#tracker.log.log;
  }

  /**
   * The wait after a mulligan answered here (#1827): true while the new hand is being read, and then nothing else of
   * this state is acted on (no next question, no hand-over to the Board). The engine is not held: only this screen.
   */
  #holdForReview(state: SessionState, game: GameState): boolean {
    // Undone: there is no new hand any more.
    if (this.#review && state.version < this.#review.version) {
      this.#review = null;
      this.#focusContinue = false;
    }
    let justDrawn = false;
    const answered = this.#answered;
    if (answered && game.pendingChoice?.choiceId !== answered.choiceId) {
      this.#answered = null;
      const hand = game.players.find((p) => p.playerId === answered.playerId)?.hand ?? [];
      // The trail can be a command short (a host's own joins it a beat late): that one is this update's.
      const commands = [...state.commandTrail.slice(answered.version).map(({ events }) => events), state.lastEvents];
      const review = mulliganReviewOf(answered, hand, commands);
      const next = game.pendingChoice;
      if (review && next?.prompt.kind === "mulligan" && next.playerId === review.playerId) {
        // An additional mulligan (docs/phase7-wave5.md §3.26) asks about this very hand: it is read there, marked.
        this.#newMarks = { choiceId: next.choiceId, drawn: review.drawn };
      } else if (review) {
        justDrawn = true;
        this.#review = { ...review, version: state.version, shownAt: null };
        // Keys and the pad are left on Continue once it is up (`#drawFocusRing`).
        this.#focusContinue = this.#focus !== null;
        this.#selected = [];
        this.#choiceId = null;
      }
    }
    if (!this.#review) return false;
    this.#answering = false;
    this.#waitingLine = null;
    this.#readState(state, game);
    if (this.#choiceOpen) {
      this.#choiceOpen = false;
      this.scene.stop(SCENES.choice);
    }
    this.#draw();
    // A hand that scrolls (a narrow screen) comes up with what was drawn in view; the player's own scroll stays after.
    if (justDrawn) {
      const rect = this.#focusRects.get(`option:${this.#review.drawn.at(-1)}`);
      if (rect && this.#stripMeasured) this.#hand.scrollIntoView(rect);
    }
    return true;
  }

  #continue(): void {
    if (!this.#review || this.#handedOff || this.#leaving) return;
    if (!continueArmed(this.#review.shownAt, performance.now())) return;
    this.#continuedAt = performance.now();
    this.#review = null;
    this.#focus = null;
    // The next hero's hand starts at its first card, not where the new ones were brought into view.
    this.#hand.toStart();
    this.#onState(appSession().store.state);
  }

  /** What `#askedWhileReading` said when Continue was last drawn. */
  #drawnAsked = false;

  /**
   * Online, the others are not held up by this screen's wait, and their cards can need an answer from this seat before
   * it has continued: Continue says so. (A mulligan waiting is this device's next hand, which the wait is for.)
   */
  #askedWhileReading(): boolean {
    const choice = appSession().store.state.game?.pendingChoice;
    if (!choice || choice.prompt.kind === "mulligan") return false;
    return seatContext() !== null && !this.#heldChoice(choice);
  }

  /** The pending choice as this screen shows it: none while a new hand is read. */
  #shownChoice(): PendingChoice | null {
    return this.#review ? null : (appSession().store.state.game?.pendingChoice ?? null);
  }

  #draw(): void {
    const view = this.#view;
    if (!view) return;
    this.#table?.release();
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

    const mode = this.#table?.mode() ?? "screen";
    if (mode === "screen") clearChromeBar(SCENES.setupDeal);
    // The chosen layout's code is on its way: neither presentation yet.
    if (mode === "pending") return;
    if (mode === "table") {
      this.#drawOnTable();
      return;
    }

    const { width, height } = this.scale.gameSize;
    this.#cardScale = Math.max(1, cardSizeFactor(appSession().settings.cardSize, width, height));
    const otherSeatCount =
      (this.#review?.playerId ?? view.decidingPlayerId) ? view.seats.length - 1 : view.seats.length;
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

    const choice = this.#shownChoice();
    // A decision beside the setup, not over it: the sheet docks in the right-hand column where there is room.
    const hasDecision = choice !== null && choice.prompt.kind !== "mulligan" && !this.#answering;
    // Another seat's decision opens no sheet here, so it has no dock.
    const heldDecision = choice !== null && this.#heldChoice(choice);
    const dock =
      hasDecision && !heldDecision ? setupDecisionDock(layout, height - pad, setupMetrics(width, height).gap) : null;
    // The sheet says which card asks and quotes it, docked or not (#1677).
    if (setChoiceDock(dock, { sourceStrip: true }) && this.#choiceOpen) {
      (this.scene.get(SCENES.choice) as unknown as { refresh?: () => void }).refresh?.();
    }

    // A sheet over the whole screen (no room to dock) would cut through the title: only the bar and its buttons stay.
    this.#drawHeader(
      layout,
      view,
      setupTitleUnderSheet({ decision: hasDecision, held: heldDecision, docked: dock !== null }),
    );
    drawChecklist(this, layout, checklistRows);

    // A mulligan for another seat's hero is theirs: no controls here, and the screen says who it waits for (#881).
    const waitingFor = choice ? this.#waitingWords(choice) : null;
    this.#waitingLine = waitingFor;
    this.#drawnHeld = heldDecision;
    const mulliganChoice = choice && choice.prompt.kind === "mulligan" && waitingFor === null ? choice : null;
    this.#route = setupWalkthroughFocusOrder({
      optionIds: mulliganChoice ? cardChoiceDisplayOrder(mulliganChoice.options, this.#selected) : this.#reviewCards(),
      mulligan: mulliganChoice !== null,
      review: this.#review !== null,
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

  /** The table's draw (`setup-table/`), with what this screen still decides: who is asked, and the focus. */
  #drawOnTable(): void {
    const choice = this.#shownChoice();
    // A decision's sheet takes the whole screen here: there is no column beside the table to dock it in.
    if (setChoiceDock(null, { sourceStrip: true }) && this.#choiceOpen) {
      (this.scene.get(SCENES.choice) as unknown as { refresh?: () => void }).refresh?.();
    }
    const waitingFor = choice ? this.#waitingWords(choice) : null;
    this.#waitingLine = waitingFor;
    this.#drawnHeld = choice !== null && this.#heldChoice(choice);
    const mulligan = choice && choice.prompt.kind === "mulligan" && waitingFor === null ? choice : null;
    this.#route =
      this.#table?.draw(
        setupWalkthroughFocusOrder({
          optionIds: mulligan ? cardChoiceDisplayOrder(mulligan.options, this.#selected) : this.#reviewCards(),
          mulligan: mulligan !== null,
          review: this.#review !== null,
          guide: false,
        }),
      ) ?? [];
    this.#hand.release();
    this.#drawFocusRing();
    this.#hover?.onDraw();
  }

  #tableHost(): SetupTableHost {
    // Read when asked for: the screen replaces each of these as it draws.
    const art = () => this.#art;
    const focusRects = () => this.#focusRects;
    const buttons = () => this.#buttons;
    return {
      scene: this,
      get art() {
        return art();
      },
      get focusRects() {
        return focusRects();
      },
      get buttons() {
        return buttons();
      },
      view: () => this.#view,
      log: () => this.#tracker.log.log,
      waitingLine: () => this.#waitingLine,
      refusal: () => (this.#refusal ? t("setupScreen.notAccepted", { reason: this.#refusal }) : null),
      reviewing: () => this.#review?.playerId ?? null,
      drawContinue: (rect) => this.#drawContinue(rect, true),
      mulligan: () => {
        const choice = this.#shownChoice();
        return choice?.prompt.kind === "mulligan" && this.#waitingLine === null
          ? { choiceId: choice.choiceId, playerId: choice.playerId }
          : null;
      },
      drawMulliganCard: (slot, card) => this.#drawMulliganCard(slot, card, { onTable: true }),
      drawCommit: (keep, swap, decider) => this.#drawBoxAnswers(keep, swap, decider),
      drawSeatColumn: (rect, seat) => this.#drawSeatColumn(rect, seat, false),
      inspect: (id) => this.#inspectInstance(id),
      openPause: () => this.#openPause(),
      guide: () => (missionGuideNow() ? () => this.#openGuide() : null),
      keepClear: (menu) => setSheetBase({ keepClear: menu, quotesSource: true, opensPause: true }),
      redraw: () => {
        if (this.sys.isActive() && !this.#handedOff) this.#draw();
      },
      settled: () => {
        if (this.sys.isActive() && !this.#handedOff) this.#onState(appSession().store.state);
      },
      leaveForBoard: () => {
        if (!this.#leaving && !this.#handedOff) this.#goToBoard();
      },
    };
  }

  /** The deciding seat's hand size while its mulligan is pending, else null. */
  #mulliganHandCount(view: SetupWalkthroughView): number | null {
    const reviewed = view.seats.find((seat) => seat.playerId === this.#review?.playerId);
    if (reviewed) return reviewed.handSize;
    const choice = appSession().store.state.game?.pendingChoice ?? null;
    if (choice === null || choice.prompt.kind !== "mulligan") return null;
    return view.seats.find((seat) => seat.playerId === view.decidingPlayerId)?.handSize ?? null;
  }

  /** The new hand's cards as focus stops, while they are read. */
  #reviewCards(): string[] {
    const seat = this.#view?.seats.find((each) => each.playerId === this.#review?.playerId);
    return seat && !seat.handHidden ? seat.hand.map((card) => card.instanceId) : [];
  }

  /** The seat the hand area is about: the one reading its new hand, else the one deciding. */
  #handSeat(view: SetupWalkthroughView): SetupSeatStatus | null {
    const id = this.#review?.playerId ?? view.decidingPlayerId;
    return view.seats.find((seat) => seat.playerId === id) ?? null;
  }

  /** Ends the wait after a mulligan (#1827). `onTable`: in the yellow box of a table of loose cards. */
  #drawContinue(rect: Rect, onTable: boolean): void {
    const review = this.#review;
    if (!review) return;
    review.shownAt ??= performance.now();
    this.#drawnAsked = this.#askedWhileReading();
    const width = onTable ? rect.width : Math.min(260, rect.width);
    const at: Rect = { ...rect, x: rect.x + (rect.width - width) / 2, width };
    const button = new McButton(this, {
      ...(onTable
        ? { kind: "secondary" as const, type: typeRole.barTitle, tint: YELLOW_TINT.filled }
        : { kind: "primary" as const, type: typeRole.barTitle }),
      label: t(this.#drawnAsked ? "setupScreen.review.continueAsked" : "setupScreen.review.continue"),
      rect: at,
      onClick: () => this.#continue(),
    });
    this.#buttons.push(button);
    this.#focusRects.set("continue", at);
    this.#hints.button(button, ["activate"], "ink", { when: () => this.#focus === "continue" });
  }

  /** A drawn card's mark, a word on paper at its foot, clear of its printed name. */
  #drawNewMark(slot: Rect): void {
    const top = slot.y + slot.height - 21;
    const text = this.add
      .text(slot.x + slot.width / 2, top + 9, t("setupScreen.review.new"), textStyle(typeRole.label, surface.ink.hex))
      .setOrigin(0.5);
    fitText(text, slot.width - 12, typeRole.label.size);
    const width = text.displayWidth + 12;
    const plate = this.add.graphics();
    plate.fillStyle(surface.paper.hex, 1).fillRect(text.x - width / 2, top, width, 18);
    plate.lineStyle(2, surface.ink.hex, 1).strokeRect(text.x - width / 2, top, width, 18);
    this.children.bringToTop(text);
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
   * choice sheet leaves it uncovered (`setSheetBase`), so it is in reach with a decision up.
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
    setSheetBase({ keepClear: press, quotesSource: true, opensPause: true });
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
    const decider = this.#handSeat(view);
    if (layout.commitSticky && decider && this.#review) this.#drawContinue(layout.commitRow, false);
    else if (layout.commitSticky && decider && mulliganChoice)
      this.#drawCommit(layout.commitRow, decider, mulliganChoice, true);
  }

  #drawFocus(
    layout: SetupWalkthroughLayout,
    view: SetupWalkthroughView,
    mulliganChoice: PendingChoice | null,
    withCommit = true,
  ): void {
    const decider = this.#handSeat(view);
    const others = view.seats.filter((seat) => seat.playerId !== decider?.playerId);

    if (decider && (mulliganChoice || this.#review)) {
      this.#sectionHeader(
        layout.handLabel.x,
        layout.handLabel.y + layout.handLabel.height / 2,
        layout.handLabel.width,
        t(this.#review ? "setupScreen.review.header" : "setupScreen.handHeader", { name: decider.name }),
      );
      this.#drawOpeningHand(layout.handRow, decider);
      if (withCommit && mulliganChoice)
        this.#drawCommit(layout.commitRow, decider, mulliganChoice, layout.commitSticky);
      else if (withCommit) this.#drawContinue(layout.commitRow, false);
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
        drawBacks(
          this,
          this.#art,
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
      if (rect) drawOtherSeatCard(this, rect, seat, this.#cardScale);
    });

    if (layout.revealedPanel)
      drawRevealedCard(this, this.#art, layout.revealedPanel, view, {
        cardScale: this.#cardScale,
        inspect: (id) => this.#inspectInstance(id),
      });
    if (layout.logPanel) drawSetupLog(this, layout.logPanel, view.setupLog);
  }

  /** Tablet landscape (L05): one column per seat, every hand visible at once. */
  #drawAllSeats(
    layout: SetupWalkthroughLayout,
    view: SetupWalkthroughView,
    mulliganChoice: PendingChoice | null,
  ): void {
    const decider = this.#handSeat(view);
    view.seats.forEach((seat, index) => {
      const column = layout.seatColumns[index];
      if (column) this.#drawSeatColumn(column, seat, seat.playerId === decider?.playerId);
    });

    if (layout.footerNote) {
      const kept = view.seats.filter((seat) => seat.state === "kept" || seat.state === "mulliganed").length;
      const note = this.#review
        ? `${t("setupScreen.review.words")}.`
        : decider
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
    if (layout.footerCommit && this.#review) this.#drawContinue(layout.footerCommit, false);
    else if (layout.footerCommit && decider && mulliganChoice)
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
      const drew = isDeciding && this.#isNew(card.instanceId);
      const nameText = this.add
        .text(rowRect.x + 26, rowRect.y + rowRect.height / 2, card.name, textStyle(typeRole.body, surface.ink.hex))
        .setOrigin(0, 0.5)
        .setMaxLines(1);
      fitText(nameText, rowRect.width - (picked || drew ? 60 : 30), typeRole.body.size);
      if (picked || drew) {
        label(
          this,
          rowRect.x + rowRect.width - 4,
          rowRect.y + rowRect.height / 2,
          t(picked ? "setupScreen.swap" : "setupScreen.review.new"),
          typeRole.label,
          picked ? accent.heroRed.hex : surface.ink.hex,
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
      drawBacks(this, this.#art, rect, decider.handSize);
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
      onPress: () => this.#hand.drag.onPress(),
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
      if (slot) this.#drawMulliganCard({ ...slot, x: slot.x - scrollX }, card, { drag: onDrag, clip });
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
   * already draws that), and a red "MULLIGAN" tag near the bottom — D06's "DOWNTIME" card. `drag` and `clip` are given only
   * inside the scrolling strip, where a sideways drag on a card scrolls the hand instead of toggling the card.
   * `onTable` draws it as the hand on a table of loose cards.
   */
  #drawMulliganCard(
    slot: Rect,
    card: HandCardView,
    { drag, clip, onTable = false }: { drag?: RowDrag; clip?: Rect; onTable?: boolean } = {},
  ): void {
    const picked = this.#selected.includes(card.instanceId);
    this.#focusRects.set(`option:${card.instanceId}`, slot);
    noteHoverCard(this, card.instanceId, slot);

    if (onTable) {
      drawHandCard(this, this.#art, slot, card, picked ? t("setupScreen.swap") : null);
    } else drawHeldCard(this, this.#art, slot, card, picked ? t("setupScreen.mulliganTag") : null);
    // A picked card says so where the mark would stand.
    if (!picked && this.#isNew(card.instanceId)) this.#drawNewMark(slot);

    addTapTarget(this, slot, {
      onTap: () => this.#toggle(card.instanceId),
      onInspect: () => this.#inspect(card.instanceId, picked),
      onDrag: drag?.onDrag,
      onDragEnd: drag?.onDragEnd,
      onPress: drag?.onPress,
      clip,
      // Stable across the redraw every scrolled pixel causes, so a press that began on this card is still a tap
      // on it when it ends (`ui/hold-target.ts`'s own doc comment).
      key: card.instanceId as unknown as string,
    });
  }

  /** "Mulligan N" / "Keep all N" — compact controls, not two column-spanning slabs, plus the mulligan rule's own helper text beside them where there's room (D06). Phone (P13) swaps the order: "Keep all" left, "Mulligan" right, since that's what the phone tile itself draws. */
  #drawCommit(rect: Rect, decider: SetupSeatStatus, choice: PendingChoice, phoneOrder: boolean): void {
    const { keep, swap } = this.#mulliganAnswers(choice, decider);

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
        label: swap.label,
        type: typeRole.barTitle,
        rect: mulliganRect,
        enabled: swap.enabled,
        reason: swap.reason,
        onClick: swap.press,
      }),
    );
    this.#focusRects.set("confirm", mulliganRect);
    // A presses it while it has the ring (a glyph only then: A on a card selects, so it must not promise Mulligan).
    this.#hints.button(this.#buttons.at(-1)!, ["activate"], "ink", { when: () => this.#focus === "confirm" });

    this.#buttons.push(
      new McButton(this, {
        kind: "quiet",
        label: keep.label,
        type: typeRole.barTitle,
        rect: keepRect,
        onClick: keep.press,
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

  /** The mulligan's two answers: what each says, whether it can be given, and giving it. */
  #mulliganAnswers(choice: PendingChoice, decider: Pick<SetupSeatStatus, "handSize">) {
    const picked = this.#selected.length;
    return {
      keep: {
        label: t("setupScreen.keepAll", { count: decider.handSize }),
        press: (): void => {
          this.#selected = [];
          void this.#confirm();
        },
      },
      swap: {
        label: picked > 0 ? t("setupScreen.mulliganCount", { count: picked }) : t("setupScreen.mulligan"),
        enabled: canConfirmChoice(choice, picked) && picked > 0,
        reason: t("setupScreen.chooseOne"),
        press: (): void => void this.#confirm(),
      },
    };
  }

  /**
   * The mulligan's answers in the yellow box of a table of loose cards: one of them red, "Keep all" until a card is
   * picked and Mulligan from then on, which until then cannot be pressed.
   */
  #drawBoxAnswers(keep: Rect, swap: Rect, decider: SetupSeatStatus): void {
    const choice = appSession().store.state.game?.pendingChoice;
    if (!choice) return;
    const answers = this.#mulliganAnswers(choice, decider);
    const picked = this.#selected.length > 0;
    const answer = (key: "confirm" | "decline", options: Omit<McButtonOptions, "kind" | "type">): void => {
      const button = new McButton(this, { kind: "secondary", type: typeRole.barTitle, ...options });
      this.#buttons.push(button);
      this.#focusRects.set(key, options.rect);
      // A presses it while it has the ring (a glyph only then: A on a card selects, so it must not promise this).
      this.#hints.button(button, ["activate"], "ink", { when: () => this.#focus === key });
    };
    answer("decline", {
      label: answers.keep.label,
      rect: keep,
      tint: picked ? YELLOW_TINT.paper : YELLOW_TINT.filled,
      onClick: answers.keep.press,
    });
    answer("confirm", {
      label: answers.swap.label,
      rect: swap,
      tint: picked ? YELLOW_TINT.filled : YELLOW_TINT.paper,
      enabled: answers.swap.enabled,
      reason: answers.swap.reason,
      onClick: answers.swap.press,
    });
  }

  #toggle(instanceId: InstanceId): void {
    // A new hand being read: a press reads the card, and picks nothing of anyone's next mulligan.
    if (this.#review) return this.#inspectInstance(instanceId);
    const choice = appSession().store.state.game?.pendingChoice;
    if (!choice || choice.prompt.kind !== "mulligan") return;
    const id = instanceId as unknown as string;
    const at = this.#selected.indexOf(id);
    if (at >= 0) this.#selected = this.#selected.filter((selectedId) => selectedId !== id);
    else if (this.#selected.length < choice.maxSelections) this.#selected = [...this.#selected, id];
    this.#draw();
  }

  #inspect(instanceId: InstanceId, picked: boolean): void {
    if (this.#review) return this.#inspectInstance(instanceId);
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

  /** This device's mulligan, sent and not yet seen resolved. */
  #answered: AnsweredMulligan | null = null;
  /** The new hand being read (#1827); `shownAt` is when Continue first stood there. */
  #review: (MulliganReview & { readonly version: number; shownAt: number | null }) | null = null;
  /** The new cards of a hand whose next question, an additional mulligan, is already up. */
  #newMarks: { readonly choiceId: string; readonly drawn: readonly InstanceId[] } | null = null;

  /** Drawn by the mulligan just answered: marked NEW while it is read, or while it is asked about again. */
  #isNew(instanceId: InstanceId): boolean {
    if (this.#review) return this.#review.drawn.includes(instanceId);
    const asked = appSession().store.state.game?.pendingChoice?.choiceId;
    return this.#newMarks?.choiceId === asked && this.#newMarks?.drawn.includes(instanceId) === true;
  }

  /** When Continue was last pressed (`#confirm`). */
  #continuedAt: number | null = null;
  /** The mulligan was answered by key or pad: the ring goes to Continue. */
  #focusContinue = false;

  async #confirm(): Promise<void> {
    // (The board is on its way up: what is still on screen is no longer this device's to answer.)
    if (this.#resolving || this.#handedOff || this.#leaving) return;
    // The next hero's Keep all stands where Continue did: the second half of a double click answers nothing.
    if (this.#continuedAt !== null && !continueArmed(this.#continuedAt, performance.now())) return;
    this.#resolving = true;
    this.#refusal = null;
    const { game } = appSession().store.state;
    const asked = game?.pendingChoice;
    this.#answered =
      asked?.prompt.kind === "mulligan"
        ? {
            choiceId: asked.choiceId,
            playerId: asked.playerId,
            version: appSession().store.state.version,
          }
        : null;
    try {
      const accepted = await appSession().store.resolveChoice(this.#selected);
      if (!accepted) this.#answered = null;
      // A refused answer (a seat's proposal the host turned down) says why on the screen, never a silent re-ask.
      this.#refusal = accepted ? null : (appSession().store.state.error ?? t("setupScreen.notAcceptedFallback"));
      if (!accepted && this.sys.isActive()) this.#draw();
    } finally {
      this.#resolving = false;
    }
  }

  /** The key behind the last intent is repeating: it has finished what it was going to. */
  #keyHeld = false;

  #onIntent(intent: GamepadIntent): void {
    const pending = appSession().store.state.game?.pendingChoice;
    // The mulligan's controls are on the route only while it is this device's to answer; MENU always is.
    const choice = pending?.prompt.kind === "mulligan" && this.#route.includes("confirm") ? pending : null;
    // A press finishes the table's motion and does nothing else; Pause still opens.
    if (this.#table?.busy) {
      pressOverMotion(
        intent,
        { focus: this.#focus, keyHeld: this.#keyHeld },
        { openPause: () => this.#openPause(), finish: () => this.#table?.finish() },
      );
      return;
    }
    if (intent === "cancel" && this.#table?.detailsOpen) {
      this.#table.toggleDetails();
      return;
    }
    // (A held key has finished what it was going to: it must not pass the wait too.)
    // (Only while Continue is there to be pressed: the open setup log lies over it, and the route says so.)
    const passable = this.#review !== null && this.#route.includes("continue");
    if (intent === "activate" && passable && (this.#focus === null || this.#focus === "continue")) {
      if (!this.#keyHeld) this.#continue();
      return;
    }
    switch (intent) {
      case "next":
      case "previous":
      case "up":
      case "down":
      case "left":
      case "right": {
        const direction = directionOf(intent);
        const rectOf = (key: string): Rect | undefined => this.#focusRects.get(key);
        // The yellow box of a table of loose cards has small buttons over its answers.
        const boxed =
          direction && this.#table?.mode() === "table"
            ? mulliganBoxStep(this.#focus, direction, this.#cameFrom, rectOf, this.#seatStop())
            : null;
        const down = direction === "down" && !boxed ? commitStepDown(this.#focus, rectOf, this.#route) : null;
        const up = direction === "up" && !boxed ? commitStepUp(this.#focus, this.#cameFrom, rectOf, this.#route) : null;
        if (boxed) {
          this.#focus = boxed;
        } else if (down) {
          // The hand's rows in turn, then the commit row, which sits under only the leftmost cards.
          if (!down.startsWith("option:")) this.#cameFrom = this.#focus;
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
        else if ((this.#focus === "log" || this.#focus?.startsWith("seat:")) && this.#table)
          this.#table.toggleDetails();
        else if (this.#focus?.startsWith("card:")) this.#inspectInstance(this.#focus.slice(5) as InstanceId);
        else if (this.#review && this.#focus?.startsWith("option:"))
          this.#inspectInstance(this.#focus.slice(7) as InstanceId);
        else if (choice) this.#activate(choice);
        break;
      case "inspect":
        if (this.#focus?.startsWith("card:")) this.#inspectInstance(this.#focus.slice(5) as InstanceId);
        else if (this.#focus?.startsWith("option:")) {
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

  /** The other seats' button the ring is on, else the first of them; null alone at the table. */
  #seatStop(): string | null {
    if (this.#focus?.startsWith("seat:")) return this.#focus;
    return this.#route.find((key) => key.startsWith("seat:")) ?? null;
  }

  #activate(choice: PendingChoice): void {
    const focus = this.#focus;
    if (!focus) return;
    if (focus.startsWith("option:")) {
      this.#toggle(focus.slice("option:".length) as InstanceId);
      return;
    }
    const decider = this.#view?.seats.find((seat) => seat.playerId === this.#view?.decidingPlayerId);
    if (!decider) return;
    const { keep, swap } = this.#mulliganAnswers(choice, decider);
    if (focus === "decline") keep.press();
    if (focus === "confirm" && swap.enabled) swap.press();
  }

  /** Hold Y: the focused card enlarged beside it, following the focus while held; release closes it. */
  #setZoom(zooming: boolean): void {
    if (!zooming) {
      this.#hover?.unpin();
      return;
    }
    this.#hover?.pin(() => {
      const focus = this.#focus;
      // A card of the hand being chosen from, or one on the table.
      const id = focus?.startsWith("option:") ? focus.slice(7) : focus?.startsWith("card:") ? focus.slice(5) : null;
      const rect = focus && id ? this.#focusRects.get(focus) : undefined;
      const { width, height } = this.scale.gameSize;
      // Below the legend strip, and at least 1.6x the card's height: the mulligan cards are already as large as the
      // popover setting makes them, so a same-size copy would show nothing new.
      return id && rect
        ? {
            id: id as InstanceId,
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
    if (this.#focusContinue && this.#route.includes("continue")) {
      this.#focusContinue = false;
      this.#focus = "continue";
    }
    // A focus this draw has no place for (the setup log opened over the answers) goes first, or its glyph would stay.
    if (this.#focus && !this.#route.includes(this.#focus)) this.#focus = null;
    const focus = this.#focus;
    this.#hints.refresh();
    const { width, height } = this.scale.gameSize;
    const cardRect = focus?.startsWith("option:") ? (this.#focusRects.get(focus) ?? null) : null;
    this.#hints.legend(cardRect, { x: 0, y: 0, width, height }, "back");
    if (!focus) return;
    const rect = this.#focusRects.get(focus);
    if (!rect) return;
    this.#focusRing = new McSelectionRing(this, undefined, true);
    this.#focusRing.show(rect, "static", true);
  }
}
