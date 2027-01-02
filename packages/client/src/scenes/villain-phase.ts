/**
 * The villain phase, drawn as the design's auto-advancing walkthrough
 * (PLAN.md Phase 4, "villain phase as a walkthrough"; docs/phase4-screen-gaps.md
 * §3 "W7").
 *
 * ---------------------------------------------------------------------------
 * COMPOSITION (D11, P09, L02 — docs/design-reference.md)
 * ---------------------------------------------------------------------------
 * A full-bleed ink panel, not a centered card. Desktop and tablet landscape:
 * header (title + Skip), subtitle, the five-step strip, then a two-column
 * split down to the footer — a wide main column ("happening now"'s
 * breakdown, the boost cards it revealed, and "queued this phase") beside a
 * narrower rail (the main-scheme threat callout, then the phase log). Phone
 * collapses the step strip to one compact line and stacks every section in
 * one column instead. `view/villain-phase-layout.ts` owns the actual
 * geometry; this scene only reads it.
 *
 * ---------------------------------------------------------------------------
 * BOARD CONTRACT (read this before wiring the launch call)
 * ---------------------------------------------------------------------------
 * The Board scene launches this overlay exactly once per villain phase, passing the game from before the
 * command that began it, and who drew what as the player phase ended (`endOfTurn`, which the Board folds across the
 * commands a refill can span: `view/villain-end-of-turn.ts`), as `VillainPhaseLaunchData`:
 *
 *   if (
 *     !this.scene.isActive(SCENES.villainPhase) &&
 *     state.lastEvents.some((e) => e.type === "stepChanged" && e.to.phase === "villain" && e.to.kind === "placeThreat")
 *   ) {
 *     this.scene.launch(SCENES.villainPhase, { before, endOfTurn });
 *   }
 *
 * That is the *only* thing Board needs to do. Why this exact condition:
 *  - `placeThreat` is step one, so this event fires exactly once per villain
 *    phase — never on the later within-phase step changes (enemyActivations,
 *    dealEncounterCards, ...), which would otherwise re-open a walkthrough the
 *    player already skipped (see "Skip", below).
 *  - The `isActive` guard is load-bearing and must not be dropped. `launch` is
 *    NOT a no-op on an already-running scene in Phaser 4.3: it queues
 *    `SceneManager.start`, which for a scene in RUNNING..SLEEPING calls
 *    `sys.shutdown()` and then `sys.start()` — a full restart that would throw
 *    away this scene's accumulated beats and reveal cursor mid-phase. `run()`
 *    is no safer: a RUNNING scene falls through its sleeping/paused branches to
 *    the same `start()`. With the step-one condition above the guard is belt
 *    and braces today, but it is what makes the condition safe to loosen.
 *  - Everything else — reading the round, accumulating beats across the
 *    several `dispatch` calls one villain phase can span (a mid-phase pause
 *    means the phase resumes in a *later* command with its own `lastEvents`),
 *    noticing the phase ended, and closing itself — happens inside this scene
 *    by subscribing to the store directly. Board is told nothing back.
 *
 * COEXISTENCE WITH THE PENDING-CHOICE OVERLAY (`scenes/choice.ts`)
 * ---------------------------------------------------------------------------
 * Both overlays run in parallel over Board and may be open at once — most of
 * this screen's pauses *are* an open `PendingChoice`. `ChoiceOverlay` is
 * normally the one that actually collects the answer; this screen only
 * narrates, and shows the same "Auto-advance paused ..." label the choice
 * sheet also has available (`decisionLabel`/`pauseFor` share their
 * reasoning). Whenever a `pendingChoice` is open and `ChoiceOverlay` is
 * running, this scene keeps the choice sheet ordered above itself (checked
 * every frame — see `#orderAgainstChoice` for why a per-update check was not
 * enough), so the thing the player must act on is never hidden behind the
 * thing that's just narrating.
 *
 * The one exception is the inline interrupt window (D11/P09/L02,
 * `inlineInterruptFor`): when the open choice is the viewer's own
 * `chooseTriggers` and there is something legal to interrupt with, this
 * screen draws that card and its own "Play"/"Let it resolve" controls
 * *itself*, dispatching through `resolveChoice` exactly as the choice sheet
 * would (same option ids, same call) — so the log reads no differently
 * whichever surface answered it. In that one case this scene brings *itself*
 * to the top instead of the choice sheet, so its own buttons are the ones
 * that receive the click; the choice sheet is still running underneath
 * (unchanged, and still reachable the moment this screen closes) but this
 * panel's own background covers it, the same way any two full-bleed overlays
 * would.
 *
 * SKIP / DISMISS
 * ---------------------------------------------------------------------------
 * A villain phase the player has already read should not be a wall (PLAN.md).
 * "Skip" (button, top right) and Esc (or B on a pad) both fade this panel out and then call
 * `this.scene.stop()` (`#close`, `ui/transitions.ts`'s `OverlayMotion`) and do nothing else —
 * Board's own state is untouched, the actual game keeps
 * running underneath exactly as it would with this screen open. Because the
 * launch condition only fires on step one, skipping mid-phase does not get
 * this screen re-opened by a later step change in the same phase.
 *
 * FINISHING: THE HELD-OPEN RECAP (#117)
 * ---------------------------------------------------------------------------
 * This scene watches the same store Board does. Once the walkthrough reports `complete` and every beat it knows
 * about has been revealed, it draws the recap instead of the walkthrough panel (`ui/villain-recap-panel.ts`,
 * `view/villain-recap.ts`; mockups D3/T3/P4): what changed, then every card of the five steps in the order it
 * happened, with an AUTO-ADVANCE toggle, FULL LOG (the game log in this panel, `#drawLogView`) and START PLAYER PHASE.
 * What happens next is `settings.villainAutoAdvance` (`#syncTiming`):
 *  - "off" (default): nothing closes the recap on a timer; the player presses Start player phase (or Hide/Esc).
 *  - "afterPause": the recap closes itself after `VILLAIN_RECAP_PAUSE_MS`.
 *  - "on": no recap at all; the last beat gets one beat interval (`villainBeatIntervalMs`) and the screen closes.
 * Beats are revealed one per `villainBeatIntervalMs(villainBeatSpeed)`. The "before" half of the "what changed"
 * tiles is the game Board handed over at launch (`VillainPhaseLaunchData`). Because a whole phase can (and often
 * does) finish revealing between two store updates, `#syncTiming` re-checks from the reveal timer's own tick the
 * moment it catches up, not only from a fresh store update (a pre-2026-09-29 version hung there). Similarly, if
 * `state.game` disappears or the game ends (`state.game.outcome`), the scene stops itself without waiting to be told.
 *
 * ---------------------------------------------------------------------------
 * REDUCED MOTION
 * ---------------------------------------------------------------------------
 * The whole reason this screen exists is that the engine can hand over an
 * entire five-step phase in one burst (`view/villain-walkthrough.ts`), so
 * normally beats are revealed one at a time on a readable timer
 * (`view/villain-phase-reveal.ts`). Under reduced motion there is no timer:
 * every beat currently known is shown the instant it arrives, up to the next
 * stop the player asked for (a facedown card's Flip Encounter Card, a held
 * card's Next card, #342), and the player reads at their own pace rather
 * than a timer's — "no travel/animation; the beats still appear and the
 * player can step through" is satisfied because nothing is gated behind a
 * wait, only behind the player's own reading speed and the controls, which
 * work identically either way.
 */

import { GlyphHints, specsForShortcuts } from "../ui/glyph-hints.js";
import type { VillainPhaseSeed } from "../engine/host.js";
import { clearVillainPhaseMarker, seedVersionOf, walkthroughFromSeed } from "../view/villain-phase-resume.js";
import type { GlyphGround } from "../ui/input-glyph.js";
import { roomUndoOffOf } from "../view/room-strict.js";
import { primaryGlyphShown } from "../view/primary-activation.js";
import { pickGlyphSpecs } from "../view/input-glyph-model.js";
import { padPickBinding, padPickSlotOf } from "../view/pick-assign.js";
import { seatPeekChips, seatPeekLabel, seatShortcutOfPad } from "../view/seat-peek.js";
import { glyphsFitOverTable } from "../view/glyph-placement.js";
import { isSamePress } from "../view/press-settle.js";
import type { ShortcutId } from "../view/input-shortcuts.js";
import Phaser from "phaser";
import { addPressShield } from "../ui/press-shield.js";
import {
  cardOf,
  printsBoostAbility,
  type GameState,
  type InstanceId,
  type PendingChoice,
  type PlayerId,
} from "@mc/engine";
import { artFor, CARD_BACKS } from "../art/art-source.js";
import { drawFlipCard } from "../ui/flip-card.js";
import { cardArt, drawArt } from "../art/card-art.js";
import { gameDeps } from "../content/game-deps.js";
import { accent, border, hit, ink, signal, surface, typeRole } from "../tokens.js";
import { GuideStampGlide } from "../ui/guide-glide-run.js";
import { bindHoldTarget } from "../ui/hold-target.js";
import { textStyle } from "../ui/theme.js";
import { McScrollRegion } from "../ui/scroll-region.js";
import { McButton, fitText, fitWrapped, label, paintPanel } from "../ui/widgets.js";
import { flipPeekEdge, peekBannerLayout, peekEdge, peekMoveLabel } from "../view/peek-banner.js";
import { inspectModel } from "../view/inspect-model.js";
import type { FormFactor, Rect } from "../view/layout.js";
import { formFactorFor, isSmallScreen, sheetFormFactorFor } from "../view/layout.js";
import { drawGuideStrip, GUIDE_STRIP_HEIGHT } from "../ui/guide-strip.js";
import { abilityFaceOf } from "../view/board-model.js";
import { inPlayCounterNote, tileCounterNote } from "../view/choice-tile-notes.js";
import { costDamageWarningOf } from "../view/cost-damage-warning.js";
import { cardName, englishOptionLabelOf, playerName, seatName, shortSeatName } from "../view/names.js";
import { abilityFirst, sourceCardPanelFor } from "../view/choice-source-panel.js";
import { triggerLabel } from "../view/inspect-model.js";
import { SOURCE_STRIP_HEIGHT, sourceStripPlacement } from "../view/choice-source-panel-layout.js";
import { drawSourceCardPanel } from "../ui/source-card-panel.js";
import {
  boostHoldAt,
  boostHoldKey,
  boostOfHoldKey,
  encounterCardActivates,
  encounterHoldAt,
  railBodyTells,
  boostParagraphFirst,
  flipGateAt,
  flipLabel,
  flipTurningAt,
  reducedMotionRevealTo,
  revealOf,
  stepCaptionOf,
  type FlipInProgress,
  type Reveal,
  type RevealedStep,
} from "../view/villain-phase-reveal.js";
import {
  decisionReached,
  decisionTitleOf,
  outcomeEndsReplay,
  outcomeReleasable,
  seatHeadingName,
  tableAt,
  tableHoldOf,
} from "../view/villain-replay.js";
import type { VillainMotionPlan } from "../view/loose-villain-motion.js";
import {
  dockAsksInterrupt,
  dockPictures,
  askingDockHeight,
  sentenceDockHeight,
  VILLAIN_STAMPED_DOCK,
  stepPanelFits,
  stepPanelLayout,
  type StepPanelShape,
} from "../view/loose-villain-panel-layout.js";
import { choiceHeaderText, choiceSourceOf, promptTitleOf } from "../view/choice-source.js";
import { choiceRowsOf, isPlainChooseOne } from "../view/choice-option-rows.js";
import { unavailableOptionReasons } from "../view/ability-refusal.js";
import { aosOptionLabelOf } from "../view/board-secret-notes.js";
import { cardNameResolverOf, localizedShownLabel } from "../view/option-label-text.js";
import { isGroupChoice } from "../view/epic-lobby-model.js";
import { roomState } from "../platform/room.js";
import { drawStepPanel, type StepPanelAnswer, type StepPanelModel } from "../ui/loose-villain-panel.js";
import type { VillainCardMark } from "../ui/loose-villain-mark.js";
import {
  activationWords,
  attackOfActivation,
  attackOfDefend,
  boostNames,
  boostNoteOf,
  whoDefendsOf,
  damageFigure,
  defendMarkWords,
  defendFacts,
  defenderLabel,
  defendPickLines,
} from "../view/loose-villain-words.js";
import { phaseLogOf } from "../view/loose-villain-log.js";
import {
  stepPanelContent,
  stepPanelNeedsOf,
  type StepAction,
  type StepAnswer,
  type StepFacts,
} from "../view/loose-villain-panel-model.js";
import {
  boostsBetween,
  defenseBetween,
  leftBetween,
  motionStep,
  planVillainMotion,
  resolvedBetween,
} from "../view/loose-villain-motion.js";
import {
  activationHeadline,
  activationHiddenFace,
  breakdownLineOf,
  breakdownTotalFirstOf,
  breakdownOf,
  type Breakdown,
} from "../view/villain-breakdown.js";
import { preventionAmountOf, preventionPreviewOf } from "../view/interrupt-prevention.js";
import { activeVillainWording } from "../view/villain-active-change.js";
import { decisionAskOf, decisionNoticeOf, soleAnswerOf } from "../view/villain-decision-notice.js";
import { villainPhaseLayout } from "../view/villain-phase-layout.js";
import { boostCardsLayout, interruptSourceStrips } from "../view/villain-phase-boosts.js";
import { interruptCardsLayout } from "../view/villain-phase-interrupts.js";
import { mainSchemeCalloutOf, type MainSchemeCallout } from "../view/villain-main-scheme.js";
import { queuedActivationsOf, type QueuedSeat } from "../view/villain-queue.js";
import { teamStatusOf, type TeamStatusRow } from "../view/villain-team-status.js";
import {
  decisionLabel,
  activationBoostLineOf,
  advanceReveal,
  appendWalkthrough,
  emptyWalkthrough,
  walkthroughSeededFrom,
  defenderLineOf,
  inlineInterruptFor,
  offeredInterruptsOf,
  footSkipAnswers,
  footSkipSince,
  inlinePressAnswers,
  inlineShownFor,
  inlineConfirmLabel,
  inlinePickLabel,
  inlineSingle,
  interruptActionLabel,
  interruptName,
  livePicks,
  type InlineShown,
  toggleInlinePick,
  readyToAutoClose,
  recapPlacementFor,
  choiceHiddenBy,
  dealtByBeat,
  type ActivationBeat,
  type DealtBefore,
  type RecapPlacement,
  type InlineInterruptOption,
  type Pause,
  type StepStatus,
  type Walkthrough,
  type WalkthroughBeat,
  windowTitleOf,
  stepTitleOf,
} from "../view/villain-walkthrough.js";
import { villainDefendFocusOrder, villainPhaseFocusOrder, villainRailFocusOrder } from "../view/screen-focus.js";
import { appSession } from "../session.js";
import { activeReplay } from "../replay/replay-mode.js";
import { drawBoostSpotlight } from "../ui/boost-spotlight.js";
import { drawEncounterSpotlight, encounterSpotlightCardRect } from "../ui/encounter-spotlight.js";
import { spotlightSounds } from "../audio/spotlight-sounds.js";
import type { AnimationSound } from "../view/animation-sounds.js";
import {
  cardSpotlightEndAt,
  cardSpotlightInspect,
  cardSpotlightPress,
  cardSpotlightTimingOf,
  encounterFrameAt,
  encounterSpotlightAt,
  encounterTypeWordOf,
  spotlightShowedBeat,
  type CardSpotlight,
  type CardSpotlightTiming,
  type EncounterSpotlight,
  type EncounterTiming,
} from "../view/encounter-spotlight.js";
import { type BoostSpotlight, boostSpotlightAt, type SpotlightTiming } from "../view/boost-spotlight.js";
import type { SessionState } from "../store/session-store.js";
import { openPauseOverTable } from "./extra-input.js";
import { FocusRoute, type FocusStop } from "./focus-route.js";
import { tableLayoutShown } from "../table-layouts/index.js";
import { recapViewsOffered } from "../view/table-view-model.js";
import { inputDevice } from "../platform/input-device.js";
import { currentKeyboardHand } from "./board/input.js";
import { boardKeyActionOf, typingInTextField } from "../view/keyboard-intent.js";
import { eventOnce } from "../view/event-once.js";
import { VILLAIN_DOCK_CHANGED, type BoardScene } from "./board.js";
import type { ChoiceOverlay } from "./choice.js";
import { PLAY_SHEET_ANSWERING, playSheetAnswering, playSheetShown } from "../view/play-sheet.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import { statusCancelAllowed } from "./status-cancel-confirm.js";
import { destroyChildren } from "../ui/destroy-children.js";
import { OverlayMotion, slideIn, slideOut } from "../ui/transitions.js";
import {
  HoverPreview,
  hoverCardHitsOf,
  hoverCardIdsOf,
  hoverCardsOf,
  isMousePointer,
  noteHoverCard,
  resetHoverCards,
} from "../ui/card-hover-preview.js";
import { villainHoverArea } from "../view/card-hover.js";
import { slideOffset, villainSlideEdge, type SlideEdge, type VillainReview } from "../view/villain-review.js";
import { setChoiceDock, setChoiceSheetHost, type ChoiceSheetHost } from "../view/choice-dock.js";
import {
  decisionOptionIsCard,
  dockableDecision,
  villainDecisionDockLayout,
  villainDecisionTuckLabel,
  type VillainDecisionDockKind,
} from "../view/villain-decision-dock.js";
import { RECAP_SCROLL_SLOTS, drawVillainRecapPanel } from "../ui/villain-recap-panel.js";
import { villainRecapOf, type VillainRecap } from "../view/villain-recap.js";
import { recapListOf, recapListWordsOf } from "../view/villain-recap-list.js";
import { drawVillainRecapListPanel, type RecapListResult } from "../ui/villain-recap-list-panel.js";
import { recapMarginFor } from "../view/villain-recap-layout.js";
import { VariableListScroll } from "../view/variable-list-scroll.js";
import {
  VILLAIN_RECAP_PAUSE_MS,
  cardSizeFactor,
  flipDurationMs,
  villainBeatIntervalMs,
  type VillainRecapView,
} from "../settings.js";
import {
  confirmKeyPressesPhase,
  isLowDock,
  dockGrowFor,
  heldDockHeight,
  detailsDockHeight,
  type HeldDock,
  openDockHeight,
  villainBandOptions,
  villainDockWidthFor,
  villainPresentationFor,
  villainWideDockWidthFor,
  type VillainDockKind,
  bandGrowsTall,
} from "../view/villain-dock.js";
import { defendChoiceViewOf, type DefendChoiceView } from "../view/defend-choice.js";
import type { VillainSeatNote } from "../view/villain-seat-note.js";
import { defendNoteLinesOf, villainDefendLayout } from "../view/villain-defend-layout.js";
import { drawVillainDefendPanel } from "../ui/villain-defend-panel.js";
import { logTypeFor, logWithShownBeats, shownBeatsOf } from "../view/log-dock.js";
import { LogPanel, logCardInspect } from "./board/log.js";
import { splitFocusRing } from "./focus-ring-split.js";
import {
  dockHoldsInterrupt,
  villainBandLayout,
  villainRailLayout,
  villainTabLayout,
} from "../view/villain-rail-layout.js";
import { encounterStripOf, type EncounterStrip } from "../view/villain-encounter-strip.js";
import { villainHandTagsOf } from "../view/villain-hand-tags.js";
import { SEAT_AVATAR_READY } from "../ui/seat-avatar.js";
import { endOfTurnLine, type EndOfTurnDraws } from "../view/villain-end-of-turn.js";
import { gateTakebackOf } from "../view/end-turn-takeback.js";
import { t, tPlural } from "../i18n/translate.js";
import { seatContext, seatNoRewind } from "../view/seat-context.js";
import type { RoomVillainCursor } from "../live/room-state.js";
import { onRoomState, reportVillainCursor } from "../platform/room.js";
import { commandsToTakeIn } from "../view/villain-phase-catch-up.js";
import { heldElsewhere, narrationViewer } from "../view/seat-gate.js";
import {
  cursorFor,
  followPlan,
  boostSpotlightShows,
  BoostStandDowns,
  followsHost,
  followsHostNow,
  hostCursorOf,
  pacingOf,
  phaseKeyOf,
} from "../view/villain-pacing.js";
import { whoseTurnOf } from "../view/whose-turn.js";
import { handVisibleHere } from "./hand-privacy-here.js";
import { tableCardModelOf } from "./table-card-model.js";
import {
  abilityName,
  drawInterruptAnswer,
  drawVillainRailPanel,
  happeningDebug,
  interruptTagWords,
  nevermindLabel,
  type RailBody,
  type RailGate,
} from "../ui/villain-rail-panel.js";
import { fillCardShape } from "../ui/card-frame.js";

/** What Board hands over when it opens the walkthrough: the game as it stood before the command that began the phase. */
export interface VillainPhaseLaunchData {
  readonly before: GameState | null;
  /** The log's cards a surge dealt and not yet revealed, as of before this command (`LogState.surgeDealt`). */
  readonly surgeDealt?: readonly InstanceId[];
  /** The log's encounter cards dealt facedown before this command by anything but step 3 or a surge (issue #984). */
  readonly dealtBefore?: readonly DealtBefore[];
  /**
   * Who drew what as the player phase ended (the draw up to hand size), which the Board folds across the commands a
   * refill can span (`view/villain-end-of-turn.ts`). Absent for a review.
   */
  readonly endOfTurn?: EndOfTurnDraws | null;
  /** Reopen a finished phase's recap for review from the Board's drawer handle (`view/villain-review.ts`). */
  readonly review?: VillainReview;
  /**
   * A reload brought the game back mid-phase (issue #989): the phase the save already resolved, its commands from the one
   * that began it. The walkthrough starts with the beats those commands produced, as if it had watched them live.
   */
  readonly seed?: VillainPhaseSeed;
}

const totalBeatsOf = (walkthrough: Walkthrough): number =>
  walkthrough.steps.reduce((sum, step) => sum + step.beats.length, 0);

/** Which seat the current activation is aimed at ("SEAT 3 · TARGETED", L02) — null outside an activation. */
function activationTargetOf(activation: ActivationBeat | null): PlayerId | null {
  if (!activation) return null;
  return activation.kind === "attack" ? activation.attackedPlayerId : activation.playerId;
}

/** "Black Panther — Klaw activates · Weapons Runner activates (will be cancelled by stun)". */
function queuedSeatLine(seat: QueuedSeat, state: GameState, viewer: PlayerId | null): string {
  const parts = seat.activations.map((a) => {
    const name = cardName(state, a.instanceId);
    return a.cancelledBy ? t(`villainPhase.cancelledBy.${a.cancelledBy}`, { name }) : name;
  });
  return `${shortSeatName(state, seat.playerId, viewer)} — ${parts.join(" · ")}`;
}

/** The narrowest title the docked decision's header draws; narrower (a phone), the chrome's own line says it. */
const DOCKED_DECISION_TITLE_MIN = 160;
/** The shortest band the docked recap's story strip reads in; shorter, the table was too short to grow it. */
const RECAP_BAND_MIN_HEIGHT = 360;

/** How long a growing dock may stay too small for the docked defend before the sheet takes the decision. */
const DOCK_GROW_GRACE_MS = 600;

/** Below this height the inline interrupt panel lays out sideways (`#drawInterrupt`). */
const INTERRUPT_SHORT_PANEL = 300;

/** The same state with no open decision, for a walkthrough that is only watching. */
function withoutDecision(state: SessionState): SessionState {
  const game = state.game;
  if (!game?.pendingChoice) return state;
  return { ...state, game: { ...game, pendingChoice: null } };
}

/** A reveal cursor that jumps further than this has caught up, not stepped on. */
const MOST_BEATS_MOVED = 4;
/** The most defend answers the step panel stands side by side. */
const MOST_DEFENDERS_IN_A_ROW = 5;

/** Each boost card turned up so far, by name with its icons: its picture alone says neither. */
function boostNotesOf(game: GameState, activation: ActivationBeat | null, shown: readonly InstanceId[]): string[] {
  return shown.map((id) => {
    return boostNoteOf(
      cardName(game, id),
      activation?.boosts.find((entry) => entry.instanceId === id),
    );
  });
}

/** An order of the enemies as the sheet names it: what is ordered, the card asking, and who decides. */
function orderWords(
  game: GameState,
  choice: PendingChoice,
  viewer: PlayerId | null,
): { headline: string; line: string; decider: string | null } {
  const ids = choice.options.flatMap((option) => (option.ref.kind === "card" ? [option.ref.instanceId] : []));
  const villains = ids.filter((id) => cardOf(game, id)?.type === "villain").length;
  const minionChoice = choice.prompt.kind === "chooseMinionToActivate";
  const title = minionChoice
    ? t("choice.title.chooseMinionToActivate")
    : villains === ids.length
      ? t("villain.steps.orderVillains")
      : villains === 0
        ? t("villain.steps.orderMinions")
        : t("choice.title.orderEnemies");
  // A minion engaged with a player attacks their hero and schemes against their alter-ego (RRG "Activation").
  const activation =
    choice.prompt.kind === "orderEnemies"
      ? choice.prompt.activation
      : game.players.find((player) => player.playerId === choice.playerId)?.identity.form === "hero"
        ? "attack"
        : "scheme";
  return {
    headline: choiceHeaderText(game, choice, gameDeps(), title),
    line: t(`villain.steps.order.${minionChoice ? "one" : "all"}.${activation}`),
    decider:
      game.players.length > 1
        ? `${shortSeatName(game, choice.playerId, null)} — ${decisionLabel(choice, game, viewer)}`
        : null,
  };
}

export class VillainPhaseOverlay extends Phaser.Scene {
  #walkthrough: Walkthrough = emptyWalkthrough(1);
  #revealed = 0;
  #version = -2;
  #state: SessionState | null = null;

  /** The game this screen tells. While the phase is watched again a decision open by now waits, as it does on the recap. */
  get #latest(): SessionState | null {
    return this.#state && this.#watchingAgain() ? withoutDecision(this.#state) : this.#state;
  }

  set #latest(state: SessionState | null) {
    this.#state = state;
  }

  #unsubscribe: (() => void) | null = null;
  #revealTimer: Phaser.Time.TimerEvent | null = null;
  #closeTimer: Phaser.Time.TimerEvent | null = null;
  #buttons: McButton[] = [];
  /** The key and button glyphs on the phase's controls (`ui/glyph-hints.ts`), desktop and tablet landscape only. */
  #hints!: GlyphHints;
  /** The stop key of this draw's primary commit (Start, Answer, Continue, Resolve): what Enter / A presses unfocused. */
  #primaryStop: string | null = null;
  /** The stop X (G) presses: the panel's second answer, or null when it has none right now. */
  #secondaryStop: string | null = null;
  /** The docked defend panel's direct picks: the slot a combo means (`view/pick-assign.ts`) to what pressing it does. */
  #pickTaps = new Map<number, () => void>();
  #route: FocusRoute | null = null;
  /**
   * What the pad's View and R3 (and the P and X keys) do on the docked decision this draw: its tuck / PEEK control and
   * its EXPAND control. Set by the draw that shows those controls, so a press never reaches a control that is not there.
   */
  #padPeek: (() => void) | null = null;
  #padExpand: (() => void) | null = null;
  #motion = new OverlayMotion();
  /** The game before the phase began, for the recap's "what changed" tiles. */
  #before: GameState | null = null;
  /** One scroll position per recap steps region, kept across redraws. */
  #recapScrolls: VariableListScroll[] = Array.from({ length: RECAP_SCROLL_SLOTS }, () => new VariableListScroll());
  /** The recap list's scroll position, and its region while it is on screen, for the right stick. */
  #recapListScroll = new VariableListScroll();
  #recapRegions: readonly McScrollRegion[] = [];
  #hover: HoverPreview | null = null;
  /** When the recap began sliding in, for a redraw mid-slide. */
  #recapShownAt: number | null = null;
  /** When the docked phase began sliding in, for a redraw mid-slide (`ui/transitions.ts#slideIn`). */
  #slideStartedAt: number | null = null;
  /** The edge the docked phase stands on, for its way out. */
  #dockEdge: SlideEdge = "right";
  /** Reopened from the Board's drawer handle: a finished phase's recap, read-only, with Close. */
  #review: VillainReview | null = null;
  /** HIDE ▸ on the docked rail: the table takes the whole width and the phase keeps a handle to come back. */
  #hidden = false;
  /** The decision open when the player hid the rail; a new one of their own brings the rail back. */
  #hiddenChoice: string | null = null;
  /** How the phase was drawn last (`view/villain-dock.ts`), for the debug hook and the dump. */
  #presentation: VillainDockKind | "hidden" = "full";
  /** `#presentation` is "full" only until the open interrupt is answered (`dockHoldsInterrupt`). */
  #dockTooLow = false;
  /** False until this phase's first draw has set `#presentation`; before that the hold asks `#dockedShape` instead. */
  #shaped = false;
  /**
   * START VILLAIN PHASE has been pressed (the owner's call, 2026-10-14): with Auto-advance off, the docked phase opens
   * on its five steps and waits for the player before anything plays (`#gateEligible`).
   */
  #started = false;
  /** Nevermind rewound the End turn that began this phase: closing it keeps no recap for a phase that never happened. */
  #tookBack = false;
  /** Who drew what as the player phase ended, read off the command that began this phase. */
  #endOfTurn: EndOfTurnDraws | null = null;
  /** Decisions the player chose to answer from the phase's notice (ANSWER ▸): their sheet may come up. */
  #answered = new Set<string>();
  /** Decisions with one candidate the phase has already answered itself (`#autoAnswerSole`). */
  #soleAnswered = new Set<string>();
  /** When each held decision's notice first appeared, for its slide in. */
  #noticeShownAt = new Map<string, number>();
  /** The inline interrupt window on screen and when it first appeared, so a fresh one ignores a stray press (#253). */
  #inlineShown: InlineShown | null = null;
  /** The same for the step panel's question who defends. */
  #defendShown: InlineShown | null = null;
  /** A key was pressed here after the mouse last moved or pressed: the ring is what this player follows. */
  #byKeys = false;
  /** PEEK AT TABLE on a phone or tablet in portrait (P3): the board's tabs show, the phase keeps a banner. */
  #peeking = false;
  /** The choice whose cost warning already brought the panel out of a peek. */
  #costWarnedFor: string | null = null;
  /** Encounter cards the player has moved past under "Hold encounter cards" (`#heldCard`). */
  #released = new Set<string>();
  /** Facedown encounter cards the player has flipped (`#flipGate`, #287). */
  #flipped = new Set<string>();
  /**
   * Boost card flips (#1388) and encounter card reveals (#1531) already spotlit this phase, by `boostHoldKey` and
   * `encounterSpotlightKey`, so each plays once.
   */
  #spotlit = new Set<string>();
  readonly #standDowns = new BoostStandDowns();
  /**
   * The card spotlight playing now (a boost card's or an encounter card's) and when it began, so a redraw mid-way
   * recreates it where it had got to. `at` is the reveal cursor the card came up on: the panel under the spotlight is
   * drawn one beat before it.
   */
  #spotlight: {
    readonly spot: CardSpotlight;
    readonly at: number;
    readonly startedAt: number;
    readonly timing: CardSpotlightTiming;
    /** The sounds it has made, on a table of loose cards (`view/spotlight-motion.ts`). */
    readonly sounded: Set<AnimationSound>;
  } | null = null;
  #spotlightTimer: Phaser.Time.TimerEvent | null = null;
  /** The main scheme callout this draw put up, if any: where a scheme's boost number lands under a full-screen phase. */
  #mainSchemeRect: Rect | null = null;
  /** The flip in progress: its card and when it began, so a redraw mid-turn recreates the card where it had got to. */
  #flip: FlipInProgress | null = null;
  #flipTimer: Phaser.Time.TimerEvent | null = null;
  /** Where this draw docked the open decision's sheet (#231), published to the sheet once the draw is done. */
  #decisionDock: Rect | null = null;
  /** The interrupt window the player sent to the full screen with "All details": what the step panel had cut. */
  #detailsFor: string | null = null;
  /** Defend decisions the player sent to the full-screen sheet (EXPAND) instead of the docked panel. */
  #expanded = new Set<string>();
  /** The decisions the player sent to the full-screen sheet with EXPAND (not ones too big for the dock): COLLAPSE brings them back. */
  #userExpanded = new Set<string>();
  /** The defender picked so far in the docked defend panel, for the decision it belongs to. */
  #defendPick: { readonly choiceId: string; readonly optionId: string } | null = null;
  /** EXPAND on the docked recap: today's full-screen recap instead. */
  #recapExpanded = false;
  /** The game frame EXPAND / COLLAPSE / PEEK last changed the decision's shape (`view/press-settle.ts`). */
  #lastToggleFrame: number | null = null;
  /**
   * The player toggled to the game log (issue #550): it takes the phase's panel, and the phase waits where it was until
   * they toggle back, so nothing plays past them unread. Any decision they left stays open, tucked away.
   */
  #logView = false;
  /** The controller has stepped the log's mark, so its activate press is for what is marked and no longer for BACK. */
  #logStepped = false;
  readonly #logPanel = new LogPanel(() => this.#draw(), {
    hoverRect: () => this.#hover?.shownRect ?? null,
    onInspectCard: (cardId, face) => this.scene.launch(SCENES.inspect, logCardInspect(cardId, face)),
  });
  /** Stops listening to the room (the host's cursor, for a following guest's screen). */
  #roomOff: (() => void) | null = null;
  /** The host's heartbeat of its cursor, so a room that woke and forgot it hears it again. */
  #cursorBeat: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super({ key: SCENES.villainPhase });
  }

  create(data?: VillainPhaseLaunchData): void {
    this.#hints = new GlyphHints(this);
    this.#motion = new OverlayMotion();
    this.#before = data?.before ?? null;
    this.#recapScrolls.forEach((scroll) => scroll.reset());
    this.#recapListScroll.reset();
    this.#walkthrough = walkthroughSeededFrom(1, data?.surgeDealt, data?.dealtBefore);
    this.#revealed = 0;
    this.#again = false;
    // A fresh phase moves from its first beat (under reduced motion the first draw is already well into it); one brought
    // back, resumed or read again, lands with nothing moving.
    this.#movedTo = data?.seed || data?.review ? null : 0;
    this.#lastMotion = null;
    this.#armed = null;
    this.#dockOpen = false;
    this.#heldDock = null;
    this.#standDowns.forget();
    this.#dockMenu = false;
    this.#footSkipSince = null;
    this.#version = -2;
    if (data?.seed && !data.review) {
      this.#walkthrough = walkthroughFromSeed(
        data.seed,
        1,
        data.surgeDealt,
        this.#viewer(appSession().store.state),
        data.dealtBefore,
      );
      // The store already stands at the end of the seed's commands: nothing more to take in until the next command.
      this.#version = seedVersionOf(data.seed);
    }
    this.#hidden = false;
    this.#hiddenChoice = null;
    this.#presentation = "full";
    this.#dockTooLow = false;
    this.#shaped = false;
    this.#released = new Set();
    this.#flipped = new Set();
    this.#spotlit = new Set();
    this.#spotlight = null;
    this.#spotlightTimer = null;
    this.#flip = null;
    this.#flipTimer = null;
    this.#detailsFor = null;
    this.#expanded = new Set();
    this.#userExpanded = new Set();
    this.#defendPick = null;
    this.#sheetPick = null;
    this.#recapExpanded = false;
    this.#peeking = false;
    this.#pickAside = null;
    this.#pickFlying = false;
    this.#costWarnedFor = null;
    this.#logView = false;
    this.#logPanel.reset();
    this.#slideStartedAt = null;
    this.#recapShownAt = null;
    this.#started = false;
    this.#tookBack = false;
    this.#answered = new Set();
    this.#soleAnswered = new Set();
    this.#noticeShownAt = new Map();
    this.#inlineShown = null;
    this.#defendShown = null;
    this.#cursorBeat = null;
    this.#endOfTurn = data?.review ? null : (data?.endOfTurn ?? null);
    this.#review = data?.review ?? null;
    if (this.#review) {
      // A finished phase, read back: everything shown, nothing paced, nothing more to collect.
      this.#walkthrough = this.#review.walkthrough;
      this.#revealed = totalBeatsOf(this.#walkthrough);
      this.#before = this.#review.before;
    }

    // The table takes no game action until the player starts the player phase (or skips).
    this.#boardScene()?.setVillainPhaseOpen(true);
    // The route before the subscribe, which runs the first draw: a route made after it missed that draw's stops, so
    // until something else redrew the panel the pad could reach only the top bar's buttons, never START.
    // Keyboard and pad: Tab to Continue or Skip, Enter presses, Escape skips.
    // The choice sheet collects answers over this screen, and Inspect can open
    // over both; while either is up it owns input — Escape used to skip the
    // walkthrough from under an open decision.
    // A boost card spotlight (#1388) is on top of the choice sheet while it plays, so it keeps the keys and the pad.
    const blocked = (): boolean =>
      (this.scene.isActive(SCENES.choice) && !this.#placement().recapOnTop && this.#spotlight === null) ||
      this.scene.isActive(SCENES.inspect) ||
      this.scene.isActive(SCENES.pause) ||
      this.scene.isActive(SCENES.tableView) ||
      // The only-option notice (#412) owns Escape: closing it must not also skip the walkthrough.
      this.scene.isActive(SCENES.optionNotice) ||
      this.scene.isActive(SCENES.replayMenu) ||
      // Opened from the table docked beside this phase: the pile owns Escape and B while it is up.
      this.scene.isActive(SCENES.pileView) ||
      this.scene.isActive(SCENES.deckLeft) ||
      this.scene.isActive(SCENES.schemeFan) ||
      // The sheet of cards in play, in view over this phase. Not while it waits hidden for the walkthrough.
      playSheetShown();
    this.#route = new FocusRoute(this, {
      blocked,
      // Esc / B on the START gate is Nevermind when End turn can still be taken back; otherwise it hides the phase.
      onCancel: () => {
        // Esc / B over a boost card spotlight (#1388) skips the spotlight only, never the whole phase.
        if (this.#spotlight !== null) return this.#continueSpotlight();
        // Looking at a teammate's side from the docked table's View (#1237): Esc / B goes back to the deciding seat first.
        if (appSession().store.state.peekSeat !== null && !this.#peeking) appSession().store.endSeatPeek();
        else if (this.#logView) this.toggleLog();
        else if (this.#nevermindTarget() !== null) void this.#nevermind();
        else this.#skip();
      },
      primary: () => this.#primaryStop,
      onToggle: () => {
        if (this.#spotlight === null && this.#secondaryStop !== null) this.#route?.pressStop(this.#secondaryStop);
      },
      onFocusChange: () => this.#hints.refresh(),
      // The recap's list goes line by line, scrolled out of sight or not, and Up from its top reaches the switch.
      page: {
        active: () => this.#recapView() === "list" && this.#recapRegions.length > 0,
        has: (key) => key.startsWith("recap-line:"),
        above: () => "recap-view",
      },
      // The log's close button is in the DOM, over the canvas: its ring is too.
      ring: (ringScene, color) => splitFocusRing(ringScene, color, () => this.#logView),
      // The docked defend's options each wear a combo (RT + A ...): hold a trigger or a bumper and press a face button.
      picks: {
        onLayer: (layer) => this.#hints.setLayer(layer),
        onLayerPress: (layer, index) =>
          this.#spotlight === null && this.#pickTaps.get(padPickSlotOf(layer, index) ?? -1)?.(),
        // The docked table's team rail keeps its View (#1237): LB + a face button views that seat, as on the table.
        active: () => this.#pickTaps.size > 0 || (this.#boardScene()?.hasSeatViews() ?? false),
        onBumper: (bumper) => this.#hints.setBumper(bumper),
        onBumperPick: (bumper, index) => {
          if (this.#spotlight !== null) return;
          const tap = this.#pickTaps.get(padPickSlotOf(bumper, index) ?? -1);
          if (tap) return tap();
          const shortcut = seatShortcutOfPad(bumper, index);
          if (shortcut?.kind === "view") this.#pressSeatView(shortcut.seat);
        },
      },
      // Start is "forward": it starts the phase (or continues) when that gate is up, and opens Pause otherwise.
      onPause: () => {
        // The gate's own button is "forward" even if the primary was not noted this draw: Start never opens Pause over it.
        if (this.#route?.pressPrimary() || this.#route?.pressStop("start") || this.#route?.pressStop("answer")) return;
        openPauseOverTable(this);
      },
      onView: () => this.padPeek(),
      onLog: () => this.toggleLog(),
      // Y / the Inspect key over a spotlit card opens its Inspect sheet; in the log view it opens the card name the log
      // marks (#1340), wherever the focus is.
      onInspect: () =>
        this.#spotlight !== null
          ? this.#inspectSpotlight()
          : this.#logView
            ? this.#logPanel.inspectCued()
            : this.#inspectAnswer(),
      // Left and right step the marked name.
      onSideways: (step) => this.#spotlight === null && this.#logView && this.#stepLog(this.#logPanel.moveCue(step)),
      onExpand: () => this.padExpand(),
      onScroll: (_dx, dy) => {
        if (this.#spotlight !== null) return;
        this.#logPanel.onPadScroll(dy);
        for (const region of this.#recapRegions) region.scrollByPx(dy);
      },
    });
    // F1-F4, the docked table's team rail View (#1237): the table's own keys are held while this phase is up.
    const firstDelivery = eventOnce();
    for (const event of ["pointermove", "pointerdown"]) this.input.on(event, () => (this.#byKeys = false));
    this.input.keyboard?.on("keydown", () => (this.#byKeys = true));
    this.input.keyboard?.on("keydown", (event: KeyboardEvent) => {
      if (!firstDelivery(event) || blocked() || typingInTextField(event) || this.#spotlight !== null) return;
      const shortcut = boardKeyActionOf(event, currentKeyboardHand());
      if (shortcut?.kind === "seatView" && this.#pressSeatView(shortcut.seat)) event.preventDefault();
      // P / G, "confirm the open decision": the docked panel's forward button, as Start presses it on a pad.
      const docked = this.#confirmKeyHere();
      if (shortcut?.kind === "confirm" && docked && this.#route?.pressPrimary()) event.preventDefault();
    });
    const { store } = appSession();
    // Before the subscribe, which runs the first draw (or closes at once, drawing nothing): the last run's cards go.
    resetHoverCards(this);
    // A replay answers no decision: the walkthrough narrates the phase straight through, and the table behind it
    // shows the choice that was pending (the replay's next command is its answer).
    this.#unsubscribe = store.subscribe((state) => this.#onState(activeReplay() ? withoutDecision(state) : state));
    const onResize = (): void => this.#draw();
    // A guest whose screen follows the host's (`view/villain-pacing.ts`) moves when the host's cursor does.
    let cursorSeen = seatContext()?.room.villainCursor ?? null;
    this.#roomOff = onRoomState((room) => {
      if (room.villainCursor === cursorSeen) return;
      cursorSeen = room.villainCursor;
      // `#followsRoom`, not `#following`: a cursor that went away may hand the screen to the guest (#1017).
      if (!this.#followsRoom() || this.#motion.leaving) return;
      this.#syncTiming();
      this.#draw();
    });
    // The host tells the room where its screen is every so often, whatever changed, so a room that woke hears it again.
    if (!this.#review && !activeReplay()) {
      this.#cursorBeat = this.time.addEvent({
        delay: 15_000,
        loop: true,
        callback: () => this.#publishCursor(false, true),
      });
    }
    // A boost card's scan is requested lazily and may not have arrived on the
    // first draw; without this the panel stays blank until something else
    // happens to redraw the scene.
    const artOff = cardArt(this).onArrived(() => this.#draw());
    // A hero picture for a seat's avatar (`ui/seat-avatar.ts`) arrives the same way.
    this.events.on(SEAT_AVATAR_READY, onResize);
    /**
     * The resize listener MUST be removed on shutdown.
     *
     * `this.scale` is the *game's* emitter, not the scene's, so it outlives
     * every scene and keeps whatever is registered on it. An overlay that is
     * launched and stopped on every decision therefore added a listener per
     * open, each closure retaining a dead scene and, through it, the game
     * state, the view models and the card-art textures — a heap that reached
     * 3.5 GB in one session. It also crashed: a resize would eventually reach
     * a torn-down scene and draw into systems that no longer exist.
     */
    this.scale.on("resize", onResize, this);

    // The mouse hover popover over the phase's own cards (the enemy, the revealed card, the interrupt card, the
    // recap's thumbnails), as on the table: the cards' rects are noted as they are drawn (`noteHoverCard`). The first
    // draw, which `store.subscribe` above already ran, noted them: a reset here emptied them.
    this.#hover = new HoverPreview(this, {
      // One entry per picture: the recap shows the villain once per attack, and its steps scroll without a redraw.
      hits: () => hoverCardHitsOf(this),
      // A card name in the game log opened inside the phase (issue #1340).
      // And the spotlit encounter card (#1531), noted by its card id: the table's game still has it facedown.
      cardIds: () => {
        const spotlit = hoverCardIdsOf(this);
        const logged = this.#logPanel.hoveredCards();
        return spotlit.size === 0 ? logged : new Map([...logged, ...spotlit]);
      },
      skipLarge: false,
      area: (pointer) => {
        const { width, height } = this.scale.gameSize;
        const overlays = Object.values(SCENES).filter(
          (key) =>
            key !== SCENES.board &&
            key !== SCENES.replayTransport &&
            key !== SCENES.music &&
            !CHROME_SCENES.has(key) &&
            key !== SCENES.villainPhase &&
            key !== SCENES.choice &&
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
    if (__MC_TEST_HOOKS__) {
      // The e2e hover check: every card picture the popover can open over, and which one it shows.
      (window as unknown as { __mcVillainHoverDebug?: unknown }).__mcVillainHoverDebug = {
        hits: () => {
          const { game, perspectiveId } = appSession().store.state;
          // A facedown card has no popover (it shows nothing the table doesn't), so the check skips it.
          return hoverCardHitsOf(this).map((hit) => ({
            ...hit,
            hidden: !game || perspectiveId === null || tableCardModelOf(game, hit.id, perspectiveId).hidden,
          }));
        },
        shown: () => this.#hover?.shownKey ?? null,
      };
    }
    // The Board tweens the dock's width as it widens for a defend or the recap, and says so on each step: the panel is
    // redrawn against the rectangle it has now, so it grows with the table (no slide-in again: that is keyed to when the
    // phase first appeared).
    const board = this.#boardScene();
    const onDockStep = (): void => {
      if (!this.#motion.leaving) this.#draw();
    };
    board?.events.on(VILLAIN_DOCK_CHANGED, onDockStep);
    this.game.events.on(PLAY_SHEET_ANSWERING, onDockStep);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      board?.events.off(VILLAIN_DOCK_CHANGED, onDockStep);
      this.game.events.off(PLAY_SHEET_ANSWERING, onDockStep);
      this.#hover?.destroy();
      this.#hover = null;
      // Give the table its whole width, its own hand tags and its actions back, whatever closed the phase.
      this.#boardScene()?.setVillainPhaseOpen(false);
      this.#boardScene()?.setVillainReplay(null);
      this.#boardScene()?.setVillainDock(null);
      this.#boardScene()?.setVillainMarks([]);
      this.#boardScene()?.setVillainSeatNote(null);
      this.#boardScene()?.setVillainHandTags(null);
      // An open decision goes back to the full-screen sheet with the phase gone, and nothing to collapse back into.
      this.#decisionDock = null;
      this.#publishDecisionDock();
      setChoiceSheetHost(null);
      // A game that ended while the phase was replaying goes on to its outcome screen now.
      this.#boardScene()?.releaseOutcome();
      this.scale.off("resize", onResize, this);
      this.events.off(SEAT_AVATAR_READY, onResize);
      this.#unsubscribe?.();
      this.#unsubscribe = null;
      this.#roomOff?.();
      this.#roomOff = null;
      this.#cursorBeat?.remove();
      this.#cursorBeat = null;
      // Whatever closed the phase, the guests following it close with it.
      this.#publishCursor(true);
      artOff();
      this.#revealTimer?.remove();
      this.#revealTimer = null;
      this.#closeTimer?.remove();
      this.#closeTimer = null;
      this.#spotlightTimer?.remove();
      this.#spotlightTimer = null;
      // Clear the headless click-through hook with the scene — otherwise a script that polls
      // `__mcVillainPhaseDebug` after this overlay closes would keep reading the last frame's rects.
      if (__MC_TEST_HOOKS__) {
        delete (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug;
        delete (window as unknown as { __mcVillainHoverDebug?: unknown }).__mcVillainHoverDebug;
        delete (window as unknown as { __mcBoostSpotlightDebug?: unknown }).__mcBoostSpotlightDebug;
      }
    });
  }

  /**
   * What happens when the phase has been shown: the player's setting, except in a replay, which plays on by itself
   * ("on": the last beat gets one beat interval and the screen closes), so autoplay never waits for a Start player phase.
   */
  #autoAdvance(): "off" | "afterPause" | "on" {
    // A following guest's screen never closes itself on a timer: the host's closing is what closes it.
    if (this.#following()) return "off";
    return activeReplay() ? "on" : appSession().settings.villainAutoAdvance;
  }

  /**
   * This screen follows the host's (`LobbySettings.villainPacing` `host`): a seated guest's, live. It shows beats as far
   * as the host has, has no Next, Flip, Start or Auto-advance of its own, and closes when the host's does. A review and a
   * replay are the player's own and never follow.
   */
  #following(): boolean {
    // Watching again is this player's own, wherever the host is.
    if (this.#watchingAgain()) return false;
    if (!this.#followsRoom()) return false;
    // Nothing of the host's left to follow once the phase is over here: play on alone rather than wait for Skip (#1017).
    return followsHostNow({
      followsRoom: true,
      cursor: this.#hostCursor(),
      // Before the first state arrives nothing is known to be over.
      phaseOver: !!this.#latest?.game && this.#latest.game.step.phase !== "villain",
      complete: this.#walkthrough.complete,
    });
  }

  /** The lobby says the host leads this (guest's, live) screen, whether or not there is a cursor to follow right now. */
  #followsRoom(): boolean {
    if (this.#review || activeReplay()) return false;
    return followsHost(seatContext());
  }

  /** Who the store shows acting: what this screen lets the player answer is keyed on them, never on the narration. */
  #actor(): PlayerId | null {
    return this.#latest?.perspectiveId ?? null;
  }

  /**
   * Whose eyes the phase's narration reads through: in a room, this device's own hero rather than whoever must act, so
   * another seat's defend reads "Rhino attacks Ava's hero · Ava declares a defender", not "you" (#1017).
   */
  #viewer(state: { readonly perspectiveId: PlayerId | null }): PlayerId | null {
    const room = seatContext();
    return narrationViewer(room?.room ?? null, state.perspectiveId, room?.seatGame ?? false);
  }

  /** The host's cursor, when it is about this phase (a cursor left from another phase is ignored). */
  #hostCursor(): RoomVillainCursor | null {
    return cursorFor(seatContext()?.room.villainCursor ?? null, phaseKeyOf(this.#walkthrough.round));
  }

  /**
   * A decision for this device's own seat is open and the walkthrough is parked on it: a defend, an interrupt. It reaches
   * the guest at once, whatever the pacing, so the game never waits on a screen that has not been shown the beats.
   */
  #choiceDueForMe(): boolean {
    const choice = this.#latest?.game?.pendingChoice;
    return !!choice && this.#walkthrough.pausedAt !== null && !this.#heldChoice();
  }

  /** The room's copy of where this (host) screen is: on the Start gate, showing beats, or closed. */
  #publishCursor(closed: boolean, again = false): void {
    if (this.#review || activeReplay() || !this.#latest?.game) return;
    if (!closed && this.#motion.leaving) return;
    const room = seatContext();
    if (!room || room.seatGame || room.room.role !== "host" || pacingOf(room.room.settings) !== "host") return;
    const cursor = hostCursorOf({
      key: phaseKeyOf(this.#walkthrough.round),
      // Watching again is this screen's own: a guest's stays on the recap.
      revealed: this.#again ? totalBeatsOf(this.#walkthrough) : this.#revealed,
      waitingToStart: this.#waitingToStart(),
      closed,
    });
    reportVillainCursor(cursor.key, cursor.at, cursor.state, again);
  }

  /** A following guest's screen takes its place from the host's cursor (`followPlan`). */
  #syncFollow(): void {
    this.#revealTimer?.remove();
    this.#revealTimer = null;
    this.#closeTimer?.remove();
    this.#closeTimer = null;
    const total = totalBeatsOf(this.#walkthrough);
    const plan = followPlan({ cursor: this.#hostCursor(), total, choiceDue: this.#choiceDueForMe() });
    if (plan.closed) {
      this.#close();
      return;
    }
    // Beats once shown stay shown, and once started the phase does not go back to waiting.
    this.#started = this.#started || !plan.waiting;
    this.#revealed = Math.max(this.#revealed, plan.reveal);
    // A game that ended inside the phase: once every beat is shown, the last gets a moment, then Game Over, whatever
    // the host's screen does.
    if (this.#latest?.game?.outcome && outcomeReleasable(this.#revealed, total)) {
      this.#closeTimer = this.time.delayedCall(VILLAIN_RECAP_PAUSE_MS, () => this.#close());
    }
  }

  /**
   * Whether autoplay of a replay must wait: the beats are still being shown, or the phase is shown and about to close
   * itself. A phase paused on a decision with every beat so far shown does not hold it: the replay's next command is the
   * answer. A replay closes a finished phase itself under reduced motion too (`#syncTiming`), so a finished phase holds
   * it until it has closed: the replay never steps on under a phase still up (#892).
   */
  replayHolds(): boolean {
    if (this.#motion.leaving) return true;
    if (this.#review) return false;
    if (this.#revealed < totalBeatsOf(this.#walkthrough)) return true;
    return this.#walkthrough.complete;
  }

  /** A reopened, finished phase (the Board's drawer handle), as opposed to the live replay. */
  isReview(): boolean {
    return this.#review !== null;
  }

  #skip(): void {
    if (this.#watchingAgain()) return this.#endWatchAgain();
    this.#leaveRecap();
  }

  /** The recap's own way out. Just back from Watch again it does not answer yet: a quick two on Skip must not end it. */
  #leaveRecap(): void {
    if (this.#again && !footSkipAnswers(this.#backAt, this.time.now)) return;
    this.#close();
  }

  /** Watch again was pressed for the phase on screen. */
  #again = false;
  /** When the recap came back after it; null while the phase plays again. */
  #backAt: number | null = null;
  #againAt = 0;

  /** The step panel's Log, where Watch again was a moment ago: the second tap of a quick two does not open it. */
  #pressLog(): void {
    if (!this.#again || footSkipAnswers(this.#againAt, this.time.now)) this.toggleLog();
  }

  #watchingAgain(): boolean {
    return this.#again && this.#revealed < totalBeatsOf(this.#walkthrough);
  }

  /**
   * The recap's Watch again: on a table of loose cards the finished phase plays over from its first beat, by itself,
   * and comes back to the recap. A guest following the host may too, at their own pace. Not where it could not play
   * (reduced motion shows a phase all at once), nor in a review or a replay.
   */
  #watchAgainOffer(): { readonly onAgain?: () => void } {
    const offered =
      this.#boardScene()?.looseCards === true &&
      !this.#review &&
      !activeReplay() &&
      !appSession().settings.reducedMotion;
    return offered ? { onAgain: () => this.#watchAgain() } : {};
  }

  #watchAgain(): void {
    if (this.#motion.leaving) return;
    this.#closeTimer?.remove();
    this.#closeTimer = null;
    this.#again = true;
    this.#againAt = this.time.now;
    this.#backAt = null;
    // A phase told to its end was started, whatever Auto says from here on: no START for it, and nothing to take back.
    this.#started = true;
    // The steps come up in full view, with a Skip that is not yet under the second tap of a quick two.
    this.#hidden = false;
    this.#hiddenChoice = null;
    this.#leavePeek();
    this.#dockMenu = false;
    this.#footSkipSince = null;
    this.#revealed = 0;
    this.#movedTo = 0;
    this.#lastMotion = null;
    // The spotlights play again (on their own time, `#startSpotlight`); holds and flips do not stop it.
    this.#spotlit = new Set();
    this.#recapShownAt = null;
    this.#standDowns.forget();
    this.#boardScene()?.rewindVillainReplay(true);
    this.#syncTiming();
    this.#draw();
  }

  /** Skip while the phase plays again: back to the recap, over the table as the phase left it. */
  #endWatchAgain(): void {
    this.#spotlightTimer?.remove();
    this.#spotlightTimer = null;
    this.#spotlight = null;
    this.#revealTimer?.remove();
    this.#revealTimer = null;
    this.#revealed = totalBeatsOf(this.#walkthrough);
    this.#movedTo = this.#revealed;
    this.#boardScene()?.rewindVillainReplay(false);
    this.#syncTiming();
    this.#draw();
  }

  /** Whether P / G presses the forward button here (`confirmKeyPressesPhase`). */
  #confirmKeyHere(): boolean {
    return confirmKeyPressesPhase(this.#boardScene()?.looseCardsShown() === true, this.#presentation);
  }

  /** Whether what this scene draws carries key and pad glyphs (`glyphsFitOverTable`). */
  #glyphsFit(): boolean {
    const { width, height } = this.scale.gameSize;
    return glyphsFitOverTable(formFactorFor(width, height), this.#boardScene()?.looseCardsShown() === true);
  }

  /** The live Board scene, when one is running underneath — mirrors `scenes/inspect.ts`'s own `#boardScene`
   * (guided mode G7c: this is where the guide rail's own reserved width and the bottom guide strip's content
   * come from — `docs/guided-mode.md` §4 "Left for G7"). */
  #boardScene(): BoardScene | null {
    if (!this.scene.isActive(SCENES.board)) return null;
    return this.scene.get(SCENES.board) as BoardScene;
  }

  #close(): void {
    if (this.#motion.leaving) return;
    // The guests following this screen close with it.
    this.#publishCursor(true);
    // The phase is read: a reload from here on has nothing to bring back (`view/villain-phase-resume.ts`).
    if (!this.#review && !activeReplay()) clearVillainPhaseMarker(appSession().store.state.gameId);
    // Whatever seat a peek left the board on, the table after the phase is the board's own seat's.
    appSession().store.endSeatPeek();
    this.#tuckAway();
    const { width, height } = this.scale.gameSize;
    const edge =
      this.#presentation === "rail" || this.#presentation === "band"
        ? this.#dockEdge
        : villainSlideEdge(formFactorFor(width, height));
    // Docked or recap: back out the way it came. A peek banner or the hidden handle just fades.
    const slides = this.#presentation !== "peek" && this.#presentation !== "hidden";
    this.#motion.exit(
      this,
      () => {
        this.#boardScene()?.setVillainDock(null);
        this.#boardScene()?.setVillainHandTags(null);
        this.scene.stop();
      },
      undefined,
      slides
        ? (done) =>
            slideOut(this, slideOffset(edge, { x: 0, y: 0, width, height }, { x: 0, y: 0, width, height }), done)
        : undefined,
    );
    // On loose cards the table takes its room back while the panel is on its way out.
    if (slides && this.#boardScene()?.looseCardsShown()) this.#boardScene()?.setVillainDock(null);
  }

  /** A seat's View. Under a log that has the whole screen it would turn a table nobody sees. */
  #pressSeatView(seat: number): boolean {
    if (this.#logView && this.#presentation === "full") return false;
    return this.#boardScene()?.pressSeatView(seat) === true;
  }

  /** The log is showing in the phase's panel, for the title bar's line. */
  logShown(): boolean {
    return this.#logView;
  }

  /** A lesson keeps the log locked: no way in from the phase either. */
  #logLocked(): boolean {
    return this.#boardScene()?.logLocked() === true;
  }

  /** FULL LOG on the recap: the log in this panel, or Pause's, which a lesson's lock does not reach. */
  #openFullLog(): void {
    if (!this.#logLocked()) this.toggleLog();
    else if (!this.scene.isActive(SCENES.pause)) this.scene.launch(SCENES.pause);
  }

  /** LOG, the log's key, a hold of View or the title bar's line: the game log in this panel, or back to the phase. */
  toggleLog(): void {
    if (this.#motion.leaving || this.#spotlight !== null || (!this.#logView && this.#logLocked())) return;
    this.#logView = !this.#logView;
    this.#logStepped = false;
    if (this.#logView) {
      this.#hidden = false;
      this.#leavePeek();
    } else {
      this.#logPanel.cueCards(false);
      this.#logPanel.hide();
    }
    this.#syncTiming();
    this.#draw();
    this.#boardScene()?.refreshChrome();
    // A decision waiting under the log may have been drawn round it (a turned phone): it goes round the dock again.
    if (!this.#logView && this.scene.isActive(SCENES.choice))
      (this.scene.get(SCENES.choice) as ChoiceOverlay).refresh();
  }

  /** Only the new tables' log has more to press than card names, which Inspect opens. */
  #stepLog(moved: boolean): boolean {
    if (moved && this.#boardScene()?.looseCardsShown()) this.#logStepped = true;
    return moved;
  }

  /** A finished phase, closing: kept for review on the Board's drawer handle through the next player phase. */
  #tuckAway(): void {
    const game = this.#latest?.game;
    if (this.#review || this.#tookBack || !game || !this.#walkthrough.complete) return;
    appSession().villainReview = {
      round: this.#walkthrough.round,
      walkthrough: this.#walkthrough,
      before: this.#before,
      after: game,
      viewer: this.#latest ? this.#viewer(this.#latest) : null,
    };
  }

  /** The hand's tags for the board: what the open window offers is PLAY NOW. */
  #handTags(game: GameState, viewer: PlayerId | null): ReturnType<typeof villainHandTagsOf> {
    const window = this.#ownWindow(game);
    const offered = window ? offeredInterruptsOf(window, viewer) : [];
    // The cards the player drew as their turn ended read "New · …" for the whole phase.
    const fresh = new Set(viewer ? (this.#endOfTurn?.bySeat.get(viewer) ?? []) : []);
    return villainHandTagsOf(game, viewer, gameDeps(), new Set(offered.map((option) => option.instanceId)), fresh);
  }

  /** "You drew 3 cards: …", from the draws that ended the player phase; empty when nobody drew. */
  #endOfTurnText(game: GameState, viewer: PlayerId | null, midSentence = false): string {
    if (!this.#endOfTurn) return "";
    return endOfTurnLine(
      this.#endOfTurn,
      viewer,
      (playerId) => seatName(game, playerId, viewer),
      (instanceId) => cardName(game, instanceId),
      // A hand that is not this device's to read is counted, never named (#887).
      (playerId) => handVisibleHere(playerId),
      midSentence,
    );
  }

  /**
   * The pad's View (or P): PEEK AT TABLE / HIDE on the docked decision, the same call its control makes. The choice
   * sheet forwards its own View here when the decision is docked, because it owns the pad while it is up.
   */
  padPeek(): void {
    if (this.#spotlight !== null || this.#sameToggle()) return;
    this.#padPeek?.();
  }

  /**
   * The pad's R3 (or X): EXPAND on the docked decision, recap or defend, the same call its control makes. False when
   * it could not: something is over the phase, or there is nothing to open.
   */
  padExpand(): boolean {
    if (this.#spotlight !== null || !this.#padExpand || this.#sameToggle()) return false;
    this.#padExpand();
    return true;
  }

  /** True when this press is one the choice sheet already acted on in the same poll; stamps the time otherwise. */
  #sameToggle(): boolean {
    const frame = this.game.loop.frame;
    if (isSamePress(this.#lastToggleFrame, frame)) return true;
    this.#lastToggleFrame = frame;
    return false;
  }

  /** PEEK AT TABLE ▾ / BACK ▴ (P3). */
  /** Out of the peek without a redraw (the caller draws): the board goes back to its own seat's side too. */
  #leavePeek(): void {
    this.#peeking = false;
    appSession().store.endSeatPeek();
  }

  #setPeeking(peeking: boolean): void {
    this.#peeking = peeking;
    // Back from any seat's side of the table: the board goes back to the seat it belongs to.
    if (!peeking) appSession().store.endSeatPeek();
    this.#draw();
  }

  /** The pick of players whose look at the table this panel has stepped off for (#231, #659). */
  #pickAside: string | null = null;

  /** Steps off the table while a pick of players is peeked past, handle and all; null brings it back. */
  setPickAside(choiceId: string | null): void {
    if (this.#pickAside === choiceId) return;
    this.#pickAside = choiceId;
    this.#draw();
  }

  /** This draw left the whole table to a question it asks on its own cards (#1829). */
  #cardsAside = false;

  asideForCards(): boolean {
    return this.#cardsAside;
  }

  /** The open decision is one the table asks on its own cards: lit up, from the hand, or out over the table (#1829). */
  #asksCardsOnTheTable(): boolean {
    const state = this.#latest;
    const choice = state?.game?.pendingChoice;
    if (!state || !choice || this.#review || choice.playerId !== state.perspectiveId) return false;
    return inlineInterruptFor(choice, state.perspectiveId) === null && this.#boardScene()?.asksCardsItself() === true;
  }

  /** The hero cards of a pick of players are flying home: the table holds still under them until they land. */
  #pickFlying = false;

  setPickFlying(flying: boolean): void {
    if (this.#pickFlying === flying) return;
    this.#pickFlying = flying;
    if (!flying) this.#draw();
  }

  /** HIDE ▸: undock and keep only a handle; the handle brings the rail back. */
  #setHidden(hidden: boolean): void {
    this.#hidden = hidden;
    this.#hiddenChoice = hidden
      ? choiceHiddenBy(this.#latest?.game?.pendingChoice?.choiceId ?? null, this.#decisionDue())
      : null;
    this.#draw();
  }

  /** The options picked so far in the inline window, in pick order, for the decision they belong to. */
  #picks: readonly string[] = [];
  #picksFor: string | null = null;

  /** The open decision is another seat's hero's, in a room game (#881): this device answers nothing for it. */
  #heldChoice(): boolean {
    const room = seatContext();
    const choice = appSession().store.state.game?.pendingChoice;
    return room !== null && !!choice && heldElsewhere(room.room, choice.playerId, room.seatGame);
  }

  /** The open choice, once the replay has reached it and the phase has been started, unless it is another seat's. */
  #ownWindow(game: GameState): PendingChoice | null {
    return this.#shownPause() && !this.#waitingToStart() && !this.#heldChoice() ? (game.pendingChoice ?? null) : null;
  }

  /** The interrupts this device answers on the panel right now, or null. */
  #ownInterrupt(game: GameState): readonly InlineInterruptOption[] | null {
    const window = this.#ownWindow(game);
    return window && inlineInterruptFor(window, this.#actor());
  }

  /** Submits an inline interrupt answer exactly as the choice overlay would (`resolveChoice`) — an empty selection is "let it resolve". */
  #resolve(selectedOptionIds: readonly string[]): void {
    if (this.#heldChoice()) return;
    // A stunned hero's Counter-Punch is paid for and cancelled whole: ask first (#1591).
    void statusCancelAllowed(this, selectedOptionIds).then(
      (go) => go && appSession().store.resolveChoice(selectedOptionIds),
    );
  }

  /** What the open window says when its damage is a cost an interrupt would leave unpaid (#1655); null for others. */
  #costWarning(game: GameState): string | null {
    return costDamageWarningOf(game, game.pendingChoice, gameDeps());
  }

  /**
   * The inline window's picks and answers, bound to the decision it is drawn for. A press counts only while that
   * decision is still open and its window has been up for `INLINE_ARM_MS` (`inlinePressAnswers`): an attack dealt two
   * boost cards opens a window per card in the same place, and a second press on the first one's "Let it resolve" used
   * to answer the second card's window unseen (issue #253).
   */
  #inlineAnswers(
    game: GameState,
    options: readonly InlineInterruptOption[],
  ): {
    costWarning: string | null;
    picks: readonly string[];
    onPick: (optionId: string) => void;
    onResolve: (ids: readonly string[]) => void;
  } {
    const choiceId = game.pendingChoice?.choiceId ?? "";
    this.#inlineShown = inlineShownFor(this.#inlineShown, choiceId, this.time.now);
    const answers = (): boolean =>
      inlinePressAnswers(
        this.#inlineShown,
        choiceId,
        this.#latest?.game?.pendingChoice?.choiceId ?? null,
        this.time.now,
      );
    return {
      costWarning: this.#costWarning(game),
      picks: this.#livePicksFor(game, options),
      onPick: (optionId) => {
        if (answers()) this.#togglePick(game, options, optionId);
      },
      onResolve: (ids) => {
        if (answers()) this.#resolve(ids);
      },
    };
  }

  #onState(state: SessionState): void {
    if (!state.game || (state.game.outcome && (this.#review || outcomeEndsReplay(state.game.outcome)))) {
      // No game, a review of an earlier phase while the game ended, or a concession: nothing more to show.
      this.#close();
      return;
    }
    // A game that ended inside the phase keeps this open: the beats that ended it are still to be replayed, and Game
    // Over comes up once they have been (`#syncTiming`, `BoardScene.releaseOutcome`).
    if (this.#review) {
      // The review reads its own snapshot; the live game only decides whether it may stay open.
      this.#latest = state;
      this.#draw();
      return;
    }

    if (state.version !== this.#version) {
      // A guest's catch-up (a batch of the host's moves, a reconnect's log) carries no events of its own: the commands
      // it skipped are taken from the trail, so the screen does not stay on the last step it knew (#1017).
      const takeIn = commandsToTakeIn(this.#version, { ...state, game: state.game });
      this.#version = state.version;
      for (const command of takeIn) {
        const before = totalBeatsOf(this.#walkthrough);
        const round = this.#walkthrough.round;
        this.#walkthrough = appendWalkthrough(
          this.#walkthrough,
          command.events,
          command.after,
          this.#viewer(state),
          gameDeps(),
          command.states,
        );
        // A fresh villain phase clears the previous one's beats (the walkthrough shows one phase at a time), the reveal
        // cursor follows suit. Checked after each command: one catch-up can close a phase and open the next, whose
        // recap then compares against the table just before it.
        if (totalBeatsOf(this.#walkthrough) < before || this.#walkthrough.round !== round) {
          this.#revealed = 0;
          this.#again = false;
          this.#movedTo = 0;
          this.#lastMotion = null;
          this.#released = new Set();
          this.#standDowns.forget();
          this.#spotlit = new Set();
          // A spotlight from the phase before does not play over this one.
          this.#spotlightTimer?.remove();
          this.#spotlightTimer = null;
          this.#spotlight = null;
          this.#recapExpanded = false;
          if (command.phaseBefore) this.#before = command.phaseBefore;
        }
      }
    }

    this.#latest = state;
    this.#syncTiming();

    this.#draw();
  }

  /**
   * Keeps the decision sheet and this walkthrough in the right order, checked
   * every frame rather than only when the state changes.
   *
   * It used to run once per store update, and only "if the choice sheet is
   * active". But the Board *launches* that sheet from the same store update,
   * and Phaser starts a launched scene on the next frame — so whenever this
   * scene's subscriber ran first, the sheet was not active yet, the claim was
   * skipped, and nothing came along to retry it: the engine was now waiting on
   * the very decision that sat, unreachable, underneath this screen until the
   * player hit Skip. A per-frame check has no such window. It only moves a
   * scene when the order is actually wrong, and it moves the sheet to *just
   * above this one* rather than to the top, so an Inspect the player opened
   * over the sheet stays over it.
   */
  #orderAgainstChoice(): void {
    if (!this.#state?.game?.pendingChoice || !this.scene.isActive(SCENES.choice)) return;
    const manager = this.scene.manager;
    const mine = manager.getIndex(SCENES.villainPhase);
    const theirs = manager.getIndex(SCENES.choice);
    // The one decision this screen answers itself (see the class doc comment), and a finished recap with its
    // Continue showing, keep *this* screen on top, so its own buttons take the click. So does a boost card spotlight
    // (#1388): the decision after the flip shows once the player has seen what the card added.
    const inline = this.#placement().recapOnTop || this.#spotlight !== null;
    if (inline && mine < theirs) this.scene.moveAbove(SCENES.choice, SCENES.villainPhase);
    else if (!inline && theirs < mine) this.scene.moveAbove(SCENES.villainPhase, SCENES.choice);
  }

  /**
   * A pick the encounter side hands the first player with only one candidate (Breakout's "pick the target" with a
   * single villain eligible) has nothing to decide: once the replay has reached it, the phase answers it itself through
   * the same `resolveChoice`, and the engine checks it like any other answer.
   */
  #autoAnswerSole(): void {
    const choice = this.#latest?.game?.pendingChoice;
    if (!choice || this.#review || this.#logView || this.#spotlight !== null || this.#soleAnswered.has(choice.choiceId))
      return;
    if (this.#waitingToStart() || !this.#decisionDue() || this.#guideActive()) return;
    const game = this.#latest?.game;
    if (!game) return;
    const only = soleAnswerOf(game, choice, gameDeps());
    if (only === null) return;
    this.#soleAnswered.add(choice.choiceId);
    this.#resolve([only]);
  }

  override update(): void {
    this.#autoAnswerSole();
    this.#orderAgainstChoice();
    // While the choice sheet owns the decision (every pause except the inline interrupt this screen answers itself),
    // the walkthrough takes no clicks at all: it is only narrating, the sheet is drawn over it, and nothing on it may
    // be the thing that catches a click meant for the sheet. A leaving walkthrough is already off (`OverlayMotion`).
    if (!this.#motion.leaving) this.input.enabled = !this.#choiceOwnsInput();
  }

  /** True while an open decision is being answered on the choice sheet rather than on this screen. */
  #choiceOwnsInput(): boolean {
    if (!this.scene.isActive(SCENES.choice)) return false;
    // The spotlight is on top while it plays, and a tap on it skips it.
    if (this.#spotlight !== null) return false;
    return !this.#placement().recapTakesInput;
  }

  /** Where this screen stands against the open decision (`recapPlacementFor`): a finished recap keeps its Continue live. */
  #placement(): RecapPlacement {
    const state = this.#latest;
    const choice = state?.game?.pendingChoice;
    return recapPlacementFor({
      pending: !!choice,
      inline: !!choice && !!state && inlineInterruptFor(choice, state.perspectiveId) !== null,
      finished: readyToAutoClose(this.#walkthrough.complete, this.#revealed, totalBeatsOf(this.#walkthrough)),
      held:
        this.#heldChoiceId() !== null ||
        this.#dockedDefendId() !== null ||
        this.#panelAsking ||
        this.#decisionAhead() ||
        this.#decisionTucked(),
      docked: this.#dockedDecisionId() !== null,
    });
  }

  /**
   * The viewer's own open defend decision when it is answered on the docked panel (B1/TB1/TB3) rather than the
   * full-screen sheet, else null. That is where the phase docks beside the table, until the player presses EXPAND. With
   * Auto-advance off the phase first holds it behind ANSWER (`#heldChoiceId`), and that press brings the panel; the step
   * panel asks at once (`#asksAtOnce`).
   */
  #dockedDefendId(): string | null {
    const state = this.#latest;
    const choice = state?.game?.pendingChoice;
    if (!state || !choice || this.#review || choice.prompt.kind !== "declareDefender") return null;
    if (choice.playerId !== state.perspectiveId || this.#expanded.has(choice.choiceId)) return null;
    if (this.#decisionAhead()) return null;
    const { width, height } = this.scale.gameSize;
    // A lesson narrates the sheet's own options (the guide's GUIDE PICK stamp): it keeps the sheet.
    if (this.#guideActive()) return null;
    const kind = villainPresentationFor({
      size: { width, height },
      dockTable: appSession().settings.villainDockTable,
      recap: false,
      peeking: false,
    });
    if (kind === "full" || (this.#lowDock() && !this.#defendFitsSteps(state.game!))) return null;
    if (this.#gateEligible() && !(this.#started && this.#asksAtOnce(state, choice)))
      return this.#started && this.#answered.has(choice.choiceId) ? choice.choiceId : null;
    return choice.choiceId;
  }

  /**
   * The viewer's own open decision, other than a defend or the interrupt this screen answers inline, when it is answered
   * in the docked phase's panel (#231) rather than on the full-screen sheet, else null. A revealed card's "choose one"
   * (Hydra Bomber) is the case the player asked for: they want the table in view while they choose. With Auto-advance
   * off it first waits behind ANSWER (`#heldChoiceId`), as a defend does. EXPAND sends it to the full-screen sheet.
   */
  #dockedDecisionId(): string | null {
    const state = this.#latest;
    const choice = state?.game?.pendingChoice;
    if (!state || !choice || this.#review || !dockableDecision(choice.prompt.kind)) return null;
    if (choice.playerId !== state.perspectiveId || this.#expanded.has(choice.choiceId)) return null;
    if (inlineInterruptFor(choice, state.perspectiveId) !== null || this.#asksCardsOnTheTable()) return null;
    if (this.#decisionAhead() || this.#guideActive()) return null;
    const { width, height } = this.scale.gameSize;
    const kind = villainPresentationFor({
      size: { width, height },
      dockTable: appSession().settings.villainDockTable,
      recap: false,
      peeking: false,
    });
    if (kind === "full" || (this.#lowDock() && !this.#asksInSteps(state.game!))) return null;
    if (this.#gateEligible()) return this.#started && this.#answered.has(choice.choiceId) ? choice.choiceId : null;
    return choice.choiceId;
  }

  /** A docked decision tucked away (HIDE on the rail, PEEK AT TABLE on a phone): its sheet stays hidden under the phase. */
  #decisionTucked(): boolean {
    if (!(this.#hidden || this.#peeking || this.#logView)) return false;
    // The table asks it whether the phase is hidden or not.
    if (!this.#logView && this.#asksCardsOnTheTable()) return false;
    const state = this.#latest;
    const choice = state?.game?.pendingChoice;
    if (!state || !choice || choice.playerId !== state.perspectiveId) return false;
    return inlineInterruptFor(choice, state.perspectiveId) === null;
  }

  /** A guided lesson is running: the Board's guide rail (desktop, tablet) or its bottom strip (small screens) is up. */
  #guideActive(): boolean {
    const board = this.#boardScene();
    return (board?.guideRailWidth() ?? 0) > 0 || board?.guideStripContent() != null;
  }

  /** EXPAND on the docked defend: the full-screen sheet comes up over the phase, as ANSWER does for any other decision. */
  #expandDefend(choiceId: string): void {
    this.#expanded.add(choiceId);
    this.#userExpanded.add(choiceId);
    this.#draw();
  }

  /** EXPAND on the docked recap: today's full-screen recap. */
  #expandRecap(): void {
    this.#recapExpanded = true;
    this.#draw();
  }

  /** A defend option picked in the docked panel; picking again leaves it picked. */
  #pickDefender(choiceId: string, optionId: string): void {
    if (this.#heldChoice() || !this.#defendAnswers(choiceId)) return;
    this.#defendPick = { choiceId, optionId };
    this.#draw();
  }

  /** The step panel's question comes up where something else was just pressed, so it ignores a stray press at first. */
  #defendAnswers(choiceId: string): boolean {
    if (this.#defendShown?.choiceId !== choiceId) return true;
    const open = this.#latest?.game?.pendingChoice?.choiceId ?? null;
    return inlinePressAnswers(this.#defendShown, choiceId, open, this.time.now);
  }

  /** CONFIRM on the docked defend: the same `resolveChoice` the sheet sends, with the same option id. */
  #confirmDefender(choiceId: string): void {
    if (this.#heldChoice()) return;
    const pick = this.#defendPick;
    if (!pick || pick.choiceId !== choiceId) return;
    void appSession().store.resolveChoice([pick.optionId]);
  }

  /**
   * Whether this phase waits on the player (the owner's call, 2026-10-14): docked beside the table, with Auto-advance
   * off. Then it opens on START VILLAIN PHASE, and a decision someone has to make (a revealed card's choice, a defender)
   * comes up as a notice with ANSWER instead of a sheet jumping over the cards. Full screen, a review, a tutorial's
   * guide strip, or Auto-advance on run as before.
   */
  #gateEligible(): boolean {
    if (this.#review) return false;
    const settings = appSession().settings;
    if (this.#autoAdvance() !== "off") return false;
    const { width, height } = this.scale.gameSize;
    // A lesson narrates the sheet's own options (its GUIDE PICK stamp and spotlight), so it keeps the sheet on top.
    if (this.#guideActive()) return false;
    const kind = villainPresentationFor({
      size: { width, height },
      dockTable: settings.villainDockTable,
      recap: false,
      peeking: false,
    });
    return kind !== "full";
  }

  #waitingToStart(): boolean {
    // A following guest waits on the host's Start, docked or not.
    if (this.#following()) return !this.#started;
    return !this.#started && this.#gateEligible();
  }

  /** True while the engine is parked on a decision the replay has not reached: it waits, unseen, until the rail gets there. */
  #decisionAhead(): boolean {
    return this.#walkthrough.pausedAt !== null && !this.#decisionDue();
  }

  #decisionDue(): boolean {
    return decisionReached(this.#walkthrough.pausedAt !== null, this.#revealed, totalBeatsOf(this.#walkthrough));
  }

  /** The walkthrough's pause, once the replay has reached it. */
  #shownPause(): Pause | null {
    return this.#decisionDue() ? this.#walkthrough.pausedAt : null;
  }

  /** The open decision the phase is holding back (its sheet hidden under the phase), or null. */
  #heldChoiceId(): string | null {
    const state = this.#latest;
    const choice = state?.game?.pendingChoice;
    if (!state || !choice || !this.#gateEligible()) return null;
    if (!this.#started) return choice.choiceId;
    if (this.#decisionAhead()) return null;
    // The player's own interrupt is answered on the panel itself; anything else waits for ANSWER.
    if (inlineInterruptFor(choice, state.perspectiveId) !== null || this.#asksAtOnce(state, choice)) return null;
    return this.#answered.has(choice.choiceId) ? null : choice.choiceId;
  }

  /** The step panel asks its player who defends without ANSWER first: the attack and what it deals are in the question. */
  #asksAtOnce({ perspectiveId, game }: SessionState, choice: PendingChoice): boolean {
    return (
      choice.prompt.kind === "declareDefender" &&
      choice.playerId === perspectiveId &&
      // In a room the perspective follows whoever must act, a teammate included.
      !this.#heldChoice() &&
      this.#stepsShape("band") !== null &&
      game !== null &&
      this.#defendFitsSteps(game)
    );
  }

  /**
   * Nevermind, back to my turn (`view/end-turn-takeback.ts`): the command count to rewind to while this phase is still
   * waiting on START and the End turn that began it is the last thing that happened; null from the moment START is
   * pressed (the beats are being shown) or when anything else came after it.
   */
  #nevermindTarget(): number | null {
    const state = this.#latest;
    if (!state?.game || state.perspectiveId === null || this.#review || this.#started || this.#motion.leaving)
      return null;
    if (!this.#gateEligible() || state.game.outcome) return null;
    // Pause shows the game's log: once it has been opened over the gate the phase may have been read.
    if (this.scene.isActive(SCENES.pause) || this.#logView) return null;
    if (state.inFlight || state.version !== state.commandTrail.length || roomUndoOffOf(state.config)) return null;
    // A guest's seat game never takes End turn back (#881).
    if (seatNoRewind()) return null;
    return gateTakebackOf(state.commandTrail, state.perspectiveId, state.game);
  }

  /** Rewinds to just before End turn and closes the phase as if it had not begun: no recap is kept for it. */
  async #nevermind(): Promise<void> {
    const target = this.#nevermindTarget();
    if (target === null) return;
    // Before the await: the rewound state reaches `#onState` and `#tuckAway` while it is still in flight.
    this.#tookBack = true;
    if (!(await appSession().store.rewindTo(target))) {
      this.#tookBack = false;
      return;
    }
    this.#close();
  }

  /** START VILLAIN PHASE: the beats start playing and any decision already open gets its notice. */
  #start(): void {
    if (this.#started) return;
    this.#started = true;
    this.#syncTiming();
    this.#draw();
  }

  /** ANSWER ▸ on a held decision's notice: its sheet comes up over the phase (`#orderAgainstChoice`). */
  #answer(choiceId: string): void {
    this.#answered.add(choiceId);
    // A defend, and any other decision that docks (#231), is answered on the phase's own panel, not the peek banner.
    const kind = this.#latest?.game?.pendingChoice?.prompt.kind;
    if (kind !== undefined && (kind === "declareDefender" || dockableDecision(kind))) this.#leavePeek();
    this.#draw();
  }

  /**
   * The gate the docked phase draws where its interrupt window goes: START before the phase begins, or a held
   * decision's notice. Null when neither waits.
   */
  #gate(game: GameState, viewer: PlayerId | null, subject: InstanceId | null): RailGate | null {
    if (this.#waitingToStart() && this.#following()) {
      // The host's Start is the guest's: the window says who it waits for and offers nothing.
      return {
        kind: "decision",
        title: t("villain.follow.waitTitle"),
        text: t("villain.follow.waitText"),
        cardInstanceId: null,
        onPress: () => undefined,
        waiting: true,
      };
    }
    if (this.#waitingToStart()) {
      // "End of your turn: you drew 1 card: Energy." reads on from the gate's own lead-in.
      const lead = this.#endOfTurnText(game, viewer, true);
      return {
        kind: "start",
        lead,
        onPress: () => this.#start(),
        ...(this.#nevermindTarget() !== null ? { onNevermind: () => void this.#nevermind() } : {}),
      };
    }
    // Another seat's decision (a guest's interrupt or defend, #881): the window says who it waits for and offers nothing,
    // so the cards that player is offered stay off this device (#887).
    const pending = game.pendingChoice;
    if (pending && this.#heldChoice() && this.#gateEligible()) {
      const room = seatContext();
      const line = room ? whoseTurnOf(room.room, { playerId: pending.playerId, kind: "choice" }) : null;
      return {
        kind: "decision",
        title: line ? t(line.key, line.params) : t("villainPhase.waiting"),
        text: "",
        cardInstanceId: null,
        onPress: () => undefined,
        waiting: true,
      };
    }
    const held = this.#heldChoiceId();
    // Peeking at the table from a docked decision (#231): the banner keeps the decision, and ANSWER goes back to it.
    const peekedAt =
      held === null && this.#peeking && this.#decisionTucked() ? (game.pendingChoice?.choiceId ?? null) : null;
    const id = held ?? peekedAt;
    const choice = game.pendingChoice;
    if (id === null || !choice) return null;
    // The activation is what a step-2 decision is about; at any other step the latest activation is stale.
    const activation = this.#walkthrough.activeStep === 2 ? this.#walkthrough.activation : null;
    return {
      kind: "decision",
      title: decisionTitleOf({
        seatCount: game.players.length,
        deciderName: seatHeadingName(playerName(game, choice.playerId)),
        activation: activation
          ? activationHeadline(activation, game, choice.playerId, this.#boardScene()?.looseCardsShown() === true)
          : null,
        subject: subject ? cardName(game, subject) : null,
      }),
      text: decisionNoticeOf(game, choice, viewer, gameDeps()),
      ask: decisionAskOf(game, choice, viewer, gameDeps()),
      cardInstanceId: subject,
      onPress: () => (peekedAt !== null ? this.#setPeeking(false) : this.#answer(id)),
    };
  }

  /** For the Ctrl+Shift+D diagnostic dump (`ui/debug-dump.ts`). */
  debugState(): Record<string, unknown> {
    return {
      leaving: this.#motion.leaving,
      choiceOwnsInput: this.#choiceOwnsInput(),
      revealed: this.#revealed,
      pausedAt: this.#walkthrough.pausedAt?.label ?? null,
      complete: this.#walkthrough.complete,
      total: totalBeatsOf(this.#walkthrough),
      hasRevealTimer: this.#revealTimer !== null,
      hasCloseTimer: this.#closeTimer !== null,
      reducedMotion: appSession().settings.reducedMotion,
      presentation: this.#presentation,
      // "N OF M" as the strip shows it, and the "+N WAITING" count (#386).
      encounterStrip: this.#latest?.game
        ? (this.#encounterStrip(
            revealOf(this.#walkthrough, this.#revealed),
            this.#latest.game,
            this.#latest.perspectiveId,
          )?.tiles.map((tile) => tile.status) ?? [])
        : [],
      // Each tile's marks as the strip words them ("DECK RAN OUT", "FROM SURGE"), "" for none (#984).
      encounterMarks: this.#latest?.game
        ? (this.#encounterStrip(
            revealOf(this.#walkthrough, this.#revealed),
            this.#latest.game,
            this.#latest.perspectiveId,
          )?.tiles.map((tile) => tile.marks.join(" · ")) ?? [])
        : [],
      waiting: this.#flipState()?.waiting ?? null,
    };
  }

  #syncTiming(): void {
    // A review never paces or closes itself: the player opened it and closes it.
    if (this.#review) return;
    // A following guest's screen is moved by the host's cursor, not by a timer of its own.
    if (this.#following()) {
      this.#syncFollow();
      return;
    }
    // Nothing plays past a player reading the log, and nothing closes under them.
    if (this.#logView) {
      this.#revealTimer?.remove();
      this.#revealTimer = null;
      this.#closeTimer?.remove();
      this.#closeTimer = null;
      return;
    }
    // Nothing plays before START VILLAIN PHASE.
    if (this.#waitingToStart()) {
      this.#revealTimer?.remove();
      this.#revealTimer = null;
      this.#revealed = 0;
      return;
    }
    const reducedMotion = appSession().settings.reducedMotion;
    const total = totalBeatsOf(this.#walkthrough);

    if (reducedMotion) {
      this.#revealTimer?.remove();
      this.#revealTimer = null;
      this.#revealed = reducedMotionRevealTo(
        this.#revealed,
        total,
        (at) => this.#flipGate(at) !== null || this.#heldCard(at) !== null,
      );
    } else if (this.#revealed < total && !this.#revealTimer) {
      this.#revealTimer = this.time.addEvent({
        delay: villainBeatIntervalMs(appSession().settings.villainBeatSpeed),
        loop: true,
        callback: () => {
          const currentTotal = totalBeatsOf(this.#walkthrough);
          // Held on a revealed encounter card until the player presses Next card: nothing moves, nothing redraws.
          if (this.#heldCard() !== null) return;
          // Waiting on Flip Encounter Card, or the card is turning over.
          if (this.#flipGate() !== null || this.#flipTurning() !== null) return;
          // A boost card is in the spotlight (#1388): the phase carries on once it has played.
          if (this.#spotlight !== null) return;
          // A defender's word is read before the next beat: a boost card's spotlight would dim the table under it.
          if (this.#boardScene()?.villainWordRemaining) return;
          // A card Flip Encounter Card just turned over starts its spotlight here if no redraw has yet: the tick never
          // moves past a reveal before its spotlight has had its turn (#1531).
          this.#startSpotlight();
          if (this.#spotlight !== null) {
            this.#draw();
            return;
          }
          this.#revealed = advanceReveal(this.#revealed, currentTotal);
          this.#draw();
          if (this.#revealed >= currentTotal) {
            this.#revealTimer?.remove();
            this.#revealTimer = null;
            // Catching up here is time-driven, not a store update, so nothing else is about to call
            // `#syncTiming` again on its own: without this, a phase that finished revealing between two
            // store updates (the common case — nothing happens on the table again until the player's next
            // action) would sit fully shown and `complete`, but never arm the close timer below, and stay
            // open until Skip. Regression: a defended attack that resolved the whole rest of the villain
            // phase in one command used to hang exactly this way.
            this.#syncTiming();
          }
        },
      });
    }

    // A boost card in the spotlight (#1388) is read before the phase may close: `#endSpotlight` syncs again.
    if (this.#spotlight !== null) {
      this.#closeTimer?.remove();
      this.#closeTimer = null;
      return;
    }

    // A game that ended inside the phase: once every beat has been shown, the last one gets a moment, then Game Over.
    if (this.#latest?.game?.outcome) {
      if (outcomeReleasable(this.#revealed, total)) {
        const hold = reducedMotion
          ? VILLAIN_RECAP_PAUSE_MS
          : villainBeatIntervalMs(appSession().settings.villainBeatSpeed);
        this.#closeAfter(hold);
      } else {
        this.#closeTimer?.remove();
        this.#closeTimer = null;
      }
      return;
    }

    /**
     * What happens once the phase is complete and every beat is shown (`settings.villainAutoAdvance`):
     *  - "off" (default): nothing. The recap stays up until the player starts the player phase (#117).
     *  - "afterPause": the recap closes itself after `VILLAIN_RECAP_PAUSE_MS`.
     *  - "on": no recap; the last beat gets one beat interval to be read, then the screen closes.
     * Reduced motion never auto-closes, whatever the setting, except in a replay (#892).
     *
     * With no reveal timer the phase appears at once up to each stop the player asked for, so a close timer
     * would give the player who asked for less motion the *least* time to read it. The only ways out are the ones
     * the player drives: Start player phase, Hide (Skip), or Esc.
     */
    const mode = this.#autoAdvance();
    const delay =
      mode === "on"
        ? villainBeatIntervalMs(appSession().settings.villainBeatSpeed)
        : mode === "afterPause"
          ? VILLAIN_RECAP_PAUSE_MS
          : null;
    // A replay closes under reduced motion too (#892): the viewer pressed Play, and a phase that stayed up would leave
    // the replay stepping on under it, or ending with Start player phase still on screen.
    const closes = !reducedMotion || activeReplay() !== null;
    if (closes && delay !== null && readyToAutoClose(this.#walkthrough.complete, this.#revealed, total)) {
      this.#closeAfter(delay);
    } else {
      this.#closeTimer?.remove();
      this.#closeTimer = null;
    }
  }

  /** Closes after `delay`, and never over a blow still landing on the table or a number still being read. */
  #closeAfter(delay: number): void {
    this.#closeTimer ??= this.time.delayedCall(delay, () => {
      const wait = this.#boardScene()?.villainReadRemaining ?? 0;
      this.#closeTimer = null;
      if (wait > 0) this.#closeAfter(wait);
      else this.#close();
    });
  }

  /**
   * The encounter card the reveal cursor is held on ("Hold encounter cards", S1), or a boost card with a Boost ability
   * under its `boostHoldKey` (#1342), or null. Only where the phase is
   * docked, which is where its Next card button is drawn, and never while a decision is open, which the panel shows
   * whatever the cursor says. Reduced motion keeps the stop (`reducedMotionRevealTo`, #342). `revealed` lets that
   * catch-up ask about a cursor position before moving there.
   */
  #heldCard(revealed = this.#revealed): string | null {
    const settings = appSession().settings;
    if (this.#watchingAgain()) return null;
    if (!settings.holdEncounterCards || this.#shownPause() || activeReplay() || this.#following()) return null;
    if (this.#flipGate(revealed) !== null || this.#flipTurning() !== null) return null;
    // The first catch-up of a phase runs before its first draw, while `#presentation` is still create's "full".
    // One gone full screen only for an interrupt the dock was too low for is a docked phase again after the answer.
    const shape = this.#shaped && !this.#dockTooLow ? this.#presentation : this.#dockedShape();
    if (shape === "full" || shape === "hidden") return null;
    const beats = this.#walkthrough.steps.flatMap((step) => step.beats);
    const game = this.#latest?.game;
    const boost = game
      ? boostHoldAt(beats, revealed, this.#released, (id) => printsBoostAbility(game, id as InstanceId))
      : null;
    if (boost !== null) return boostHoldKey(boost, revealed);
    // A card the spotlight showed, with nothing of its own after its reveal: the spotlight was its stop (#1531).
    if (spotlightShowedBeat(beats, revealed, this.#spotlit)) return null;
    return encounterHoldAt(beats, revealed, this.#released);
  }

  /** The boost card the hold is on (a Boost ability about to resolve, #1342), or null when it holds an encounter card. */
  #heldBoost(): InstanceId | null {
    const held = this.#heldCard();
    return held === null ? null : (boostOfHoldKey(held) as InstanceId | null);
  }

  /**
   * The shape the phase opens in before anything is drawn, as `#drawNow` works it out: docked unless the docked table
   * is off or a lesson's guide strip takes a small screen full screen (a desktop lesson's guide rail still docks,
   * but on a short table, whose low dock has no room for a lesson's panel).
   */
  #dockedShape(): VillainDockKind {
    const { width, height } = this.scale.gameSize;
    const formFactor = formFactorFor(width, height);
    if (isSmallScreen(formFactor) && this.#boardScene()?.guideStripContent() != null) return "full";
    return villainPresentationFor({
      size: { width, height },
      dockTable: appSession().settings.villainDockTable,
      recap: false,
      peeking: false,
      guided: this.#guideActive(),
    });
  }

  /**
   * The facedown encounter card the reveal cursor waits on before showing its face ("Flip each encounter card", #287),
   * or null. Like the hold, an open decision wins and reduced motion keeps the stop (only the turn itself is instant
   * there, `#flipMs`); it also stands down for a review and a card that is the phase's very last beat (nothing
   * would draw its button once the recap is up).
   */
  #flipGate(revealed = this.#revealed): string | null {
    const settings = appSession().settings;
    if (!settings.flipEncounterCards || this.#review || activeReplay() || this.#following()) return null;
    if (this.#watchingAgain() || this.#shownPause() || this.#waitingToStart()) return null;
    const total = totalBeatsOf(this.#walkthrough);
    if (this.#walkthrough.complete && revealed >= total) return null;
    const beats = this.#walkthrough.steps.flatMap((step) => step.beats);
    const dealt = new Set<string>(this.#walkthrough.encounter.dealt.map((card) => card.instanceId));
    return flipGateAt(beats, revealed, dealt, this.#flipped);
  }

  /** The card turning over right now (the 500 ms after Flip Encounter Card), or null. */
  #flipTurning(): string | null {
    return flipTurningAt(this.#flip, this.time.now, this.#flipMs());
  }

  /** How long the turn takes: 0 under "Off" or reduced motion (the press still stops on each card). */
  #flipMs(): number {
    const settings = appSession().settings;
    return settings.reducedMotion ? 0 : flipDurationMs(settings.flipEncounterSpeed);
  }

  /** Flip Encounter Card: the front card turns over and the reveal carries on as it does today. */
  #pressFlip(): void {
    const card = this.#flipGate();
    if (card === null) return;
    this.#flipped.add(card);
    this.#flip = { card, startedAt: this.time.now, settled: false };
    this.#flipTimer?.remove();
    this.#flipTimer = null;
    // The card's name and rules stay hidden through the turn; this puts the ordinary reveal in their place.
    if (this.#flipMs() > 0) {
      this.#flipTimer = this.time.delayedCall(this.#flipMs() + 20, () => {
        this.#flipTimer = null;
        // The turn is over now, even if the scene clock says a few ms are left (`flipTurningAt`, #315).
        if (this.#flip?.card === card) this.#flip = { ...this.#flip, settled: true };
        this.#syncTiming();
        this.#draw();
      });
    }
    this.#syncTiming();
    this.#draw();
  }

  /** The gated or turning card's facedown state for the draw: `elapsedMs` null while waiting, else since the press. */
  #flipState(): { readonly card: string; readonly elapsedMs: number | null; readonly waiting: number } | null {
    const gate = this.#flipGate();
    const card = gate ?? this.#flipTurning();
    if (card === null) return null;
    const dealt = this.#walkthrough.encounter.dealt;
    const owner = dealt.find((entry) => entry.instanceId === card)?.playerId;
    const shown = new Set(
      this.#walkthrough.steps
        .flatMap((step) => step.beats)
        .slice(0, this.#revealed)
        .map((beat) => beat.encounterInstanceId ?? null),
    );
    // The same player's cards not yet up, in the order dealt (RRG p. 47: they are revealed one at a time in that order).
    // Only those dealt as far as the screen has got: a surge's card is not waiting before the surge (issue #386).
    const waiting = dealt.filter(
      (entry) =>
        entry.playerId === owner &&
        entry.instanceId !== card &&
        !shown.has(entry.instanceId) &&
        dealtByBeat(entry, this.#revealed),
    ).length;
    return { card, elapsedMs: gate !== null ? null : this.time.now - this.#flip!.startedAt, waiting };
  }

  /**
   * Whether a card gets the spotlight: a boost card's flip (`boostSpotlight`, #1388) or an encounter card's reveal
   * (`encounterSpotlight`, #1531). Its setting is on, there is motion to show, and the player is watching the phase play
   * (not a review, a replay, a following guest's screen, the log, or a hidden panel).
   */
  #spotlightOn(kind: CardSpotlight["kind"]): boolean {
    const settings = appSession().settings;
    // Click to continue stops the phase on each card even under auto-advance: the player chose to be asked.
    const mode = kind === "boost" ? settings.boostSpotlight : settings.encounterSpotlight;
    const shows = boostSpotlightShows({
      mode,
      reducedMotion: settings.reducedMotion,
      review: this.#review !== null,
      replay: activeReplay() !== null,
      following: this.#following(),
      logView: this.#logView,
      // A hidden rail shows no boost card, but an encounter card still plays: a hidden rail never holds one (#1531).
      hidden: this.#hidden && kind === "boost",
    });
    return shows && !this.#waitingToStart();
  }

  /** Whether this boost card is shown by its spotlight here, for the table to leave its leaving to it. */
  spotlightShows(card: InstanceId): boolean {
    return this.#standDowns.shows(card, this.#spotlightOn("boost"), this.#shownPause()?.countedBoost?.instanceId);
  }

  /** Starts the spotlight on the boost card just turned faceup or the encounter card just revealed, if one is due. */
  #startSpotlight(): void {
    if (this.#spotlight !== null || this.#motion.leaving) return;
    const game = this.#latest?.game;
    if (!game) return;
    const spot = this.#dueSpotlight(game);
    if (spot === null) return;
    const settings = appSession().settings;
    // Watch again plays by itself: a card already read and pressed on once does not wait for a press again.
    const timing = cardSpotlightTimingOf(
      spot,
      this.#watchingAgain() ? { ...settings, boostSpotlight: "auto", encounterSpotlight: "auto" } : settings,
    );
    this.#spotlight = { spot, at: this.#revealed, startedAt: this.time.now, timing, sounded: new Set() };
    // Whatever path drew this beat, the phase does not close under the spotlight: `#endSpotlight` syncs it again.
    this.#closeTimer?.remove();
    this.#closeTimer = null;
    // On top of a decision sheet opened by the same update, from this frame on (`update` keeps it so).
    this.#orderAgainstChoice();
    // "Auto" ends on its own; "Click to continue" waits for the player (`#continueSpotlight`).
    this.#armSpotlightEnd();
  }

  /** The spotlight the beat on screen is due, marked as played, or null. */
  #dueSpotlight(game: GameState): CardSpotlight | null {
    const beats = this.#walkthrough.steps.flatMap((step) => step.beats);
    if (this.#spotlightOn("boost")) {
      const spot = boostSpotlightAt(beats, this.#revealed, this.#spotlit, {
        nameOf: (id) => cardName(game, id),
        printsBoost: (id) => printsBoostAbility(game, id),
      });
      if (spot !== null) {
        this.#spotlit.add(spot.key);
        // A window open on this very boost card (Preemptive Strike as it turns faceup, Chaos Control counting its
        // icons) is the player's to answer first, and the panel shows the card for it: the spotlight stands down. Any
        // other decision due after the flip (a damage window, a defend) waits under it until it has played
        // (`#orderAgainstChoice`).
        if (this.#shownPause()?.countedBoost?.instanceId !== spot.card) return spot;
        this.#standDowns.stoodDown(spot.card);
        return null;
      }
    }
    return this.#spotlightOn("encounter") ? this.#dueEncounterSpotlight(game, beats) : null;
  }

  /**
   * The encounter card just revealed, for its spotlight (#1531), marked as played. A facedown card waiting on Flip
   * Encounter Card, or still turning over, plays once it is face up, and opens on its face. A decision its reveal opened
   * (a "When Revealed" choice, an interrupt on the reveal) waits under it, as one after a boost card does.
   */
  #dueEncounterSpotlight(game: GameState, beats: readonly WalkthroughBeat[]): EncounterSpotlight | null {
    if (this.#flipGate() !== null || this.#flipTurning() !== null) return null;
    const spot = encounterSpotlightAt(
      beats,
      this.#revealed,
      this.#spotlit,
      {
        typeOf: (id) => encounterTypeWordOf(cardOf(game, id)?.type),
      },
      (card) => this.#flipped.has(card),
      this.#walkthrough.encounter,
    );
    if (spot !== null) this.#spotlit.add(spot.key);
    return spot;
  }

  /** Ends the spotlight when its timing says it is over, if that is known yet. */
  #armSpotlightEnd(): void {
    const playing = this.#spotlight;
    this.#spotlightTimer?.remove();
    this.#spotlightTimer = null;
    if (playing === null) return;
    const end = cardSpotlightEndAt(playing.spot, playing.timing);
    if (!Number.isFinite(end)) return;
    this.#spotlightTimer = this.time.delayedCall(Math.max(0, end - (this.time.now - playing.startedAt)), () =>
      this.#endSpotlight(),
    );
  }

  /**
   * A tap, a click, Enter / A / Start or Esc / B on the spotlight: a boost card's first press sends it on (its number
   * flies, then the phase carries on), an encounter card's turns it over and its next sends it on; one while it is
   * already going ends it at once (`cardSpotlightPress`).
   */
  #continueSpotlight(): void {
    const playing = this.#spotlight;
    if (playing === null) return;
    const timing = cardSpotlightPress(playing.spot, playing.timing, this.time.now - playing.startedAt);
    if (timing === "end") return this.#endSpotlight();
    this.#spotlight = { ...playing, timing };
    this.#armSpotlightEnd();
    this.#draw();
  }

  /** The card of each answer in the step panel, by its focus stop: Inspect on the answer reads the card. */
  #answerCards = new Map<string, InstanceId>();

  #inspectAnswer(): boolean {
    const focused = this.#route?.focused;
    const instanceId = focused ? this.#answerCards.get(focused) : undefined;
    if (instanceId === undefined) return false;
    this.scene.launch(SCENES.inspect, { instanceId });
    return true;
  }

  /**
   * The spotlight's Inspect button, Y or the Inspect key: opens the spotlit card's Inspect sheet once its face is up.
   * Auto stops, so the card waits for the player when the sheet closes (`cardSpotlightHeld`). The sheet shows the
   * printed card by its id: an encounter card can still be facedown in the game the table draws.
   */
  #inspectSpotlight(): boolean {
    const playing = this.#spotlight;
    const game = this.#latest?.game;
    if (playing === null || !game) return false;
    const elapsed = this.time.now - playing.startedAt;
    const press = cardSpotlightInspect(playing.spot, playing.timing, elapsed, cardOf(game, playing.spot.card)?.id);
    if (press === null) return false;
    const { cardId, timing } = press;
    if (timing !== playing.timing) {
      this.#spotlight = { ...playing, timing };
      this.#armSpotlightEnd();
      this.#draw();
    }
    this.scene.launch(SCENES.inspect, { card: { cardId, face: { kind: "front" } } });
    return true;
  }

  /** The spotlight has played (or the player tapped past it): the phase carries on from the boost card's beat. */
  #endSpotlight(): void {
    this.#spotlightTimer?.remove();
    this.#spotlightTimer = null;
    if (this.#spotlight === null) return;
    this.#spotlight = null;
    this.#syncTiming();
    this.#draw();
  }

  /**
   * Where a boost card's number lands: the card on the table where the table is beside the phase; under a full-screen
   * phase (a phone), the same card as this panel draws it (the activation's enemy, the main scheme callout), if it draws
   * it. Nowhere known yet (a scheme still on its way): nothing to point at.
   */
  #spotlightTarget(spot: BoostSpotlight, game: GameState): Rect | null {
    if (spot.target.kind === "unknown") return null;
    const onTable =
      this.#presentation === "full"
        ? null
        : (this.#boardScene()?.tableCardRect(
            spot.target.instanceId,
            spot.target.kind === "attack" ? "ATK" : undefined,
          ) ?? null);
    return (
      onTable ??
      hoverCardsOf(this).get(spot.target.instanceId) ??
      (spot.target.kind === "scheme" && spot.target.instanceId === game.mainScheme.instanceId
        ? this.#mainSchemeRect
        : null)
    );
  }

  /**
   * The pile an encounter card comes out of on the table beside the phase (#1531): its player's dealt cards, or the
   * encounter deck. None on a phone, or under the full-screen phase: it comes up from the bottom of the screen.
   */
  #encounterPile(spot: EncounterSpotlight): Rect | null {
    const { width, height } = this.scale.gameSize;
    if (this.#presentation === "full" || formFactorFor(width, height) === "phone") return null;
    const board = this.#boardScene();
    if (!board) return null;
    return spot.from === "dealt" && spot.seat !== null
      ? (board.tablePileRect("dealt", spot.seat) ?? board.tablePileRect("encounterDeck"))
      : board.tablePileRect("encounterDeck");
  }

  /**
   * Draws the spotlight over everything else this draw put up: a boost card's pointing at the enemy or scheme on the
   * table, or an encounter card's coming out of its pile.
   */
  #drawSpotlight(): void {
    this.#startSpotlight();
    const playing = this.#spotlight;
    const state = this.#latest;
    // Each kind of card publishes its own debug: a boost card's (#1388) and an encounter card's (#1531).
    const debug = (boost: unknown, encounter: unknown = null): void => {
      if (!__MC_TEST_HOOKS__) return;
      const hooks = window as unknown as { __mcBoostSpotlightDebug?: unknown; __mcEncounterSpotlightDebug?: unknown };
      hooks.__mcBoostSpotlightDebug = boost;
      hooks.__mcEncounterSpotlightDebug = encounter;
    };
    if (!playing || !state?.game || this.#motion.leaving) {
      debug(null);
      return;
    }
    const { spot, startedAt, timing } = playing;
    const motion = spotlightSounds(this.#boardScene()?.looseCards, playing.sounded);
    const { width, height } = this.scale.gameSize;
    // The wash covers the panel's cards: their hover rects go, and the spotlit card registers its own.
    resetHoverCards(this);
    const art = artFor(cardOf(state.game, spot.card), { kind: "front" });
    const name = cardName(state.game, spot.card);
    const elapsedMs = this.time.now - startedAt;
    // The Inspect button, for the debug hooks: its rect while it shows.
    let inspect: McButton | null = null;
    const inspectRect = (): Rect | null => (inspect?.container.visible ? inspect.rect : null);
    if (spot.kind === "boost") {
      const target = this.#spotlightTarget(spot, state.game);
      debug({ ...spot, name, targetRect: target, inspectRect });
      const drawn = drawBoostSpotlight(this, {
        spotlight: spot,
        art,
        name,
        view: { x: 0, y: 0, width, height },
        target,
        elapsedMs,
        timing: timing as SpotlightTiming,
        onContinue: () => this.#continueSpotlight(),
        onInspect: () => this.#inspectSpotlight(),
        ...motion,
      });
      inspect = drawn.inspect;
      this.#hintSpotlight(drawn.prompt, drawn.words);
    } else {
      const pile = this.#encounterPile(spot);
      const encounterTiming = timing as EncounterTiming;
      debug(null, {
        ...spot,
        name,
        presentation: this.#presentation,
        pileRect: pile,
        cardRect: encounterSpotlightCardRect({ x: 0, y: 0, width, height }),
        // Read when asked: Auto turns the card over without a redraw.
        turned: () => {
          const now = this.#spotlight;
          if (now?.spot.key !== spot.key) return null;
          return encounterFrameAt(this.time.now - now.startedAt, now.timing as EncounterTiming, spot.faceUp).turned;
        },
        hover: () => this.#hover?.shownKey ?? null,
        inspectRect,
      });
      const drawn = drawEncounterSpotlight(this, {
        spotlight: spot,
        art,
        name,
        cardId: cardOf(state.game, spot.card)?.id ?? null,
        view: { x: 0, y: 0, width, height },
        pile,
        elapsedMs,
        timing: encounterTiming,
        onPress: () => this.#continueSpotlight(),
        onInspect: () => this.#inspectSpotlight(),
        ...motion,
      });
      inspect = drawn.inspect;
      this.#hintSpotlight(drawn.prompt, drawn.words);
    }
    // The keys and the pad reach only the spotlight while it plays: Enter / A / Start (its one stop, the primary) and
    // Esc / B skip it. The panel's own stops, picks and toggles come back with the redraw that ends it.
    this.#pickTaps.clear();
    this.#secondaryStop = null;
    this.#primaryStop = "spotlight";
    this.#route?.set(
      ["spotlight"],
      new Map([["spotlight", { rect: { x: 0, y: 0, width, height }, activate: () => this.#continueSpotlight() }]]),
    );
  }

  /** The pad's A beside a spotlight's prompt, on its plate and fading with it: the words speak of a tap or a click. */
  #hintSpotlight(prompt: Rect, words: Phaser.GameObjects.Container): void {
    this.#hints.custom(
      (set, snapshot) => (set === "pad" ? specsForShortcuts(["activate"], snapshot) : null),
      18,
      ({ width }) => ({ x: prompt.x - width - 8, y: prompt.y + prompt.height / 2 }),
      { into: words },
    );
  }

  /** Next card: release the held card and show the next beat at once. */
  #nextCard(): void {
    if (this.#spotlight !== null) return;
    const held = this.#heldCard();
    if (held === null) return;
    this.#released.add(held);
    this.#revealed = advanceReveal(this.#revealed, totalBeatsOf(this.#walkthrough));
    this.#syncTiming();
    this.#draw();
  }

  /** True when the finished phase is shown as the held-open recap rather than the walkthrough panel. */
  #recapShowing(reveal: Reveal): boolean {
    if (this.#review) return true;
    // A game that ended is shown out through the rail, not held open on a recap whose Start would start nothing.
    if (this.#latest?.game?.outcome) return false;
    if (!(this.#walkthrough.complete && reveal.caughtUp)) return false;
    // "on" skips the recap, except under reduced motion where nothing may close on a timer. A replay plays on by itself
    // whatever the motion setting (#892): it never waits on Start player phase.
    return this.#autoAdvance() !== "on" || (appSession().settings.reducedMotion && !activeReplay());
  }

  /** The recap's AUTO-ADVANCE toggle: OFF to "afterPause", anything else back to "off". Saved like any setting. */
  #toggleAutoAdvance(): void {
    if (this.#following()) return;
    const settings = appSession().settings;
    appSession().settings = {
      ...settings,
      villainAutoAdvance: settings.villainAutoAdvance === "off" ? "afterPause" : "off",
    };
    this.#syncTiming();
    this.#draw();
  }

  #drawing = false;
  /** When the docked defend first found its panel too small for the options (`#drawDefend`). */
  #unfitSince: number | null = null;

  /** Every draw empties the card rects the hover popover reads, draws, then lets the popover rebuild where the pointer is. */
  #draw(): void {
    // The Board announces each step of the dock's width change from inside `setVillainDock`, which this draw calls: a
    // draw already under way reads the new rectangles right after, so the nested one has nothing to add.
    if (this.#drawing) return;
    this.#drawing = true;
    const presentationBefore = this.#presentation;
    const asideBefore = this.#cardsAside;
    const revealedBefore = this.#revealed;
    try {
      resetHoverCards(this);
      this.#decisionDock = null;
      // The log is a DOM panel the redraw does not sweep away: it is shown again only by a draw that reaches it.
      this.#logPanel.hide();
      // A spotlight due on this beat starts before the panel is drawn, and the panel under it (the boost row, the log,
      // happening now, the table's hold) stays one beat before the flip until it has played: the card turns over in
      // the spotlight first, then settles in the row (#1388).
      this.#startSpotlight();
      const under = this.#spotlight;
      const focused = this.#route?.focused ?? null;
      this.#drawPanel();
      this.#drawSpotlight();
      // One that could only start once the panel was drawn (it brought a hidden rail back for a decision): the panel
      // goes again, a beat behind like the rest.
      if (under === null && this.#spotlight !== null) {
        this.#drawPanel();
        this.#drawSpotlight();
      }
      if (this.#spotlight === null) this.#drawGuideStamp();
      // Back from Watch again: the keys and the pad are on it, not on the button the phase's Skip has become.
      if (this.#again && this.#backAt === null && this.#spotlight === null && !this.#watchingAgain()) {
        this.#backAt = this.time.now;
        if (focused !== null) this.#route?.focusKey("watch-again");
      }
      if (this.#latest?.game) this.#shaped = true;
      // The dock the decision sheet has stays put under a spotlight: the panel a beat behind has no decision to dock
      // yet, and the sheet would jump to full screen and back. The redraw that ends the spotlight publishes it.
      if (this.#spotlight === null) this.#publishDecisionDock();
      this.#publishSheetHost();
      // The question waits hidden until the table is its own.
      if (this.#cardsAside !== asideBefore && this.scene.isActive(SCENES.choice))
        (this.scene.get(SCENES.choice) as ChoiceOverlay).refresh();
      // The decision sheet normally wins the top z-order, so what must be acted on is never under the narration; what
      // this screen answers itself keeps it on top. Judged here, from the panel just drawn (`#panelAsking`): judged
      // before the draw, the sheet came up over the panel's own question for a frame.
      this.#orderAgainstChoice();
      this.#hover?.onDraw();
      this.#publishCursor(false);
    } finally {
      this.#drawing = false;
    }
    // Only a draw sets the presentation, and the hold stands down where it is "full" or "hidden". With no reveal timer
    // to pick that up (reduced motion), the first draw of a phase, HIDE or bringing the rail back re-runs the catch-up
    // here, so it stops on (or moves past) a held card for the shape actually on screen.
    if (appSession().settings.reducedMotion && this.#presentation !== presentationBefore) {
      this.#syncTiming();
      if (this.#revealed !== revealedBefore) this.#draw();
    }
  }

  /** The panel, a beat before the boost card in the spotlight while one plays (`#draw`). */
  #drawPanel(): void {
    const shown = this.#revealed;
    const under = this.#spotlight;
    if (under !== null) this.#revealed = Math.min(shown, under.at - 1);
    try {
      this.#drawNow();
    } finally {
      this.#revealed = shown;
    }
  }

  /** Where the table's motion has got to in the reveal; null before the phase's first draw. */
  #movedTo: number | null = null;
  /** The last step's motion on loose cards, for "Show that again". */
  #lastMotion: VillainMotionPlan | null = null;
  #stepsShown: Reveal | null = null;
  /** The enemies numbered so far in the step panel, for the order it belongs to. */
  #sheetPick: { readonly choiceId: string; readonly ids: readonly string[] } | null = null;
  /** The panel is asking the question itself this draw, so the decision's sheet waits under the phase. */
  #panelAsking = false;
  /** The single answer pressed once on the table, waiting for its second press. */
  #armed: { readonly choiceId: string; readonly optionId: string } | null = null;
  #dockOpen = false;
  /** The height the table keeps for the dock through the current step (`heldDockHeight`). */
  #heldDock: HeldDock | null = null;
  /** Auto, Skip, Hide and Log are out over the steps of an upright phone's dock. */
  #dockMenu = false;
  /** Since when nothing has been asked, and Skip has stood where the named button does. */
  #footSkipSince: number | null = null;

  /** Has the table play what this step of the reveal changes on it (`view/loose-villain-motion.ts`). */
  #moveTable(game: GameState): void {
    const { moved, step } = motionStep(this.#movedTo, this.#revealed);
    this.#movedTo = moved;
    if (!step) return;
    const { from, to } = step;
    const after = to >= totalBeatsOf(this.#walkthrough) ? game : tableAt(this.#walkthrough, to);
    if (!after) return;
    const beats = this.#walkthrough.steps.flatMap((step) => step.beats);
    const facedownAt = (at: number) => tableHoldOf(this.#walkthrough, at)?.facedown ?? [];
    const dealtBefore = new Set(facedownAt(from).map((card) => card.instanceId));
    const before = tableAt(this.#walkthrough, from);
    const revealed = beats.slice(0, to).flatMap((beat) => (beat.encounterInstanceId ? [beat.encounterInstanceId] : []));
    const plan = planVillainMotion({
      ...(before ? { ...leftBetween(before, after, revealed), boosts: boostsBetween(before, after) } : {}),
      activation: resolvedBetween(beats, from, to, after),
      floats: beats.slice(from, to).flatMap((beat) => beat.floats ?? []),
      dealt: facedownAt(to).filter((card) => !dealtBefore.has(card.instanceId)),
      opening: from === 0,
      defense: defenseBetween(beats, from, to),
      // A catch-up (Skip, reduced motion's jump from stop to stop) moves nothing, and fades what it passed.
      still: appSession().settings.reducedMotion || to - from > MOST_BEATS_MOVED,
    });
    if (plan) {
      this.#lastMotion = plan;
      this.#boardScene()?.landVillainMotion(plan);
    }
  }

  #drawNow(): void {
    // Whatever draws the step panel marks the table again; every other presentation leaves it unmarked.
    this.#boardScene()?.setVillainMarks([]);
    this.#panelAsking = false;
    this.#cardsAside = false;
    // Already fading out (Skip, Continue, Esc, or the auto-close timer) — a
    // beat arriving mid-fade must not redraw the panel out from under the tween.
    if (this.#motion.leaving) return;
    const state = this.#latest;
    if (!state?.game) return;
    const game = state.game;
    // Two readings of "who is looking": `actor`, the hero the store shows (whoever must act), decides what this screen
    // lets the player do; `viewer`, the hero this device holds in a room, words the narration, so another seat's attack
    // or defend never reads as "you" (#1017). Outside a room, and for a decision this device acts for, they are the same.
    const actor = state.perspectiveId;
    const viewer = this.#viewer(state);
    // The table keeps the round and step the rail is on while the engine's run is ahead of it, and has no End turn or
    // Undo until the phase closes (`BoardScene.setVillainReplay`).
    if (!this.#review) {
      this.#moveTable(game);
      this.#boardScene()?.setVillainReplay({
        beats: this.#revealed,
        hold: tableHoldOf(
          this.#walkthrough,
          this.#revealed,
          (this.#flipGate() ?? this.#flipTurning()) as InstanceId | null,
        ),
      });
    }
    // `inspectModel` wants a real seat; every render past setup has one, and
    // the rare moment it doesn't (no perspective assigned yet) falls back to
    // whoever's actually deciding right now rather than throwing.
    const viewerId: PlayerId = actor ?? game.firstPlayerId;

    for (const button of this.#buttons) button.destroy();
    this.#buttons = [];
    this.#mainSchemeRect = null;
    this.#hints.reset();
    this.#pickTaps.clear();
    this.#recapRegions = [];
    this.#answerCards.clear();
    this.#primaryStop = null;
    this.#secondaryStop = null;
    this.#padPeek = null;
    this.#padExpand = null;
    // "All details" was asked of one question; another, or that one taken back, starts in the dock again.
    if (this.#detailsFor !== (game.pendingChoice?.choiceId ?? null)) this.#detailsFor = null;
    destroyChildren(this);

    const { width, height } = this.scale.gameSize;
    const guidedSmall = isSmallScreen(formFactorFor(width, height)) && this.#boardScene()?.guideStripContent() != null;
    // A lesson's strip takes the height an upright phone's stack needs on a small phone held sideways.
    const formFactor = (guidedSmall ? sheetFormFactorFor : formFactorFor)(width, height);
    const phone = formFactor === "phone";
    const reveal = revealOf(this.#walkthrough, this.#revealed);
    const boostCount = reveal.current?.activation?.boosts.length ?? 0;
    // A flip that is due brings the docked panel forward, the way a held decision does: out of hiding, out of a peek.
    if (this.#flipGate() !== null || this.#flipTurning() !== null) {
      this.#hidden = false;
      this.#hiddenChoice = null;
      this.#leavePeek();
    }
    // So does an interrupt that would leave a cost unpaid (#1655), once: the peek's banner has no room for the warning.
    // The player may peek again after reading it.
    const pausedInline = this.#ownInterrupt(game);
    const { pendingChoice } = game;
    const costWarning = pausedInline ? this.#costWarning(game) : null;
    if (costWarning && pendingChoice && this.#costWarnedFor !== pendingChoice.choiceId) {
      this.#costWarnedFor = pendingChoice.choiceId;
      this.#hidden = false;
      this.#leavePeek();
    }

    // Guided mode G7c (`docs/guided-mode.md` §4 "Left for G7"): on desktop/tablet landscape this full-bleed panel
    // used to draw straight over Board's own guide rail, hiding the lesson's copy entirely — so it leaves the
    // rail's own reserved width clear instead of covering it (`BoardScene.guideRailWidth`). On a small screen
    // there's no rail to leave room for, but there's also no room for the full callout — a compact bottom strip
    // (`ui/guide-strip.ts`) takes a fixed slice of the *height* instead, inside this same panel rather than a
    // separate overlay on top of it.
    const boardScene = this.#boardScene();
    const guideRailWidth = boardScene?.guideRailWidth() ?? 0;
    const guideStrip = isSmallScreen(formFactor) ? (boardScene?.guideStripContent() ?? null) : null;
    const stripHeight = guideStrip ? GUIDE_STRIP_HEIGHT : 0;
    const bounds: Rect = { x: guideRailWidth, y: 0, width: width - guideRailWidth, height: height - stripHeight };
    const loose = boardScene?.looseCardsShown() === true;
    const layout = villainPhaseLayout(bounds, formFactor, loose && pausedInline ? 0 : boostCount, guideStrip !== null);
    // Docked beside the table (D1/D2) unless the player turned the docked table off, or this form factor's docked
    // shape is not drawn yet; then the full-screen panel below. The recap and the viewer's own defend dock too
    // (B1/B2, TB1-TB3), and widen the dock for it, until the player presses EXPAND for the full-screen screens.
    const recapNow = !pausedInline && this.#recapShowing(reveal);
    const settings = appSession().settings;
    const dockedDefendId = this.#dockedDefendId();
    const dockedDecisionId = this.#dockedDecisionId();
    const dockedBase = villainPresentationFor({
      size: { width, height },
      dockTable: settings.villainDockTable,
      recap: false,
      peeking: false,
    });
    // A tutorial's bottom guide strip lives inside the full-screen panel on a small screen, so a lesson keeps it.
    const dockedRecap =
      recapNow &&
      !this.#recapExpanded &&
      guideStrip === null &&
      guideRailWidth === 0 &&
      dockedBase !== "full" &&
      // A phone's foot has no room for it over a table worth seeing: it is read full screen, as its design draws it.
      !(formFactor === "phone" && dockedBase === "band") &&
      !this.#lowDock();
    const docking = villainPresentationFor({
      size: { width, height },
      dockTable: settings.villainDockTable,
      recap: (recapNow && !dockedRecap) || guideStrip !== null,
      guided: guideRailWidth > 0,
      // A defend peeks too (#231): the banner's ANSWER brings its docked panel back.
      peeking: this.#peeking && !dockedRecap,
    });
    // The sheet of cards in play is asking (`board/loose/play-sheet.ts`): a phase that does not stand beside the table
    // draws nothing, so the villain and schemes the choice may depend on are in view above it.
    if (playSheetAnswering() && docking !== "rail" && docking !== "band") {
      boardScene?.setVillainDock(null);
      return;
    }
    // A dock too low for the interrupt window's lines and buttons gives way to the full screen (#1655).
    const dockPanel =
      pausedInline && (docking === "band" || docking === "rail")
        ? boardScene?.villainPanelFor(docking, docking === "rail" ? villainDockWidthFor(width) : 0)
        : null;
    const viewport: Rect = { x: 0, y: 0, width, height };
    // The foot of a table of loose cards: as short as asks the question whole, or opened, or else the full screen.
    const asksAt = (grow: number): boolean =>
      dockAsksInterrupt(
        { ...viewport, height: villainBandOptions(viewport, grow).villainFoot ?? 0 },
        pausedInline?.length ?? 0,
        costWarning,
      );
    // On loose cards the step panel answers it, and "All details" leaves it. A guided lesson keeps the dock: its words
    // point at it.
    const stepsAsk = pausedInline !== null && loose && !this.#guideActive();
    const detailed = stepsAsk && this.#detailsFor !== null;
    const steps = stepsAsk && docking === "band";
    // An upright phone's foot opens for the answers with their cards.
    const stamped =
      stepsAsk &&
      pausedInline.some((option) => (preventionAmountOf(game, gameDeps(), option)?.prevented ?? 0) > 0) &&
      costWarning === null;
    const openHeight =
      width < height && width < 600
        ? askingDockHeight(pausedInline?.length ?? 0, stamped, height)
        : openDockHeight(viewport);
    const openGrow = dockGrowFor(viewport, openHeight);
    const openForInterrupt = steps && !detailed && !asksAt(0) && asksAt(openGrow);
    const besideHolds =
      !stepsAsk ||
      !dockPanel ||
      stepPanelFits("side", dockPanel, {
        choices: pausedInline.length > 1 ? pausedInline.length : 0,
        offer: pausedInline.length === 1,
        second: true,
      });
    const fits = steps
      ? !detailed && (asksAt(0) || openForInterrupt)
      : !dockPanel ||
        (!detailed &&
          besideHolds &&
          dockHoldsInterrupt(docking === "band" ? "band" : "rail", {
            panel: dockPanel,
            revealing: false,
            interruptOptions: pausedInline?.length ?? 0,
            interruptWarning: costWarning !== null,
            cardScale: cardSizeFactor(settings.cardSize),
          }));
    const kind = fits ? docking : "full";
    this.#dockTooLow = !fits;
    // The interrupts are on screen, so a hidden phase is back, as it is when the dock has room for them.
    if (!fits) {
      this.#hidden = false;
      this.#hiddenChoice = null;
    }
    // The hand stays in view beside every docked shape, so it says when each card can answer (#129, #138).
    const docked = kind !== "full" && !(this.#hidden && (kind === "rail" || kind === "band"));
    boardScene?.setVillainHandTags(docked ? this.#handTags(game, actor) : null);
    // Peeked past a pick of players: the whole table, and the question's own banner is the way back.
    // The log, opened from there, is still the phase's to show.
    // A phase with the whole screen ("Show the table beside it" off) steps off for the pick itself too: the cards come
    // from the table and go home to it. Not before the sheet may be on top: the phase has its steps to show first.
    this.#drawnForPick = this.#picksPlayersOnTheTable();
    // A look past the pick ends when the seat is given back: the banner it came back by went with the question.
    if (!this.#drawnForPick) this.#pickAside = null;
    const coversPick =
      kind === "full" &&
      (this.#pickFlying || (this.#drawnForPick && !this.#placement().recapOnTop && this.#spotlight === null));
    // A question about cards is asked by the table itself, which has the whole screen for it until it is answered.
    this.#cardsAside =
      !this.#logView &&
      this.#asksCardsOnTheTable() &&
      !this.#placement().recapOnTop &&
      this.#spotlight === null &&
      !this.#motion.leaving;
    const lookedPast = this.#pickAside !== null && this.#pickAside === game.pendingChoice?.choiceId;
    if (!this.#logView && (lookedPast || coversPick || this.#cardsAside)) {
      boardScene?.setVillainDock(null);
      this.#presentation = "hidden";
      return;
    }
    // A docked decision widens the rail only when it is decided on cards; a list of answers reads in the ordinary rail.
    const cardDecision =
      dockedDecisionId !== null &&
      (game.pendingChoice?.options.every((option) => decisionOptionIsCard(option.ref.kind)) ?? false);
    // On loose cards the table keeps one size from step to step: the step panel answers a defend or an order at its
    // ordinary width, and only what cannot be read there widens it.
    const unfitDefend = dockedDefendId !== null && !this.#defendFitsSteps(game);
    const wide = loose ? unfitDefend : dockedDefendId !== null || cardDecision || dockedRecap;
    // The tall band's compact hero row says who is defending only while a defend is up (`#drawDefend` sets it).
    if (!(dockedDefendId !== null && kind === "band")) boardScene?.setVillainSeatNote(null);
    this.#stepsShown = reveal;
    if ((kind === "rail" || kind === "band") && boardScene) {
      // Any decision of the player's own: one the dock answers, or one the full-screen sheet takes over the phase.
      const ownDecision = this.#sheetOverPhase() ? (game.pendingChoice?.choiceId ?? null) : null;
      const inlineChoice = pausedInline
        ? (game.pendingChoice?.choiceId ?? null)
        : (dockedDefendId ?? dockedDecisionId ?? ownDecision);
      // A new decision of the player's own brings a hidden rail back: its answer controls live on the rail. So does
      // the recap, which used to take the whole screen whatever the rail was doing.
      if (this.#hidden && ((inlineChoice !== null && inlineChoice !== this.#hiddenChoice) || dockedRecap)) {
        this.#hidden = false;
        this.#hiddenChoice = null;
      }
      if (this.#hidden) {
        boardScene.setVillainDock(null);
        this.#drawHiddenHandle(width);
        return;
      }
      const asked = dockedDecisionId !== null && this.#asksInSteps(game) ? game.pendingChoice?.prompt : null;
      const rowsAsked =
        asked?.kind === "chooseOption"
          ? game.pendingChoice!.options.length + (asked.unavailable?.options.length ?? 0)
          : 0;
      // A narrow foot grows for answers shown with their cards; `asksAt` has settled what an interrupt needs.
      const tilesAsked =
        rowsAsked > 0 || width >= height || width >= 600
          ? 0
          : (pausedInline?.length ??
            (dockedDefendId !== null || (asked && asked.kind !== "chooseOption")
              ? (game.pendingChoice?.options.length ?? 0)
              : 0));
      const footNeeds =
        rowsAsked > 0
          ? sentenceDockHeight(rowsAsked)
          : tilesAsked > 0
            ? askingDockHeight(tilesAsked, stamped, height)
            : stamped && width < height
              ? VILLAIN_STAMPED_DOCK
              : 0;
      // The table keeps still through a step: what the step has needed of the dock is not given back until the next.
      // A pick of players is asked on the hero cards over the table (#659), so nothing under them moves: the dock stays
      // as the phase had it while it is asked and while the cards fly home.
      const still = loose && (this.#pickFlying || this.#picksPlayersOnTheTable());
      if (loose && kind === "band")
        this.#heldDock = heldDockHeight(
          viewport,
          this.#heldDock,
          still && this.#heldDock ? this.#heldDock.step : this.#stepAt(this.#revealed),
          still ? 0 : Math.max(openForInterrupt ? openHeight : 0, footNeeds),
        );
      const held = this.#heldDock?.dock ?? 0;
      const dock = Math.max(held, this.#dockOpen ? detailsDockHeight(viewport) : 0);
      // A dock along the foot is a few rows high: the log opens where the table has its own instead (#1803).
      const logOverFoot = this.#logView && loose && kind === "band";
      // The wide rail on desktop; the tall band on a tablet in landscape (TB1/TB2).
      boardScene.setVillainDock(
        logOverFoot ? "log" : kind,
        kind === "rail" ? (wide ? villainWideDockWidthFor(width) : villainDockWidthFor(width)) : 0,
        {
          tall: bandGrowsTall({
            // The short dock answers where it stands; it grows only for what has no room in it.
            dockedDecision: still
              ? false
              : loose
                ? dockedRecap || unfitDefend || (dockedDecisionId !== null && !this.#asksInSteps(game))
                : wide || dockedDecisionId !== null,
            interruptOptions: loose ? 0 : (pausedInline?.length ?? 0),
            interruptWarning: !loose && costWarning !== null,
          }),
          // What the step has needed, or as far as "All details" opens it.
          ...(loose ? { grow: dock > 0 ? dockGrowFor(viewport, dock) : 0 } : {}),
        },
      );
      const panel = boardScene.villainDockRects()?.panel;
      if (panel) {
        if (this.#logView) {
          // The way out if the phase closes under it.
          if (logOverFoot) this.#dockEdge = isSmallScreen(formFactor) ? "bottom" : "right";
          this.#drawLogView(kind, panel, formFactor);
          return;
        }
        if (
          this.#drawDockedAnswer(kind, panel, null, dockedDefendId, dockedDecisionId, dockedRecap, game, actor, viewer)
        )
          return;
        this.#drawRail(kind, panel, reveal, game, viewer, viewerId);
        return;
      }
    }
    if ((kind === "tab" || kind === "peek") && boardScene) {
      boardScene.setVillainDock(kind);
      const rects = boardScene.villainDockRects();
      if (rects?.footer && kind === "tab" && rects.panel) {
        if (this.#logView) {
          this.#drawLogView(kind, rects.panel, formFactor);
          return;
        }
        if (
          this.#drawDockedAnswer(
            "tab",
            rects.panel,
            rects.footer,
            dockedDefendId,
            dockedDecisionId,
            dockedRecap,
            game,
            actor,
            viewer,
          )
        )
          return;
        this.#drawRail("tab", rects.panel, reveal, game, viewer, viewerId, rects.footer);
        return;
      }
      if (rects?.footer && kind === "peek") {
        this.#drawPeek(rects.footer, rects.peekArea ?? rects.footer, reveal, game, viewer);
        return;
      }
    }
    boardScene?.setVillainDock(null);
    this.#presentation = "full";

    const scrim = this.add.graphics();
    scrim.fillStyle(surface.ink.hex, 0.7).fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
    // A Graphics scrim takes no pointer, and Phaser routes a press to the scene beneath unless an interactive object
    // of this scene is under it. So every step (not only the ones whose buttons happen to sit there) lays one
    // interactive zone over everything it covers, the way Inspect, Hold on and End-turn confirm do; the strip and
    // the panel's own controls are drawn after it and take their own presses first. The Board's guide rail, left
    // clear on purpose, stays live.
    addPressShield(this, { x: bounds.x, y: 0, width: bounds.width, height });
    const panelsFrom = this.children.list.length;

    if (this.#logView) {
      this.#drawLogView("full", layout.panel, formFactor);
      return;
    }

    if (recapNow) {
      // A review shows the phase as it ended, not the table as it is now.
      if (this.#review) this.#drawRecap(bounds, formFactor, this.#review.after, this.#review.viewer);
      else this.#drawRecap(bounds, formFactor, game, viewer);
      // In from the same edge it leaves by (the owner, 2026-10-14: it rose in from the bottom and slid out right).
      this.#motion.enter(this, { scrim: [scrim], panels: [] });
      this.#recapShownAt ??= this.time.now;
      const viewport: Rect = { x: 0, y: 0, width, height };
      slideIn(
        this,
        this.children.list.slice(panelsFrom),
        slideOffset(villainSlideEdge(formFactor), viewport, viewport),
        this.time.now - this.#recapShownAt,
      );
      return;
    }

    const g = this.add.graphics();
    g.fillStyle(surface.ink.hex, 1).fillRect(layout.panel.x, layout.panel.y, layout.panel.width, layout.panel.height);
    g.lineStyle(border.object, surface.paper.hex, 1);
    g.strokeRect(layout.panel.x, layout.panel.y, layout.panel.width, layout.panel.height);

    // Header: title, skip control.
    const title = this.add
      .text(
        layout.title.x,
        layout.title.y,
        t("villainPhase.titleRound", { round: this.#walkthrough.round }),
        textStyle({ ...typeRole.screenTitle }, accent.heroRed.hex),
      )
      .setOrigin(0, 0)
      .setLetterSpacing(1);

    this.#pushHinted(
      ["cancel"],
      "ink",
      null,
      new McButton(this, {
        kind: "onInk",
        label: t("villainPhase.skip"),
        type: typeRole.label,
        rect: layout.skip,
        onClick: () => this.#skip(),
      }),
    );
    // Full screen covers the title bar's line, so the log's way in is here.
    const logRect: Rect | null = this.#logLocked()
      ? null
      : { x: layout.skip.x - 8 - 64, y: layout.skip.y, width: 64, height: layout.skip.height };
    if (logRect) {
      this.#pushHinted(
        ["log"],
        "ink",
        null,
        new McButton(this, {
          kind: "onInk",
          label: t("villainPhase.log"),
          type: typeRole.label,
          rect: logRect,
          onClick: () => this.toggleLog(),
        }),
      );
    }
    // "All details" on loose cards brought the phase full screen; the same words' opposite takes it back to the table.
    const backRect: Rect | null =
      this.#detailsFor === null
        ? null
        : { x: (logRect ?? layout.skip).x - 8 - 96, y: layout.skip.y, width: 96, height: layout.skip.height };
    const back = (): void => {
      this.#detailsFor = null;
      this.#draw();
    };
    if (backRect) {
      this.#pushHinted(
        ["expand"],
        "ink",
        null,
        new McButton(this, {
          kind: "onInk",
          label: t("villain.steps.less"),
          type: typeRole.label,
          rect: backRect,
          onClick: back,
        }),
      );
      this.#padExpand = back;
    }
    const titleEnd = (backRect ?? logRect ?? layout.skip).x - 12;
    fitText(title, Math.min(layout.title.width, titleEnd - layout.title.x), phone ? 22 : 34);

    label(
      this,
      layout.subtitle.x,
      layout.subtitle.y,
      this.#subtitle(reveal),
      typeRole.label,
      surface.paper.hex,
      ink.secondary,
    );

    if (!phone) {
      if (layout.stepStrip.height > 0) this.#drawStepStrip(layout.stepStrip, reveal.steps);
    } else this.#drawStepLine(layout.stepLine, reveal.steps);

    // `this.#walkthrough.pausedAt`, not `reveal.current?.pause`: the engine's own `game.pendingChoice` and this
    // are set together the instant `choiceRequested` arrives (`appendWalkthrough`), but the *reveal* cursor
    // paces beats onto the screen over time for the narration's benefit and can still be a beat or two behind on
    // the very same frame. Gating the interrupt panel on the cursor left the panel undrawn — and its "Play"/"Let
    // it resolve" buttons unbuilt — for as long as the cursor took to catch up, while `#orderAgainstChoice`
    // (keyed off `game.pendingChoice` directly, the same as here) had already put this scene on top of and taking
    // input over `ChoiceOverlay`, hiding its already-correct answer controls underneath an unfinished panel. A
    // phone Spider-Sense prompt during a busy villain-phase beat sequence could sit that way for over a second on
    // the first frame it appeared, tappable only once the cursor happened to catch up on its own.
    const pause = this.#shownPause();
    const inline = this.#ownInterrupt(game);

    const stops = new Map<string, FocusStop>([["skip", { rect: layout.skip, activate: () => this.#skip() }]]);
    if (logRect) stops.set("log", { rect: logRect, activate: () => this.toggleLog() });
    if (backRect) stops.set("expand", { rect: backRect, activate: back });
    let finished: boolean;

    if (inline) {
      // The inline interrupt window takes over the whole main column (and, on
      // phone, the rail too — P09's "full-bleed interrupt") rather than
      // fighting the breakdown/queued layout for room it doesn't have.
      // On a screen too low for the step strip it takes the footer's row as well, or its cards would have no room.
      const mergedBottom = phone
        ? layout.phaseLog.y + layout.phaseLog.height
        : layout.stepStrip.height > 0
          ? layout.queued.y + layout.queued.height
          : layout.footer.y + layout.footer.height;
      const merged: Rect = {
        x: layout.happeningNow.x,
        y: layout.happeningNow.y,
        width: layout.happeningNow.width,
        height: mergedBottom - layout.happeningNow.y,
      };
      this.#drawInterrupt(
        merged,
        inline,
        game,
        viewerId,
        pause!,
        formFactor,
        stops,
        // `this.#walkthrough.activation`, not `reveal.current?.activation`: the same reveal-cursor lag as `pause`
        // above (`this.#walkthrough.pausedAt`'s own comment) left this panel's source-card strip missing on the
        // first frame even once that fix showed the panel itself and its buttons.
        this.#walkthrough.activation,
      );
      if (!phone) {
        // L02's own point: the team rail stays legible behind the interrupt.
        this.#drawTeamStatus(
          layout.teamStatus,
          teamStatusOf(game, gameDeps(), activationTargetOf(reveal.current?.activation ?? null)),
          viewer,
        );
        this.#drawMainScheme(layout.mainScheme, mainSchemeCalloutOf(game, gameDeps()));
        this.#drawPhaseLog(layout.phaseLog, reveal);
      }
      // On a short viewport the footer's row falls inside the interrupt panel. All it would say while a decision is
      // open is "Waiting on the decision above.", so there it gives way rather than being drawn under the buttons.
      const footerClear = layout.footer.y >= merged.y + merged.height || layout.footer.x >= merged.x + merged.width;
      finished = footerClear ? this.#drawFooter(layout.footer, reveal) : false;
    } else {
      this.#drawHappeningNow(layout.happeningNow, reveal, game, viewer, stops);
      this.#drawBoosts(layout.boosts, reveal.current?.activation ?? null, game, viewerId, formFactor);
      this.#drawQueued(layout.queued, queuedActivationsOf(game, gameDeps()), game, viewer);
      this.#drawTeamStatus(
        layout.teamStatus,
        teamStatusOf(game, gameDeps(), activationTargetOf(reveal.current?.activation ?? null)),
        viewer,
      );
      this.#drawMainScheme(layout.mainScheme, mainSchemeCalloutOf(game, gameDeps()));
      this.#drawPhaseLog(layout.phaseLog, reveal);
      finished = this.#drawFooter(layout.footer, reveal);
    }

    // Last, so the focus ring sits over the button it frames.
    if (finished) stops.set("continue", { rect: layout.footer, activate: () => this.#close() });

    // The bottom guide strip (guided mode G7c), drawn last so it sits over everything else this frame put down —
    // and its own controls registered as focus stops (§3.10, §7 accessibility fix), after Skip, so Tab/arrows and
    // Enter/A can reach Skip this step/Stop tutorial/Got it, not just Escape (which already skipped this screen's
    // own step before this fix).
    const guideStripRects = guideStrip
      ? drawGuideStrip(this, { x: 0, y: height - stripHeight, width, height: stripHeight }, guideStrip)
      : null;
    if (guideStripRects) {
      stops.set("guide-skip", { rect: guideStripRects.skip, activate: () => guideStrip!.onSkip() });
      stops.set("guide-stop", { rect: guideStripRects.stop, activate: () => guideStrip!.onStop() });
      if (guideStripRects.primary) {
        stops.set("guide-primary", { rect: guideStripRects.primary, activate: () => guideStrip!.onPrimary?.() });
      }
    }
    this.#route?.set(
      [
        "flip",
        ...villainPhaseFocusOrder(
          finished,
          inline?.map((o) => o.optionId) ?? [],
          guideStrip ? { hasPrimary: Boolean(guideStrip.onPrimary) } : undefined,
        ),
        "expand",
        "log",
      ],
      stops,
    );

    // Headless click-through hook only (never referenced by product code) — mirrors `scenes/board.ts`'s own
    // `__mcBoardDebug`, so a script can find the footer "Continue" button's real screen rect instead of a
    // hardcoded pixel guess or re-deriving `villainPhaseLayout`'s own math.
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug = {
        presentation: () => this.#presentation,
        continueRect: () => (finished ? layout.footer : null),
        skipRect: () => layout.skip,
        flipRect: () => stops.get("flip")?.rect ?? null,
      };
    }

    this.#motion.enter(this, { scrim: [scrim], panels: this.children.list.slice(panelsFrom) });
  }

  /** The docked answer, when the phase has one: the defend, another decision, or the recap, drawn into the dock's panel. */
  #drawDockedAnswer(
    kind: "rail" | "band" | "tab",
    panel: Rect,
    footer: Rect | null,
    defendId: string | null,
    decisionId: string | null,
    recap: boolean,
    game: GameState,
    actor: PlayerId | null,
    viewer: PlayerId | null,
  ): boolean {
    if (defendId !== null) {
      const reveal = this.#stepsShown && this.#stepsShape(kind) !== null ? this.#stepsShown : null;
      if (reveal && !this.#heldChoice() && this.#defendFitsSteps(game))
        return this.#drawSteps(kind, panel, reveal, game, viewer, actor, true);
      return this.#drawDefend(kind, panel, footer, game, actor);
    }
    if (decisionId !== null) {
      const reveal = this.#stepsShown && this.#stepsShape(kind) !== null ? this.#stepsShown : null;
      if (reveal && this.#asksInSteps(game)) return this.#drawSteps(kind, panel, reveal, game, viewer, actor, false);
      this.#drawDockedDecision(kind, panel, footer, decisionId);
      return true;
    }
    if (recap) {
      // A band that did not grow tall (a table too short for it) has no room for the story strip: the full-screen
      // recap takes over once the grace is up.
      if (kind === "band" && panel.height < RECAP_BAND_MIN_HEIGHT) {
        if (!this.#dockStillGrowing(panel)) {
          this.#recapExpanded = true;
          this.time.delayedCall(0, () => this.#draw());
        }
        return true;
      }
      this.#unfitSince = null;
      this.#drawDockedRecap(kind, panel, footer, game, viewer);
      return true;
    }
    return false;
  }

  /**
   * The viewer's own decision in the dock (#231): a header of the phase's own (which round, EXPAND, and HIDE or PEEK AT
   * TABLE to see the whole table), and below it the choice sheet itself, docked without a scrim (`view/choice-dock.ts`)
   * so the table and the hand beside it stay readable while the player decides.
   */
  #drawDockedDecision(kind: VillainDecisionDockKind, panel: Rect, footer: Rect | null, choiceId: string): void {
    this.#presentation = kind;
    const layout = villainDecisionDockLayout(panel, kind, footer);
    addPressShield(this, panel);
    const g = this.add.graphics();
    g.fillStyle(surface.ink.hex, 1).fillRect(panel.x, panel.y, panel.width, panel.height);
    // On a phone the controls take the action bar's place, at the thumb: the bar underneath must not take the press.
    if (kind === "tab" && footer) {
      addPressShield(this, footer);
      g.fillStyle(surface.ink.hex, 1).fillRect(footer.x, footer.y, footer.width, footer.height);
    }
    // A phone's header has no room left for the title; its chrome already says "Villain phase · step N".
    if (layout.title.width >= DOCKED_DECISION_TITLE_MIN && layout.title.height > 0) {
      const title = this.add
        .text(
          layout.title.x,
          layout.title.y + layout.title.height / 2,
          t("villainPhase.titleRound", { round: this.#walkthrough.round }),
          textStyle({ ...typeRole.barTitle }, accent.heroRed.hex),
        )
        .setOrigin(0, 0.5)
        .setLetterSpacing(1);
      fitText(title, layout.title.width, 20);
    }
    const tuck = (): void => (kind === "tab" ? this.#setPeeking(true) : this.#setHidden(true));
    const expand = (): void => this.#expandDecision(choiceId);
    // A pick of players is made on the hero cards over the table (#659), which has its own View table and peek; a
    // full-screen EXPAND would cover them with no way back, so neither control is drawn.
    if (this.#picksPlayersOnTheTable()) {
      this.#decisionDock = layout.sheet;
      if (__MC_TEST_HOOKS__) this.#noteDockDebug(panel, layout.sheet, null, null);
      this.#motion.enter(this, { scrim: [], panels: [] });
      return;
    }
    this.#padPeek = tuck;
    this.#padExpand = expand;
    this.#pushHinted(
      ["expand"],
      "ink",
      null,
      new McButton(this, {
        kind: "onInk",
        label: t("villainPhase.expand"),
        type: typeRole.label,
        rect: layout.expand,
        onClick: expand,
      }),
    );
    this.#pushHinted(
      ["peek"],
      "ink",
      null,
      new McButton(this, {
        // At the thumb on a phone, in the caution yellow the peek banner's ANSWER wears: the way to the table and back.
        ...(kind === "tab"
          ? { kind: "primary" as const, tint: { fill: signal.caution.hex, ink: surface.ink.hex } }
          : { kind: "onInk" as const }),
        label: villainDecisionTuckLabel(kind),
        type: typeRole.label,
        rect: layout.tuck,
        onClick: tuck,
      }),
    );
    this.#route?.set(
      ["expand", "tuck"],
      new Map([
        ["expand", { rect: layout.expand, activate: expand }],
        ["tuck", { rect: layout.tuck, activate: tuck }],
      ]),
    );
    this.#decisionDock = layout.sheet;
    if (__MC_TEST_HOOKS__) this.#noteDockDebug(panel, layout.sheet, layout.expand, layout.tuck);
    this.#motion.enter(this, { scrim: [], panels: [] });
  }

  #noteDockDebug(panel: Rect, sheet: Rect, expand: Rect | null, tuck: Rect | null): void {
    (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug = {
      continueRect: () => null,
      skipRect: () => null,
      panelRect: () => panel,
      presentation: () => this.#presentation,
      expandRect: () => expand,
      tuckRect: () => tuck,
      decisionDockRect: () => sheet,
    };
  }

  /** Whether this device was asked a pick on the hero cards when the phase last drew. */
  #drawnForPick = false;

  /** The interrupt the guide wants a `GUIDE PICK` stamp on (`BoardGuideMount`), and its stamp, gliding in. */
  #guidePickOptionId: string | null = null;
  #guideStamp = new GuideStampGlide();

  /** Sets (or clears, with `null`) which interrupt gets the guide's stamp. Redraws only when that changes. */
  setGuidePick(optionId: string | null): void {
    if (this.#guidePickOptionId === optionId) return;
    this.#guidePickOptionId = optionId;
    this.#guideStamp = new GuideStampGlide();
    if (this.scene.isActive() && !this.#motion.leaving) this.#draw();
  }

  /** The guide's stamp on the button it recommends, whichever shape of the panel drew that button. */
  #drawGuideStamp(): void {
    const button = this.#guidePickOptionId && this.#route?.rectOf(`interrupt:${this.#guidePickOptionId}`);
    if (button) this.#guideStamp.draw(this, "guidePick", button, this.#boardScene()?.guideHighlightRect() ?? null);
  }

  /** What the guide strip says changed under this screen (a step was acknowledged or skipped on it). */
  refreshGuideStrip(): void {
    if (!this.#motion.leaving) this.#draw();
  }

  /** A seat changed hands (the Board calls it): the phase steps off a pick that is now this device's, or comes back. */
  seatsChanged(): void {
    if (this.#motion.leaving || this.#picksPlayersOnTheTable() === this.#drawnForPick) return;
    this.#draw();
  }

  /** True where the choice sheet asks the pending pick of players on the hero cards (`view/player-pick.ts`). */
  #picksPlayersOnTheTable(): boolean {
    return (this.#boardScene()?.pickOnHeroCards() ?? null) !== null;
  }

  /** Hands the choice sheet this draw's dock, or takes it back; an open sheet redraws when it moves. */
  #publishDecisionDock(): void {
    if (!setChoiceDock(this.#decisionDock, { sourceStrip: true, onPhone: true })) return;
    if (!this.scene.isActive(SCENES.choice)) return;
    (this.scene.get(SCENES.choice) as unknown as { refresh?: () => void }).refresh?.();
  }

  /**
   * COLLAPSE and PEEK AT TABLE for the full-screen sheet of a decision the player EXPANDed out of the dock (#231): the
   * owner found no way back down. COLLAPSE docks it again; PEEK AT TABLE docks it tucked away (HIDE on the rail and the
   * band, PEEK on a phone's tab), so the table is in view and the phase's handle or banner brings the decision back.
   */
  #publishSheetHost(): void {
    const state = this.#latest;
    const choice = state?.game?.pendingChoice;
    let next: ChoiceSheetHost | null = null;
    if (choice && state && this.#sheetOverPhase()) {
      const { width, height } = this.scale.gameSize;
      const kind = villainPresentationFor({
        size: { width, height },
        dockTable: appSession().settings.villainDockTable,
        recap: false,
        peeking: false,
      });
      if (kind !== "full") {
        const id = choice.choiceId;
        const expanded = this.#userExpanded.has(id);
        next = {
          key: `${id}|${kind}|${expanded}`,
          ...(expanded ? { collapse: () => this.#collapse(id, false) } : {}),
          peek: () => this.#collapse(id, true),
        };
      }
    }
    if (!setChoiceSheetHost(next) || !this.scene.isActive(SCENES.choice)) return;
    (this.scene.get(SCENES.choice) as unknown as { refresh?: () => void }).refresh?.();
  }

  /**
   * The viewer's own decision is up on the full-screen sheet over the docked phase: EXPANDed, too big for the dock (a
   * defend with many defenders on a phone), or a kind that never docks. Not before ANSWER, not the inline interrupt.
   */
  #sheetOverPhase(): boolean {
    const state = this.#latest;
    const choice = state?.game?.pendingChoice;
    if (!state || !choice || this.#review || this.#guideActive() || this.#motion.leaving) return false;
    if (choice.playerId !== state.perspectiveId || inlineInterruptFor(choice, state.perspectiveId) !== null)
      return false;
    if (this.#heldChoiceId() !== null || this.#decisionAhead() || this.#asksCardsOnTheTable()) return false;
    return this.#dockedDefendId() === null && this.#dockedDecisionId() === null;
  }

  /**
   * COLLAPSE or PEEK AT TABLE on the sheet over the docked phase. COLLAPSE docks an EXPANDed decision again; PEEK tucks
   * the phase away (HIDE on the rail and the band, PEEK on a phone's tab) with the sheet hidden under it, and an
   * EXPANDed decision comes back docked when the player returns to it.
   */
  #collapse(choiceId: string, tucked: boolean): void {
    this.#lastToggleFrame = this.game.loop.frame;
    if (this.#userExpanded.has(choiceId)) {
      this.#expanded.delete(choiceId);
      this.#userExpanded.delete(choiceId);
    }
    if (tucked) {
      const { width, height } = this.scale.gameSize;
      const kind = villainPresentationFor({
        size: { width, height },
        dockTable: appSession().settings.villainDockTable,
        recap: false,
        peeking: false,
      });
      if (kind === "tab" || kind === "peek") this.#peeking = true;
      else {
        this.#hidden = true;
        this.#hiddenChoice = choiceId;
      }
    }
    this.#draw();
  }

  /** EXPAND on a docked decision: the full-screen sheet comes up over the phase, as it does for a defend. */
  #expandDecision(choiceId: string): void {
    this.#expanded.add(choiceId);
    this.#userExpanded.add(choiceId);
    this.#draw();
  }

  /**
   * The dock grows into its wide shape over a few hundred milliseconds, so a panel that does not hold the defend (or
   * the recap) yet is not one that never will: it waits, an empty ink ground, and is asked again when the grace is up.
   * True while it waits; false once it has waited long enough, when the full-screen sheet or recap takes over.
   */
  #dockStillGrowing(panel: Rect): boolean {
    const now = this.time.now;
    this.#unfitSince ??= now;
    if (now - this.#unfitSince >= DOCK_GROW_GRACE_MS) {
      this.#unfitSince = null;
      return false;
    }
    const ground = this.add.graphics();
    ground.fillStyle(surface.ink.hex, 1).fillRect(panel.x, panel.y, panel.width, panel.height);
    addPressShield(this, panel);
    this.time.delayedCall(DOCK_GROW_GRACE_MS, () => this.#draw());
    this.#motion.enter(this, { scrim: [], panels: [] });
    return true;
  }

  /**
   * The viewer's own defend decision in the dock (B1/TB1/TB3): the same `view/defend-choice.ts` model the sheet draws,
   * answered with the same `resolveChoice([optionId])`. False when there is nothing to draw it from, or the layout
   * cannot hold every option (four defenders on a phone): the sheet takes the decision, which scrolls.
   */
  #drawDefend(
    kind: "rail" | "band" | "tab",
    panel: Rect,
    footer: Rect | null,
    game: GameState,
    viewer: PlayerId | null,
  ): boolean {
    const choice = game.pendingChoice;
    if (!choice) return false;
    // Another seat's defend decision is theirs (#881): no answer is offered here.
    if (this.#heldChoice()) return false;
    const picked = this.#defendPick?.choiceId === choice.choiceId ? this.#defendPick.optionId : null;
    const view = defendChoiceViewOf(game, choice, gameDeps(), viewer, picked ? [picked] : []);
    // An attack a card's effect made (Stampede, Infinite Power): that card goes on the panel with its text (#1342).
    const causeCard =
      view && view.summary.cause.sourceInstanceId !== view.summary.attackerInstanceId
        ? view.summary.cause.sourceInstanceId
        : null;
    const source = causeCard ? sourceCardPanelFor(game, causeCard, viewer ?? choice.playerId, gameDeps()) : null;
    const layout = view
      ? villainDefendLayout({
          panel,
          kind,
          optionCount: view.options.length,
          footer,
          source: source !== null,
          noteLines: defendNoteLinesOf(view.options),
        })
      : null;
    if (view && layout?.fits) this.#unfitSince = null;
    else {
      if (view && this.#dockStillGrowing(panel)) return true;
      this.#expanded.add(choice.choiceId);
      return false;
    }
    this.#presentation = kind;
    if (kind === "band") this.#boardScene()?.setVillainSeatNote(this.#seatNoteOf(view, picked));
    addPressShield(this, panel);
    if (layout.confirmInFooter && footer) addPressShield(this, footer);
    const choiceId = choice.choiceId;
    this.#padPeek = () => this.#collapse(choiceId, true);
    this.#padExpand = () => this.#expandDefend(choiceId);
    const stops = drawVillainDefendPanel(this, {
      layout,
      view,
      game,
      source,
      selected: picked,
      onSelect: (optionId) => this.#pickDefender(choiceId, optionId),
      onConfirm: () => this.#confirmDefender(choiceId),
      onExpand: () => this.#expandDefend(choiceId),
      expandLabel: t(kind === "rail" ? "villainPhase.expandRail" : "villainPhase.expandBand"),
      onTuck: () => this.#collapse(choiceId, true),
      tuckLabel: villainDecisionTuckLabel(kind),
      footer,
      buttons: this.#buttons,
      decider: game.players.length > 1 ? seatHeadingName(playerName(game, choice.playerId)) : null,
      hint: (button, ids, primary, enabled) => this.#hintButton(button, ids, "ink", primary, enabled),
      ...(this.#glyphsFit()
        ? {
            pickHint: (optionId: string, row: Rect) => {
              const slot = choice.options.findIndex((o) => o.optionId === optionId);
              this.#registerPick(slot, row, () => this.#pickDefender(choiceId, optionId));
            },
          }
        : {}),
    });
    this.#route?.set(villainDefendFocusOrder(view.options.map((option) => option.optionId)), stops);
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug = {
        continueRect: () => null,
        skipRect: () => null,
        panelRect: () => panel,
        presentation: () => this.#presentation,
        confirmRect: () => layout.confirm,
        expandRect: () => layout.expand,
        tuckRect: () => layout.tuck,
        defendOptionRect: (optionId: string) => stops.get(`option:${optionId}`)?.rect ?? null,
        defendOptionIds: () => view.options.map((option) => option.optionId),
        defendSourceRect: () => (source ? layout.source : null),
        defendSourceId: () => source?.instanceId ?? null,
      };
    }
    this.#motion.enter(this, { scrim: [], panels: [] });
    return true;
  }

  /**
   * What the tall band's compact hero row says (TB1): "DEFENDING" with the hit points the hero could end on, read off
   * the picked option's own engine range. Another character defending leaves the hero READY; nothing picked yet, only
   * the attack on them.
   */
  #seatNoteOf(view: DefendChoiceView, picked: string | null): VillainSeatNote {
    const option = view.options.find((candidate) => candidate.optionId === picked);
    if (!option) return { tag: t("villainPhase.seat.attacked") };
    const hero = view.summary.targetInstanceId;
    const range = option.hpAfterRange;
    if (option.kind === "decline")
      return range
        ? { tag: t("villainPhase.seat.attacked"), hpAfter: range }
        : { tag: t("villainPhase.seat.attacked") };
    if (option.defenderInstanceId === hero)
      return range
        ? { tag: t("villainPhase.seat.defending"), hpAfter: range }
        : { tag: t("villainPhase.seat.defending") };
    return { tag: t("villainPhase.seat.ready") };
  }

  /**
   * The recap's primary button and note for this device. A review reads "Close". A seated guest's button only takes them
   * back to the table (it starts nothing: the host starts the player phase), and a screen that follows the host's has no
   * Auto-advance toggle.
   */
  #recapWords(): { ctaLabel?: string; followed?: true; note?: string } {
    if (this.#review) return { ctaLabel: t("villainPhase.close") };
    const room = seatContext();
    if (!room?.seatGame || activeReplay()) return {};
    const ctaLabel = t("villain.backToTable");
    return this.#following()
      ? { ctaLabel, followed: true, note: t("villain.follow.recapNote") }
      : { ctaLabel, note: t("villain.guest.recapNote") };
  }

  /** The recap in the dock (B2/TB2): the step-by-step strip, with the table and hand in view. EXPAND is today's full-screen recap. */
  #drawDockedRecap(
    kind: "rail" | "band" | "tab",
    panel: Rect,
    footer: Rect | null,
    game: GameState,
    viewer: PlayerId | null,
  ): void {
    this.#presentation = kind;
    addPressShield(this, panel);
    if (kind === "tab" && footer) addPressShield(this, footer);
    const { width, height } = this.scale.gameSize;
    // A review shows the phase as it ended, not the table as it is now.
    const shownGame = this.#review ? this.#review.after : game;
    const shownViewer = this.#review ? this.#review.viewer : viewer;
    const recap = villainRecapOf(this.#walkthrough, this.#before, shownGame, shownViewer, gameDeps());
    const formFactor = formFactorFor(width, height);
    const onExpand = (): void => this.#expandRecap();
    const expandLabel = t(kind === "rail" ? "villainPhase.expandRail" : "villainPhase.expandBand");
    const listed = this.#recapView();
    if (listed === "list") {
      const docked = { expandLabel, onExpand };
      const { layout, stops, lineStops } = this.#drawRecapList(
        panel,
        formFactor,
        recap,
        shownGame,
        shownViewer,
        docked,
      );
      this.#padExpand = onExpand;
      this.#route?.set(villainPhaseFocusOrder(true, [], undefined, true, true, lineStops), stops);
      this.#debugDockedRecap(layout.cta, layout.close, layout.toggle, panel);
      this.#motion.enter(this, { scrim: [], panels: [] });
      return;
    }
    // The tab's ordinary layout keeps a margin round its panel; inflated by it, the panel fills the dock's own.
    const margin = kind === "tab" ? recapMarginFor(formFactor) : 0;
    const bounds: Rect = {
      x: panel.x - margin,
      y: panel.y - margin,
      width: panel.width + margin * 2,
      height: panel.height + margin * 2,
    };
    const { layout, stops, regions } = drawVillainRecapPanel(this, {
      bounds,
      formFactor,
      recap,
      game: shownGame,
      autoAdvance: this.#autoAdvance(),
      scrolls: this.#recapScrolls,
      buttons: this.#buttons,
      onHide: () => this.#skip(),
      onFullLog: () => this.#openFullLog(),
      onToggle: () => this.#toggleAutoAdvance(),
      onStart: () => this.#leaveRecap(),
      ...this.#watchAgainOffer(),
      hint: (button, ids, ground, primary, enabled) =>
        this.#hintButton(button, ids, ground ?? "ink", primary ?? null, enabled ?? true),
      hintSecondary: (button, stop) => this.#hintSecondary(button, stop),
      ...this.#recapWords(),
      ...(listed ? { onView: (view) => this.#setRecapView(view) } : {}),
      docked: {
        kind,
        expandLabel,
        onExpand,
        narrow: this.#boardScene()?.looseCardsShown() === true,
      },
    });
    this.#recapRegions = regions;
    this.#padExpand = onExpand;
    this.#route?.set(villainPhaseFocusOrder(true, [], undefined, true, true), stops);
    this.#debugDockedRecap(layout.cta, layout.hide, layout.toggle, panel);
    this.#motion.enter(this, { scrim: [], panels: [] });
  }

  #debugDockedRecap(cta: Rect, expand: Rect, toggle: Rect, panel: Rect): void {
    if (!__MC_TEST_HOOKS__) return;
    (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug = {
      continueRect: () => cta,
      skipRect: () => null,
      panelRect: () => panel,
      presentation: () => this.#presentation,
      expandRect: () => expand,
      toggleRect: () => toggle,
    };
  }

  /** How the recap is shown: the player's pick on a table of loose cards, and null where there is only the grid. */
  #recapView(): VillainRecapView | null {
    const { tableLayout, villainRecapView } = appSession().settings;
    // The Settings row's own gate; a game only Classic has room for is drawn by Classic whatever is saved.
    const offered = recapViewsOffered(tableLayoutShown(tableLayout)) && this.#boardScene()?.looseCardsShown() === true;
    return offered ? villainRecapView : null;
  }

  /** The Grid | List switch: the same recap, told the other way. */
  #setRecapView(view: VillainRecapView): void {
    appSession().settings = { ...appSession().settings, villainRecapView: view };
    this.#draw();
  }

  /** The recap told as a list (`ui/villain-recap-list-panel.ts`), from the grid's own data. */
  #drawRecapList(
    bounds: Rect,
    formFactor: FormFactor,
    recap: VillainRecap,
    game: GameState,
    viewer: PlayerId | null,
    docked?: { readonly expandLabel: string; readonly onExpand: () => void },
  ): RecapListResult {
    const { ctaLabel, ...words } = this.#recapWords();
    const drawn = drawVillainRecapListPanel(this, {
      bounds,
      formFactor,
      list: recapListOf(recap, recapListWordsOf(game, viewer)),
      game,
      autoAdvance: this.#autoAdvance(),
      scroll: this.#recapListScroll,
      buttons: this.#buttons,
      onHide: () => this.#skip(),
      onFullLog: () => this.#openFullLog(),
      onToggle: () => this.#toggleAutoAdvance(),
      onStart: () => this.#leaveRecap(),
      onView: (view) => this.#setRecapView(view),
      ...this.#watchAgainOffer(),
      hint: (button, ids, ground, primary, enabled) =>
        this.#hintButton(button, ids, ground ?? "ink", primary ?? null, enabled ?? true),
      hintSecondary: (button, stop) => this.#hintSecondary(button, stop, false, "paper"),
      primary: (stop) => {
        this.#primaryStop = stop;
      },
      ...words,
      ctaLabel: ctaLabel ?? t("villainRecap.list.startRound", { round: recap.round + 1 }),
      ...(docked ? { docked } : {}),
    });
    this.#recapRegions = [drawn.region];
    return drawn;
  }

  /** The held-open recap (D3/T3/P4): `ui/villain-recap-panel.ts` paints it; this wires it to the scene. */
  #drawRecap(bounds: Rect, formFactor: FormFactor, game: GameState, viewer: PlayerId | null): void {
    const recap = villainRecapOf(this.#walkthrough, this.#before, game, viewer, gameDeps());
    const listed = this.#recapView();
    if (listed === "list") {
      const { layout, stops, lineStops } = this.#drawRecapList(bounds, formFactor, recap, game, viewer);
      this.#route?.set(villainPhaseFocusOrder(true, [], undefined, true, false, lineStops), stops);
      if (__MC_TEST_HOOKS__) {
        (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug = {
          continueRect: () => layout.cta,
          skipRect: () => layout.close,
        };
      }
      return;
    }
    const { layout, stops, regions } = drawVillainRecapPanel(this, {
      bounds,
      formFactor,
      recap,
      game,
      autoAdvance: this.#autoAdvance(),
      scrolls: this.#recapScrolls,
      buttons: this.#buttons,
      onHide: () => this.#skip(),
      onFullLog: () => this.#openFullLog(),
      onToggle: () => this.#toggleAutoAdvance(),
      onStart: () => this.#leaveRecap(),
      ...this.#watchAgainOffer(),
      hint: (button, ids, ground, primary, enabled) =>
        this.#hintButton(button, ids, ground ?? "ink", primary ?? null, enabled ?? true),
      hintSecondary: (button, stop) => this.#hintSecondary(button, stop),
      ...this.#recapWords(),
      ...(listed ? { onView: (view) => this.#setRecapView(view) } : {}),
    });
    this.#recapRegions = regions;
    // The recap is finished by definition, so Start player phase is first in the route.
    this.#route?.set(villainPhaseFocusOrder(true, [], undefined, true), stops);
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug = {
        continueRect: () => layout.cta,
        skipRect: () => layout.hide,
      };
    }
  }

  #subtitle(reveal: Reveal): string {
    const shown = this.#shownPause();
    if (shown) return shown.label;
    if (this.#walkthrough.complete && reveal.caughtUp) return t("villainPhase.complete");
    if (this.#following()) return t("villain.follow.subtitle");
    return t("villainPhase.subtitle");
  }

  #drawStepStrip(rect: Rect, steps: readonly RevealedStep[]): void {
    const gap = 6;
    const chipWidth = (rect.width - gap * (steps.length - 1)) / steps.length;
    steps.forEach((step, index) => {
      const chip: Rect = { x: rect.x + index * (chipWidth + gap), y: rect.y, width: chipWidth, height: rect.height };
      const { fill, textColor, textAlpha } = stepChipColors(step.revealStatus);

      const cg = this.add.graphics();
      cg.fillStyle(fill, 1).fillRect(chip.x, chip.y, chip.width, chip.height);
      cg.lineStyle(border.control, surface.paper.hex, step.revealStatus === "pending" ? 0.3 : 1);
      cg.strokeRect(chip.x, chip.y, chip.width, chip.height);

      const heading = this.add
        .text(
          chip.x + 8,
          chip.y + 6,
          `${step.number} · ${stepTitleOf(step.kind)}`,
          textStyle({ ...typeRole.rowTitle, size: 11 }, textColor, textAlpha),
        )
        .setOrigin(0, 0)
        .setWordWrapWidth(chip.width - 16)
        .setMaxLines(2);

      // The caption gets the lines the heading leaves, never fewer than one: at 768px wide the heading wraps to two
      // lines, and a two-line caption anchored to the chip's foot was drawn straight over it.
      const preview =
        stepCaptionOf(step.beats, this.#shownPause() !== null) || (step.revealStatus === "pending" ? "—" : "");
      const caption = this.add
        .text(chip.x + 8, chip.y + chip.height - 8, preview, textStyle(typeRole.label, textColor, textAlpha))
        .setOrigin(0, 1)
        .setWordWrapWidth(chip.width - 16);
      const lineHeight = caption.height / Math.max(1, caption.getWrappedText(preview).length);
      const room = chip.y + chip.height - 8 - (heading.y + heading.height + 3);
      const lines = caption.getWrappedText(preview);
      const maxLines = Math.max(1, Math.floor(room / lineHeight));
      // A cut caption says it was cut; the full sentence is the subtitle above the strip and the phase log.
      if (lines.length > maxLines) caption.setText(`${lines.slice(0, maxLines).join(" ").trimEnd()}…`);
      caption.setMaxLines(maxLines);
    });
  }

  /** Phone's compact one-line stand-in for the step strip — five bordered chips don't fit at 390px. */
  #drawStepLine(rect: Rect, steps: readonly RevealedStep[]): void {
    const activeIndex = steps.findIndex((step) => step.revealStatus === "active");
    const doneCount = steps.filter((step) => step.revealStatus === "done").length;
    const stepNumber = activeIndex >= 0 ? activeIndex + 1 : Math.min(steps.length, Math.max(1, doneCount));
    const current = steps[stepNumber - 1];
    label(
      this,
      rect.x,
      rect.y,
      t("villainPhase.stepOf", {
        step: stepNumber,
        total: steps.length,
        title: current ? stepTitleOf(current.kind) : "",
      }),
      typeRole.label,
      surface.paper.hex,
      ink.body,
    );
  }

  /**
   * "Happening now": the activation the current beat belongs to, as a
   * headline plus the base/boost/defense/damage (or SCH/boost/threat)
   * breakdown once it has actually resolved — every number read off
   * `activation.resolved`, never recomputed. Falls back to the plain
   * pause/narration text outside an activation (step 1, 3-5, or before the
   * phase has produced anything yet).
   */
  #drawHappeningNow(
    rect: Rect,
    reveal: Reveal,
    state: GameState,
    viewer: PlayerId | null,
    stops: Map<string, FocusStop>,
  ): void {
    const pause = reveal.current?.pause ?? null;
    const activation = reveal.current?.activation ?? null;

    const g = this.add.graphics();
    g.fillStyle(surface.paper.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
    g.lineStyle(border.object, pause ? signal.caution.hex : surface.ink.hex, 1);
    g.strokeRect(rect.x, rect.y, rect.width, rect.height);

    label(
      this,
      rect.x + 14,
      rect.y + 12,
      t(pause ? "villainPhase.paused" : "villainPhase.happening"),
      typeRole.label,
      pause ? signal.caution.hex : accent.heroRed.hex,
      1,
    );

    if (pause) {
      const bodyText = this.add
        .text(
          rect.x + 14,
          rect.y + 30,
          reveal.current?.text ?? "",
          textStyle({ ...typeRole.barTitle, size: 22 }, surface.ink.hex),
        )
        .setOrigin(0, 0)
        .setWordWrapWidth(rect.width - 28)
        .setMaxLines(2);
      if (pause.offer) {
        this.add
          .text(
            rect.x + 14,
            rect.y + 30 + bodyText.height + 4,
            pause.offer,
            textStyle(typeRole.body, surface.ink.hex, ink.secondary),
          )
          .setOrigin(0, 0)
          .setWordWrapWidth(rect.width - 28)
          .setMaxLines(2);
      }
      label(
        this,
        rect.x + 14,
        rect.y + rect.height - 18,
        pause.soleDecider ? t("villainPhase.perilNote") : t("villainPhase.sheetNote"),
        typeRole.label,
        surface.ink.hex,
        ink.secondary,
      );
      return;
    }

    const facedown = this.#flipState();
    if (facedown && reveal.current?.encounterInstanceId === facedown.card) {
      this.#drawFacedownHappening(rect, state, facedown, stops);
      return;
    }

    if (!activation) {
      const body = reveal.current?.text ?? (reveal.total === 0 ? t("villainPhase.starting") : "");
      this.add
        .text(rect.x + 14, rect.y + 30, body, textStyle({ ...typeRole.barTitle, size: 22 }, surface.ink.hex))
        .setOrigin(0, 0)
        .setWordWrapWidth(rect.width - 28)
        .setMaxLines(3);
      return;
    }

    const headline = this.add
      .text(
        rect.x + 14,
        rect.y + 30,
        activationHeadline(activation, state, viewer).toUpperCase(),
        textStyle({ ...typeRole.barTitle, size: 22 }, surface.ink.hex),
      )
      .setOrigin(0, 0)
      .setWordWrapWidth(rect.width - 28)
      .setMaxLines(1);
    fitText(headline, rect.width - 28, 22);

    let cursorY = rect.y + 30 + headline.height + 8;
    const breakdown = breakdownOf(activation);
    if (breakdown) {
      cursorY += this.#drawBreakdownRow(rect.x + 14, cursorY, rect.width - 28, breakdown);
    } else {
      const narration = this.add
        .text(
          rect.x + 14,
          cursorY,
          reveal.current?.text ?? "",
          textStyle(typeRole.body, surface.ink.hex, ink.secondary),
        )
        .setOrigin(0, 0)
        .setWordWrapWidth(rect.width - 28)
        .setMaxLines(2);
      cursorY += narration.height + 4;
    }

    const defenderLine = defenderLineOf(state, activation);
    if (defenderLine) {
      label(
        this,
        rect.x + 14,
        Math.min(cursorY, rect.y + rect.height - 16),
        defenderLine,
        typeRole.label,
        surface.ink.hex,
        ink.secondary,
      );
    }
  }

  /** The full-screen phase on a facedown encounter card (#287): its back, the cards still waiting, and Flip Encounter Card. */
  #drawFacedownHappening(
    rect: Rect,
    state: GameState,
    facedown: { readonly card: string; readonly elapsedMs: number | null; readonly waiting: number },
    stops: Map<string, FocusStop>,
  ): void {
    const cardHeight = Math.max(40, Math.min(rect.height - 40, 170));
    const cardWidth = Math.round(cardHeight * (63 / 88));
    const card: Rect = { x: rect.x + 14, y: rect.y + 30, width: cardWidth, height: cardHeight };
    const face = inspectModel(state, facedown.card as InstanceId, null, state.firstPlayerId, gameDeps());
    drawFlipCard(this, card, CARD_BACKS.encounter, face.art, face.name, facedown.elapsedMs, this.#flipMs());
    const x = card.x + card.width + 16;
    const width = rect.x + rect.width - 14 - x;
    const headline = this.add
      .text(
        x,
        rect.y + 30,
        t("villainPhase.facedownCard"),
        textStyle({ ...typeRole.barTitle, size: 22 }, surface.ink.hex),
      )
      .setOrigin(0, 0);
    fitText(headline, width, 22);
    let cursor = rect.y + 30 + headline.height + 8;
    if (facedown.waiting > 0) {
      // The cards still to come, in the order dealt (RRG p. 47); the front card is the one beside the text.
      const backHeight = 34;
      const backWidth = Math.round(backHeight * (63 / 88));
      const shown = Math.min(facedown.waiting, 4);
      const backKey = cardArt(this).request(this, CARD_BACKS.encounter);
      for (let i = shown - 1; i >= 0; i--) {
        const back: Rect = { x: x + i * backWidth * 0.6, y: cursor, width: backWidth, height: backHeight };
        if (!drawArt(this, backKey, back, { fit: "cover" })) {
          this.add.graphics().fillStyle(signal.spent.hex, 1).fillRect(back.x, back.y, back.width, back.height);
        }
        this.add
          .graphics()
          .lineStyle(border.detail, surface.ink.hex, 1)
          .strokeRect(back.x, back.y, back.width, back.height);
      }
      label(
        this,
        x + (shown - 1) * backWidth * 0.6 + backWidth + 8,
        cursor + backHeight / 2 - 6,
        t("villainPhase.waitingCards", { count: facedown.waiting }),
        typeRole.label,
        surface.ink.hex,
        ink.secondary,
      );
    }
    if (facedown.elapsedMs !== null) return;
    const press = (): void => this.#pressFlip();
    const button: Rect = {
      x,
      y: rect.y + rect.height - 14 - hit.target,
      width: Math.min(width, 240),
      height: hit.target,
    };
    this.#pushHinted(
      ["activate"],
      "ink",
      "flip",
      new McButton(this, {
        kind: "primary",
        label: flipLabel(),
        type: typeRole.label,
        rect: button,
        tint: { fill: signal.caution.hex, ink: surface.ink.hex },
        onClick: press,
      }),
    );
    stops.set("flip", { rect: button, activate: press });
  }

  /** Returns the vertical room the row used, so the caller can stack something under it. */
  #drawBreakdownRow(x: number, y: number, width: number, breakdown: Breakdown): number {
    const { cells, ops } = breakdown;
    const opWidth = 22;
    const cellWidth = Math.max(1, (width - opWidth * ops.length) / cells.length);
    let cx = x;
    cells.forEach((cell, i) => {
      label(this, cx, y, cell.label, typeRole.label, surface.ink.hex, ink.secondary);
      const valueText = this.add
        .text(
          cx,
          y + 15,
          cell.value,
          textStyle({ ...typeRole.barTitle, size: 24 }, cell.emphasis ? accent.heroRed.hex : surface.ink.hex),
        )
        .setOrigin(0, 0);
      fitText(valueText, cellWidth - 4, 24);
      cx += cellWidth;
      if (i < ops.length) {
        this.add
          .text(
            cx + opWidth / 2,
            y + 19,
            ops[i]!,
            textStyle({ ...typeRole.barTitle, size: 18 }, surface.ink.hex, ink.secondary),
          )
          .setOrigin(0.5, 0);
        cx += opWidth;
      }
    });
    return 48;
  }

  /**
   * The boost cards this activation has revealed so far — face up, per
   * `boostCardFlipped` (D11/L02): each card's own scan on the left
   * (`view/villain-phase-boosts.ts` sizes it, as tall as the panel allows),
   * the same name/icon-count/rules-text column the panel always had to its
   * right, unchanged — the text stays for accessibility (colorblind-safe,
   * readable without the scan, and the fallback when a scan is missing).
   * Tapping or holding/right-clicking the art opens Inspect for that card,
   * the table's usual card gesture (`ui/hold-target.ts`).
   */
  #drawBoosts(
    rect: Rect,
    activation: ActivationBeat | null,
    state: GameState,
    viewerId: PlayerId,
    formFactor: FormFactor,
  ): void {
    const boosts = activation?.boosts ?? [];
    if (boosts.length === 0 || rect.height <= 0) return;

    const { slots, overflow } = boostCardsLayout(rect, boosts.length, formFactor);

    slots.forEach((slot, i) => {
      const boost = boosts[i]!;
      const cg = this.add.graphics();
      paintPanel(cg, slot.card, "card", "rest");

      if (slot.art.width > 0 && slot.art.height > 0) {
        const artFill = this.add.graphics();
        fillCardShape(artFill.fillStyle(surface.parchment.hex, 1), slot.art);
        const key = cardArt(this).request(this, artFor(cardOf(state, boost.instanceId), { kind: "front" }));
        const art = drawArt(this, key, slot.art);
        if (!art) {
          this.add
            .text(
              slot.art.x + slot.art.width / 2,
              slot.art.y + slot.art.height / 2,
              t("villainPhase.noScan"),
              textStyle(typeRole.label, surface.ink.hex, ink.meta),
            )
            .setOrigin(0.5);
        }

        const zone = this.add
          .zone(slot.art.x, slot.art.y, slot.art.width, slot.art.height)
          .setOrigin(0, 0)
          .setInteractive({ useHandCursor: true });
        const openInspect = (): void => {
          this.scene.launch(SCENES.inspect, { instanceId: boost.instanceId });
        };
        bindHoldTarget(this, zone, { key: boost.instanceId as string, onTap: openInspect, onInspect: openInspect });
        // The mouse hover popover, as on every other card picture this screen draws.
        noteHoverCard(this, boost.instanceId, slot.art);
      }

      if (slot.text.width <= 0) return;
      const { x: textX, y: textY, width: textWidth } = slot.text;
      label(this, textX, textY, t("villainPhase.boostCard", { n: i + 1 }), typeRole.label, surface.ink.hex, ink.label);
      const model = inspectModel(state, boost.instanceId, null, viewerId, gameDeps());
      const nameText = this.add
        .text(
          textX,
          textY + 14,
          model.name.toUpperCase(),
          textStyle({ ...typeRole.rowTitle, size: 13 }, surface.ink.hex),
        )
        .setOrigin(0, 0)
        .setWordWrapWidth(textWidth)
        .setMaxLines(1);
      fitText(nameText, textWidth, 13);

      const status =
        boost.cancelled === "icons"
          ? t("villainPhase.iconsCancelled")
          : boost.cancelled === "discarded"
            ? t("villainPhase.boostDiscarded")
            : boost.cancelled === "ability"
              ? t("villainPhase.abilityCancelled", { icons: tPlural("villainPhase.icons", boost.boostIcons) })
              : `${tPlural("villainPhase.icons", boost.boostIcons)}.`;
      const statusText = this.add
        .text(
          textX,
          nameText.y + nameText.height + 2,
          status,
          textStyle(typeRole.label, surface.ink.hex, ink.secondary),
        )
        .setOrigin(0, 0)
        .setWordWrapWidth(textWidth)
        .setMaxLines(1);

      this.add
        .text(textX, statusText.y + statusText.height + 2, model.rulesText, textStyle(typeRole.body, surface.ink.hex))
        .setOrigin(0, 0)
        .setWordWrapWidth(textWidth)
        .setMaxLines(
          Math.max(0, Math.floor((slot.card.y + slot.card.height - (statusText.y + statusText.height + 2)) / 14)),
        );
    });

    if (overflow > 0) {
      label(
        this,
        rect.x + rect.width - 70,
        rect.y + rect.height - 14,
        t("villainPhase.more", { count: overflow }),
        typeRole.label,
        surface.ink.hex,
        ink.secondary,
      );
    }
  }

  /** "Queued this phase" (S5.8/§3 W7): the engine's own order, straight off `queuedActivationsOf`. */
  #drawQueued(rect: Rect, seats: readonly QueuedSeat[], state: GameState, viewer: PlayerId | null): void {
    if (rect.height <= 0) return;
    label(this, rect.x, rect.y, t("villainPhase.queued"), typeRole.label, surface.paper.hex, ink.label);
    const top = rect.y + 18;

    if (seats.length === 0) {
      this.add
        .text(rect.x, top, t("villainPhase.nothingQueued"), textStyle(typeRole.body, surface.paper.hex, ink.secondary))
        .setOrigin(0, 0);
      return;
    }

    const rowHeight = 20;
    const rows = Math.max(0, Math.floor((rect.height - 18) / rowHeight));
    seats.slice(0, rows).forEach((seat, i) => {
      const y = top + i * rowHeight;
      this.add
        .text(
          rect.x,
          y,
          queuedSeatLine(seat, state, viewer),
          textStyle(typeRole.body, surface.paper.hex, ink.secondary),
        )
        .setOrigin(0, 0)
        .setWordWrapWidth(rect.width)
        .setMaxLines(1);
    });
    if (seats.length > rows) {
      label(
        this,
        rect.x,
        top + rows * rowHeight,
        tPlural("villainPhase.moreSeats", seats.length - rows),
        typeRole.label,
        surface.paper.hex,
        ink.meta,
      );
    }
  }

  /**
   * "TEAM STATUS" (L02, tablet only — zero height everywhere else, so this is
   * a no-op on desktop and phone): every seat's HP, with whoever the current
   * activation targets picked out, the same way a Team tab row would.
   */
  #drawTeamStatus(rect: Rect, rows: readonly TeamStatusRow[], viewer: PlayerId | null): void {
    if (rect.height <= 0) return;
    label(this, rect.x, rect.y, t("villainPhase.teamStatus"), typeRole.label, surface.paper.hex, ink.label);

    const rowHeight = 44;
    const top = rect.y + 18;
    const rows_ = Math.max(0, Math.floor((rect.height - 18) / rowHeight));
    rows.slice(0, rows_).forEach((row, i) => {
      const y = top + i * rowHeight;
      const g = this.add.graphics();
      g.fillStyle(surface.paper.hex, 1).fillRect(rect.x, y, rect.width, rowHeight - 6);
      g.lineStyle(border.control, row.targeted ? accent.heroRed.hex : surface.ink.hex, row.targeted ? 2 : 1);
      g.strokeRect(rect.x, y, rect.width, rowHeight - 6);

      const seat = row.seat;
      const isYou = seat.playerId === viewer;
      const heading = row.targeted ? t("villainPhase.targeted") : isYou ? t("villainRecap.you") : null;
      const named = label(
        this,
        rect.x + 8,
        y + 4,
        heading ? `${seat.name.toUpperCase()} · ${heading}` : seat.name.toUpperCase(),
        typeRole.label,
        surface.ink.hex,
        row.targeted ? accent.heroRed.hex : ink.secondary,
      );
      fitText(named, rect.width - 16, typeRole.label.size);

      if (seat.eliminated) {
        label(
          this,
          rect.x + 8,
          y + 18,
          t(seat.sittingOut ? "villainPhase.sittingOut" : "villainPhase.defeated"),
          typeRole.label,
          surface.ink.hex,
          ink.secondary,
        );
        return;
      }
      if (!seat.hp) return;
      const barWidth = rect.width - 16 - 44;
      const barY = y + 22;
      // `signal.heal` fills proportional to *remaining* HP, matching `McHpPlate`'s own meter (`board/zones.ts`).
      const ratio = seat.hp.max > 0 ? Math.max(0, Math.min(1, seat.hp.current / seat.hp.max)) : 0;
      const bg = this.add.graphics();
      bg.fillStyle(surface.inkMark.hex, 0.15).fillRect(rect.x + 8, barY, barWidth, 8);
      bg.fillStyle(signal.heal.hex, 1).fillRect(rect.x + 8, barY, barWidth * ratio, 8);
      label(
        this,
        rect.x + 8 + barWidth + 6,
        barY - 3,
        `${seat.hp.current}/${seat.hp.max}`,
        typeRole.label,
        surface.ink.hex,
        ink.secondary,
      );
    });
  }

  /** The main-scheme threat callout ("11 / 12 threat — one more and the scenario is lost"): rail top on wide layouts, a slim banner on phone. */
  #drawMainScheme(rect: Rect, callout: MainSchemeCallout): void {
    this.#mainSchemeRect = rect;
    if (rect.height <= 0) return;
    const g = this.add.graphics();
    g.fillStyle(surface.paper.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
    g.lineStyle(border.object, surface.ink.hex, 1);
    g.strokeRect(rect.x, rect.y, rect.width, rect.height);

    label(this, rect.x + 12, rect.y + 8, t("villainPhase.mainScheme"), typeRole.label, surface.ink.hex, ink.label);
    const lineText = this.add
      .text(
        rect.x + 12,
        rect.y + 22,
        callout.line.toUpperCase(),
        textStyle({ ...typeRole.barTitle, size: 20 }, surface.ink.hex),
      )
      .setOrigin(0, 0);
    fitText(lineText, rect.width - 24, 20);

    if (callout.panel.target !== null && callout.panel.meterMax) {
      const barY = rect.y + 22 + lineText.height + 4;
      const barWidth = rect.width - 24;
      const ratio = Math.min(1, callout.panel.threat / callout.panel.meterMax);
      const bg = this.add.graphics();
      bg.fillStyle(surface.inkMark.hex, 0.15).fillRect(rect.x + 12, barY, barWidth, 8);
      bg.fillStyle(accent.heroRed.hex, 1).fillRect(rect.x + 12, barY, barWidth * ratio, 8);
    }

    if (callout.warning) {
      this.add
        .text(rect.x + 12, rect.y + rect.height - 16, callout.warning, textStyle(typeRole.label, accent.heroRed.hex))
        .setOrigin(0, 0)
        .setWordWrapWidth(rect.width - 24)
        .setMaxLines(1);
    }
  }

  #drawPhaseLog(rect: Rect, reveal: Reveal): void {
    if (rect.height <= 0) return;
    label(this, rect.x, rect.y, t("villainPhase.phaseLog"), typeRole.label, surface.paper.hex, ink.label);

    const rowHeight = 18;
    const top = rect.y + 16;
    const rows = Math.max(0, Math.floor((rect.height - 16) / rowHeight));
    const all = reveal.steps.flatMap((step) => step.beats.map((beat) => ({ step, beat })));
    // The most recent entry is already the "happening now" beat; the log is
    // everything before it, most recent first.
    const history = all
      .slice(0, Math.max(0, all.length - 1))
      .reverse()
      .slice(0, rows);

    // A long line wraps (two lines at most) instead of being cut mid-name; rows stack by their real height.
    let y = top;
    for (const entry of history) {
      if (y + rowHeight > rect.y + rect.height) break;
      label(this, rect.x, y, `${entry.step.number}.`, typeRole.label, surface.paper.hex, ink.meta);
      const line = this.add
        .text(rect.x + 18, y, entry.beat.text, textStyle(typeRole.body, surface.paper.hex, ink.secondary))
        .setOrigin(0, 0)
        .setWordWrapWidth(rect.width - 24)
        .setMaxLines(2);
      y += Math.max(rowHeight, line.height + 4);
    }
  }

  /**
   * The inline interrupt window (D11/P09/L02): the viewer's own legal
   * interrupt(s), shown as real cards with a play button, plus "Let it
   * resolve" — both dispatch through `#resolve`, the same `resolveChoice`
   * the full choice sheet would use for the same option ids.
   */
  #drawInterrupt(
    rect: Rect,
    options: readonly InlineInterruptOption[],
    state: GameState,
    viewerId: PlayerId,
    pause: Pause,
    formFactor: FormFactor,
    stops: Map<string, FocusStop>,
    activation: ActivationBeat | null,
  ): void {
    const g = this.add.graphics();
    g.fillStyle(surface.paper.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
    g.lineStyle(border.object, signal.caution.hex, 1);
    g.strokeRect(rect.x, rect.y, rect.width, rect.height);

    label(
      this,
      rect.x + 14,
      rect.y + 12,
      windowTitleOf(
        pause.timing,
        state.players.length > 1 ? shortSeatName(state, pause.playerId, null) : null,
      ).toUpperCase(),
      typeRole.label,
      surface.ink.hex,
      ink.label,
    );
    // A short panel (a phone on its side) has no height to stack a two-line title, the cards and a full-width
    // "Let it resolve" — the cards were left a sliver and their text ran under both buttons. There the title takes
    // one line and the resolve button stands beside the cards instead of under them.
    const short = rect.height < INTERRUPT_SHORT_PANEL;

    // What this window is actually about — the enemy attacking or scheming, so the player isn't left staring at
    // "your interrupt window" with no idea which activation it belongs to. Normally `#drawHappeningNow` says this,
    // but it doesn't draw at all while this panel is up (`#draw`'s own `inline` branch) — and `activation` is a more
    // precise answer than a `chooseTriggers` window frame's own candidate would be (that names one of the player's
    // *own* interruptible cards, not the thing being interrupted; see `view/choice-source-panel.ts`'s own comment on
    // why the villain phase sources this from the walkthrough's tracked activation instead). Skipped on the
    // shortest panel (a phone on its side) — there is no height to spare there even for a compact strip.
    let bodyTop = rect.y + 28;
    // A boost-count window (Chaos Control, Scarlet Witch's Crest) is a decision about the faceup boost card, and this
    // panel stands in for the boost panel while it is open: the card goes in a strip of its own (issue #172).
    const counted = pause.countedBoost ?? null;
    if ((activation || counted) && !short) {
      // The same height `scenes/choice.ts` reserves for its own strip: a thumbnail any shorter reads as a
      // featureless colored square rather than a recognizable card (found reading a screenshot at this scale —
      // 52px tall left a ~26×36px thumbnail, too small to show anything more than a tint).
      const strips = interruptSourceStrips(
        { x: rect.x + 14, y: bodyTop, width: rect.width - 28, height: 0 },
        activation !== null,
        counted !== null,
        // Taller than the choice sheet's strip: this one carries a headline and a whole Forced Response.
        SOURCE_STRIP_HEIGHT + 24,
      );
      if (activation && strips.enemy) {
        const sourcePanel = sourceCardPanelFor(
          state,
          activation.enemyInstanceId,
          viewerId,
          gameDeps(),
          activationHeadline(activation, state, viewerId),
        );
        drawSourceCardPanel(this, sourceStripPlacement(strips.enemy), sourcePanel, () =>
          this.scene.launch(SCENES.inspect, { instanceId: activation.enemyInstanceId }),
        );
      }
      // The card whose icons are counted: Chaos Control's when it replaced the count, none while that one is facedown.
      const shownBoost = counted ? (counted.source === undefined ? counted.instanceId : counted.source) : null;
      if (counted && shownBoost && strips.boost) {
        const icons = counted.icons === null ? "" : ` · ${tPlural("villainPhase.boostIcons", counted.icons)}`;
        const heading = `${t(counted.reason === "turnedUp" ? "villainPhase.turnedUp" : "villainPhase.beingCounted")}${icons}`;
        const boostPanel = sourceCardPanelFor(state, shownBoost, viewerId, gameDeps(), heading);
        drawSourceCardPanel(this, sourceStripPlacement(strips.boost), boostPanel, () =>
          this.scene.launch(SCENES.inspect, { instanceId: shownBoost }),
        );
      }
      bodyTop = strips.bottom + 8;
    }

    const bodyText = this.add
      .text(
        rect.x + 14,
        bodyTop,
        pause.label,
        textStyle({ ...typeRole.barTitle, size: short ? 14 : 18 }, surface.ink.hex),
      )
      .setOrigin(0, 0)
      .setWordWrapWidth(rect.width - 28)
      .setMaxLines(short ? 1 : 2);

    const resolveHeight = hit.primary;
    // Damage taken as a cost, which one of these would leave unpaid (issue #1655): said once, above every card.
    const costWarning = this.#costWarning(state);
    let headBottom = bodyText.y + bodyText.height;
    if (costWarning) {
      const warning = this.add
        .text(rect.x + 14, headBottom + 4, costWarning, textStyle(typeRole.body, surface.ink.hex))
        .setOrigin(0, 0);
      fitWrapped(warning, rect.width - 28, short ? 1 : 2, short ? 11 : 13);
      headBottom = warning.y + warning.height;
    }
    const cardsTop = headBottom + (short ? 8 : 12);
    const besideWidth = short ? Math.round((rect.width - 28) * 0.3) : 0;
    const cardsArea: Rect = short
      ? {
          x: rect.x + 14,
          y: cardsTop,
          width: rect.width - 28 - besideWidth - 12,
          height: Math.max(0, rect.y + rect.height - 12 - cardsTop),
        }
      : {
          x: rect.x + 14,
          y: cardsTop,
          width: rect.width - 28,
          height: Math.max(0, rect.y + rect.height - 12 - resolveHeight - 12 - cardsTop),
        };
    const slots = interruptCardsLayout(cardsArea, options.length, formFactor, hit.target);

    // Two or more optional triggers are one multi-select: the buttons toggle and one control answers.
    const multi = !inlineSingle(options);
    const { picks, onPick: toggle, onResolve: answer } = this.#inlineAnswers(state, options);

    options.forEach((option, i) => {
      const slot = slots[i];
      if (!slot) return;
      // The side that prints the ability on offer (an identity's alter-ego interrupt shows the alter-ego), else the live one.
      const face = abilityFaceOf(state, option.instanceId, option.abilityId);
      const model = inspectModel(state, option.instanceId, null, viewerId, gameDeps(), { face });
      const cg = this.add.graphics();
      paintPanel(cg, slot.card, "card", "rest");

      if (slot.art.width > 0 && slot.art.height > 0) {
        const artFill = this.add.graphics();
        fillCardShape(artFill.fillStyle(surface.parchment.hex, 1), slot.art);
        const key = cardArt(this).request(this, artFor(cardOf(state, option.instanceId), face));
        if (!drawArt(this, key, slot.art)) {
          this.add
            .text(
              slot.art.x + slot.art.width / 2,
              slot.art.y + slot.art.height / 2,
              t("villainPhase.noScan"),
              textStyle(typeRole.label, surface.ink.hex, ink.meta),
            )
            .setOrigin(0.5);
        }
        const zone = this.add
          .zone(slot.art.x, slot.art.y, slot.art.width, slot.art.height)
          .setOrigin(0, 0)
          .setInteractive({ useHandCursor: true });
        const openInspect = (): void => {
          this.scene.launch(SCENES.inspect, { instanceId: option.instanceId });
        };
        bindHoldTarget(this, zone, { key: `interrupt:${option.optionId}`, onTap: openInspect, onInspect: openInspect });
      }

      const { x: textX, y: textY, width: textWidth, height: textHeight } = slot.text;
      const nameText = this.add
        .text(textX, textY, model.name, textStyle({ ...typeRole.rowTitle, size: 16 }, surface.ink.hex))
        .setOrigin(0, 0)
        .setWordWrapWidth(textWidth)
        .setMaxLines(1);
      fitText(nameText, textWidth, 16);
      // Which copy is on its last counter (issue #1262): the card's own face never shows what this copy holds.
      const counters = inPlayCounterNote(state, option.instanceId);
      const countersText = counters
        ? this.add
            .text(textX, textY + nameText.height + 2, counters, textStyle(typeRole.label, accent.heroRed.hex))
            .setOrigin(0, 0)
            .setMaxLines(1)
        : null;
      if (countersText) fitText(countersText, textWidth, typeRole.label.size);
      const typeText = this.add
        .text(
          textX,
          (countersText ? countersText.y + countersText.height : textY + nameText.height) + 2,
          model.typeLine,
          textStyle(typeRole.label, surface.ink.hex, ink.secondary),
        )
        .setOrigin(0, 0)
        .setWordWrapWidth(textWidth)
        .setMaxLines(1);
      const rulesTop = typeText.y + typeText.height + 6;
      // `setMaxLines(0)` means "no limit" to Phaser, not "no lines": with no room, the text is not drawn at all.
      const rulesLines = Math.floor((textY + textHeight - rulesTop) / 15);
      if (rulesLines >= 1) {
        // The ability on offer first (`abilityFirst`), and a pointer at the card when the text is cut.
        const trigger = option.abilityId ? gameDeps().abilities[option.abilityId]?.trigger : undefined;
        const rulesText = trigger ? abilityFirst(model.rulesText, triggerLabel(trigger)) : model.rulesText;
        const rules = this.add
          .text(textX, rulesTop, rulesText, textStyle(typeRole.body, surface.ink.hex))
          .setOrigin(0, 0)
          .setWordWrapWidth(textWidth);
        if (rules.getWrappedText(rulesText).length > rulesLines) {
          const shown = Math.max(1, rulesLines - 1);
          rules.setMaxLines(shown);
          label(
            this,
            textX,
            rulesTop + shown * 15,
            t("villainPhase.tapToRead"),
            typeRole.label,
            surface.ink.hex,
            ink.label,
          );
        }
      }
      if (typeText.y + typeText.height > textY + textHeight) typeText.setVisible(false);
      // Several on a low panel leave no line over the button: it takes the whole row, and says the uses left too.
      const buttonOnly = nameText.height > textHeight;
      if (buttonOnly) for (const line of [nameText, countersText]) line?.setVisible(false);
      const button = buttonOnly ? slot.card : slot.button;
      const action = interruptActionLabel(state, option);
      const said = buttonOnly && counters ? `${action} · ${tileCounterNote(counters)}` : action;

      const optionButton = new McButton(this, {
        kind: "primary",
        label: multi ? inlinePickLabel(said, picks, option.optionId) : said,
        type: typeRole.label,
        rect: button,
        onClick: () => (multi ? toggle(option.optionId) : answer([option.optionId])),
      });
      this.#buttons.push(optionButton);
      // The one card's Use is the window's forward answer: A with nothing focused, Start from anywhere. Not where it
      // would leave a cost unpaid (#1655): then the player picks an answer.
      if (!multi && i === 0 && !costWarning)
        this.#hintButton(optionButton, ["activate"], "ink", `interrupt:${option.optionId}`);
      stops.set(`interrupt:${option.optionId}`, {
        rect: button,
        activate: () => (multi ? toggle(option.optionId) : answer([option.optionId])),
      });
    });

    const resolveRect: Rect = short
      ? {
          x: rect.x + rect.width - 14 - besideWidth,
          y: cardsArea.y + cardsArea.height - resolveHeight,
          width: besideWidth,
          height: resolveHeight,
        }
      : { x: rect.x + 14, y: rect.y + rect.height - 12 - resolveHeight, width: rect.width - 28, height: resolveHeight };
    const commits = multi && picks.length > 0;
    // B / Esc skip the whole walkthrough here, not "Let it resolve": the committing button carries A (Start), and a plain
    // Let it resolve carries X (G).
    const resolveButton = new McButton(this, {
      kind: multi && picks.length > 0 ? "primary" : "secondary",
      label: multi ? inlineConfirmLabel(state, options, picks) : t("villainPhase.letResolve"),
      type: typeRole.barTitle,
      rect: resolveRect,
      onClick: () => answer(multi ? picks : []),
    });
    this.#buttons.push(resolveButton);
    if (commits) this.#hintButton(resolveButton, ["activate"], "ink", "resolve");
    else this.#hintSecondary(resolveButton, "resolve");
    stops.set("resolve", { rect: resolveRect, activate: () => answer(multi ? picks : []) });
  }

  /** The options picked so far in the inline window, reset when the decision changes. */
  #livePicksFor(state: GameState, options: readonly InlineInterruptOption[]): readonly string[] {
    const choiceId = state.pendingChoice?.choiceId ?? null;
    if (this.#picksFor !== choiceId) {
      this.#picksFor = choiceId;
      this.#picks = [];
    }
    return livePicks(this.#picks, options);
  }

  #togglePick(state: GameState, options: readonly InlineInterruptOption[], optionId: string): void {
    const maxPicks = state.pendingChoice?.maxSelections ?? options.length;
    this.#picks = toggleInlinePick(this.#livePicksFor(state, options), optionId, maxPicks);
    this.#draw();
  }

  /**
   * The docked rail (D1/D2), or the band across the villain row on a tablet in landscape (T1): the table and the hand
   * stay live beside or below it. The press shield covers
   * the panel only, so the table keeps its presses, and there is no scrim: the table is there to be read.
   */
  #drawRail(
    kind: "rail" | "band" | "tab",
    panel: Rect,
    reveal: Reveal,
    game: GameState,
    viewer: PlayerId | null,
    viewerId: PlayerId,
    footer: Rect | null = null,
  ): void {
    if (this.#stepsShape(kind) !== null) {
      this.#drawSteps(kind, panel, reveal, game, viewer, viewerId, false);
      return;
    }
    this.#presentation = kind;
    const pause = this.#shownPause();
    const inline = this.#ownInterrupt(game);
    const strip = this.#encounterStrip(reveal, game, viewer);
    const revealing = reveal.steps[3]?.revealStatus === "active" && strip !== null && strip.tiles.length > 0;
    const subject = (revealing ? strip?.current : null) ?? this.#walkthrough.activation?.enemyInstanceId ?? null;
    const gate = this.#gate(game, viewer, subject);
    // Held on a boost card with a Boost ability (#1342): the card itself, at the size a revealed card gets.
    const heldBoost = inline === null && gate === null ? this.#heldBoost() : null;
    const costWarning = inline ? this.#costWarning(game) : null;
    // What the first option on offer would prevent of the damage about to be dealt (#394).
    const prevention = inline?.[0] ? preventionPreviewOf(game, gameDeps(), inline[0]) : null;
    const input = {
      panel,
      revealing,
      cardBody: revealing || heldBoost !== null,
      interruptOptions: inline?.length ?? (gate ? 1 : 0),
      interruptHpLine: prevention?.hp != null,
      interruptWarning: costWarning !== null,
      cardScale: cardSizeFactor(appSession().settings.cardSize),
    };
    const layout =
      kind === "rail"
        ? villainRailLayout(input)
        : kind === "band"
          ? villainBandLayout(input)
          : villainTabLayout({ ...input, footer: footer ?? panel });

    addPressShield(this, panel);
    // On a phone the answer takes the action bar's place: the bar underneath must not take the press.
    if (kind === "tab" && footer && (inline || gate)) addPressShield(this, footer);
    const panelsFrom = this.children.list.length;

    const active = reveal.steps.find((step) => step.revealStatus === "active");
    const subtitle =
      gate?.kind === "start"
        ? t("villainPhase.waitingToStart")
        : pause
          ? pause.label
          : this.#walkthrough.complete && reveal.caughtUp
            ? t("villainPhase.complete")
            : active
              ? t("villainPhase.stepOfDocked", {
                  step: active.number,
                  total: reveal.steps.length,
                  title: stepTitleOf(active.kind),
                })
              : t("villainPhase.starting");

    // The active counter moving is a beat of its own, even while a card is being revealed (Buddy System).
    const moved = reveal.current?.activeChange !== undefined && inline === null;
    const facedown = this.#flipState();
    const flipping = facedown !== null && facedown.card === strip?.current ? facedown : null;
    // A card that makes an enemy activate hands the body to that activation (#370); the strip above still names the card.
    const cardActivates = flipping === null && encounterCardActivates(reveal.current, strip?.current ?? null);
    const current = revealing && (!moved || flipping !== null) && !cardActivates ? strip.current : null;
    const boostActivation = heldBoost ? (reveal.current?.activation ?? null) : null;
    const body: RailBody = heldBoost
      ? {
          kind: "reveal",
          instanceId: heldBoost,
          // The enemy, not the activation's headline: an attack a card started reads as a scheme until it resolves.
          footnote: boostActivation
            ? t("villain.boostHold.footnoteFor", { enemy: cardName(game, boostActivation.enemyInstanceId) })
            : t("villain.boostHold.footnote"),
          tag: t("villain.boostHold.tag"),
        }
      : current
        ? {
            kind: "reveal",
            instanceId: current,
            footnote: t("villainPhase.dealtTo", {
              seat:
                strip!.tiles.find((tile) => tile.instanceId === current && !tile.isViewer)?.seat ??
                t("villainPhase.dealtToYou"),
            }),
            ...(flipping
              ? { flip: { elapsedMs: flipping.elapsedMs, waiting: flipping.waiting, durationMs: this.#flipMs() } }
              : {}),
          }
        : this.#happeningBody(reveal, game, viewer, inline !== null);

    const all = reveal.steps.flatMap((step) => step.beats.map((beat) => ({ step: step.number, text: beat.text })));
    const draws = this.#endOfTurnText(game, viewer);
    // The beat on screen goes in the log too when the body does not say it (#1342): an activation's body shows its
    // breakdown, so "Spider-Man is stunned" after the hit was said nowhere until the next beat came.
    const shownInLog = railBodyTells(body, reveal.current) ? all.length - 1 : all.length;
    // The draw that ended the player phase is the log's first line, so it is said even with Auto-advance on.
    const log: { step: number | string; text: string }[] = [
      ...all.slice(0, Math.max(0, shownInLog)).reverse(),
      ...(draws ? [{ step: t("villainPhase.drawTag"), text: draws }] : []),
    ];

    // View / P do what the rail's Hide (or Peek at table) does, so its glyph is telling the truth.
    const hide = (): void => (kind === "tab" ? this.#setPeeking(true) : this.#setHidden(true));
    this.#padPeek = hide;
    const stops = drawVillainRailPanel(this, {
      layout,
      game,
      viewerId,
      round: this.#walkthrough.round,
      subtitle,
      steps: reveal.steps,
      paused: pause !== null,
      strip: revealing ? strip : null,
      body,
      interrupt:
        inline && pause
          ? {
              options: inline,
              pause,
              prevention,
              ...this.#inlineAnswers(game, inline),
            }
          : null,
      gate,
      onGateDrawn: (objects) => this.#slideNotice(objects, panel),
      log,
      onNext: this.#heldCard() !== null ? () => this.#nextCard() : null,
      ...(heldBoost ? { nextLabel: t("villain.boostHold.continue") } : {}),
      onFlip: this.#flipGate() !== null ? () => this.#pressFlip() : null,
      autoAdvance: this.#autoAdvance(),
      ...(this.#following()
        ? { followed: { title: t("villain.follow.footerTitle"), line: t("villain.follow.footerLine") } }
        : {}),
      buttons: this.#buttons,
      hint: (button, ids, ground, primary, enabled) =>
        this.#hintButton(button, ids, ground ?? "ink", primary ?? null, enabled ?? true),
      hintSecondary: (button, stop) => this.#hintSecondary(button, stop),
      onSkip: () => this.#skip(),
      onHide: hide,
      onLog: this.#logLocked() ? null : () => this.#pressLog(),
      onToggle: () => this.#toggleAutoAdvance(),
      onInspect: (instanceId) => this.scene.launch(SCENES.inspect, { instanceId }),
    });

    this.#route?.set(
      ["flip", ...villainRailFocusOrder(inline?.map((o) => o.optionId) ?? [], stops.has("next")), "log"],
      stops,
    );
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug = {
        continueRect: () => null,
        skipRect: () => layout.skip,
        hideRect: () => layout.hide,
        peekRect: () => (kind === "tab" ? layout.hide : null),
        panelRect: () => panel,
        presentation: () => this.#presentation,
        useRect: () => layout.interrupt?.use ?? null,
        focusKey: () => this.#route?.focused ?? null,
        nextRect: () => stops.get("next")?.rect ?? null,
        heldBoostId: () => heldBoost,
        logTexts: () => log.map((line) => line.text),
        flipRect: () => stops.get("flip")?.rect ?? null,
        resolveRect: () => (inline ? (layout.interrupt?.resolve ?? null) : null),
        startRect: () => stops.get("start")?.rect ?? null,
        answerRect: () => stops.get("answer")?.rect ?? null,
        nevermindRect: () => stops.get("nevermind")?.rect ?? null,
        boostedBeat: () => happeningDebug.boosted,
        breakdownBeat: () => happeningDebug.breakdown,
      };
    }
    // Slides in from its edge as the phase begins (the right on desktop, the top on a tablet in landscape, the bottom
    // on a phone or a tablet in portrait); a redraw mid-slide picks up where it had got to.
    const objects = this.children.list.slice(panelsFrom);
    this.#motion.enter(this, { scrim: [], panels: [] });
    this.#slideStartedAt ??= this.time.now;
    const { width, height } = this.scale.gameSize;
    const viewport: Rect = { x: 0, y: 0, width, height };
    const edge = villainSlideEdge(formFactorFor(width, height), { kind, panel, viewport });
    this.#dockEdge = edge;
    slideIn(this, objects, slideOffset(edge, panel, viewport), this.time.now - this.#slideStartedAt);
  }

  /** The step panel loose cards get: tall beside the table, short along its foot. Null: today's panels. */
  #stepsShape(kind: "rail" | "band" | "tab"): StepPanelShape | null {
    const board = this.#boardScene();
    if (!board?.looseCardsShown() || kind === "tab" || this.#guideActive()) return null;
    return kind === "rail" ? "side" : "dock";
  }

  /** The dock is a low row that cannot grow: an answer that does not fit it takes the full-screen sheet. */
  #lowDock(): boolean {
    return this.#stepsShape("band") !== null && isLowDock(this.scale.gameSize);
  }

  /** A defend whose answers fit side by side as buttons; a longer list keeps its own sheet. */
  #defendFitsSteps(game: GameState): boolean {
    const choice = game.pendingChoice;
    return !!choice && choice.options.length <= MOST_DEFENDERS_IN_A_ROW && this.#picturesAnswers(choice.options.length);
  }

  /** A low dock is one row: more answers than it can show with their cards take the full screen. */
  #picturesAnswers(count: number): boolean {
    if (!this.#lowDock()) return true;
    const { width, height } = this.scale.gameSize;
    const viewport: Rect = { x: 0, y: 0, width, height };
    return dockPictures({ ...viewport, height: villainBandOptions(viewport, 0).villainFoot ?? 0 }, count);
  }

  /**
   * A question the step panel asks itself: an order of the enemies, tapped on the table or in the panel, or on an
   * upright phone a card's "choose one". Each is picked, then confirmed.
   */
  #asksInSteps(game: GameState): boolean {
    const choice = game.pendingChoice;
    if (!choice || this.#expanded.has(choice.choiceId) || this.#heldChoice()) return false;
    if (choice.prompt.kind === "chooseOption") return this.#choosesInSteps(game, choice);
    if (choice.prompt.kind !== "orderEnemies" && choice.prompt.kind !== "chooseMinionToActivate") return false;
    return (
      choice.options.length <= MOST_DEFENDERS_IN_A_ROW &&
      this.#picturesAnswers(choice.options.length) &&
      choice.options.every((o) => o.ref.kind === "card")
    );
  }

  #choosesInSteps(game: GameState, choice: PendingChoice): boolean {
    const { width, height } = this.scale.gameSize;
    // Held upright: sideways the dock is a low row, and the question takes the full screen.
    if (width >= height || formFactorFor(width, height) !== "phone" || this.#stepsShape("band") === null) return false;
    return (
      !isGroupChoice(
        roomState().epic,
        choice.options.map((option) => option.label),
      ) && isPlainChooseOne(game, choice, gameDeps())
    );
  }

  /** The rows of a "choose one" in the panel, those that cannot be picked with why (#412). */
  #chooseOneFacts(
    game: GameState,
    choice: PendingChoice,
    viewer: PlayerId | null,
    rulesOf: (id: InstanceId) => string,
  ): StepFacts["chooseOne"] {
    const { prompt } = choice;
    const barred = prompt.kind === "chooseOption" ? prompt.unavailable : undefined;
    const source = choiceSourceOf(game, choice)?.instanceId ?? null;
    const words = (option: PendingChoice["options"][number]): string =>
      localizedShownLabel(
        aosOptionLabelOf(game, englishOptionLabelOf(game, option)),
        undefined,
        cardNameResolverOf(game),
      );
    return {
      headline: choiceHeaderText(game, choice, gameDeps(), promptTitleOf(prompt, gameDeps(), choice, game)),
      card: source,
      rulesText: source === null ? "" : rulesOf(source),
      decider:
        game.players.length > 1
          ? [
              `${shortSeatName(game, choice.playerId, null)} — ${decisionLabel(choice, game, viewer)}`,
              ...(choice.soleDecider ? [t("choice.peril")] : []),
            ].join(" · ")
          : null,
      rows: choiceRowsOf(choice, barred ? unavailableOptionReasons(game, barred, gameDeps()) : []).map((row, index) =>
        row.kind === "option"
          ? {
              optionId: choice.options[row.optionIndex]!.optionId,
              label: words(choice.options[row.optionIndex]!),
              why: null,
            }
          : { optionId: `barred-${index}`, label: row.label, why: row.why },
      ),
      picked: this.#sheetPick?.choiceId === choice.choiceId ? (this.#sheetPick.ids[0] ?? null) : null,
    };
  }

  /** Numbers an enemy in the order or picks an option, or takes that back. */
  #tapPick(choiceId: string, optionId: string, most: number): void {
    if (this.#heldChoice()) return;
    const ids = this.#sheetPick?.choiceId === choiceId ? this.#sheetPick.ids : [];
    const next = ids.includes(optionId)
      ? ids.filter((id) => id !== optionId)
      : most === 1
        ? [optionId]
        : [...ids, optionId];
    this.#sheetPick = { choiceId, ids: next };
    this.#draw();
  }

  #confirmPick(choiceId: string): void {
    if (this.#heldChoice() || this.#sheetPick?.choiceId !== choiceId) return;
    void appSession().store.resolveChoice([...this.#sheetPick.ids]);
  }

  /**
   * The loose table's step panel: what today's rail tells and offers, under named buttons. This gathers the facts;
   * `view/loose-villain-panel-model.ts` decides what is said and offered.
   */
  #drawSteps(
    kind: "rail" | "band" | "tab",
    panel: Rect,
    reveal: Reveal,
    game: GameState,
    viewer: PlayerId | null,
    viewerId: PlayerId | null,
    defending: boolean,
  ): boolean {
    const shape = this.#stepsShape(kind);
    const board = this.#boardScene();
    const seat = viewerId ?? viewer;
    if (shape === null || !board || seat === null) return false;
    const choice = game.pendingChoice;
    const picked =
      choice && this.#defendPick?.choiceId === choice.choiceId ? this.#defendPick.optionId : (null as string | null);
    const defend =
      defending && choice ? defendChoiceViewOf(game, choice, gameDeps(), viewer, picked ? [picked] : []) : null;
    if (defending && !defend) return false;
    this.#presentation = kind;
    const newDefend = defend !== null && !!choice && this.#defendShown?.choiceId !== choice.choiceId;
    if (defend && choice) this.#defendShown = inlineShownFor(this.#defendShown, choice.choiceId, this.time.now);

    const pause = this.#shownPause();
    const inline = defend ? null : this.#ownInterrupt(game);
    const strip = this.#encounterStrip(reveal, game, viewer);
    const revealing = reveal.steps[3]?.revealStatus === "active" && strip !== null && strip.tiles.length > 0;
    const subject = (revealing ? strip?.current : null) ?? this.#walkthrough.activation?.enemyInstanceId ?? null;
    const gate = defend ? null : this.#gate(game, viewer, subject);
    const heldBoost = inline === null && gate === null && !defend ? this.#heldBoost() : null;
    const facedown = this.#flipState();
    const flipping = facedown !== null && facedown.card === strip?.current ? facedown : null;
    const moved = reveal.current?.activeChange !== undefined && inline === null;
    const cardActivates = flipping === null && encounterCardActivates(reveal.current, strip?.current ?? null);
    const revealed = revealing && (!moved || flipping !== null) && !cardActivates ? strip!.current : null;
    // Only once the reveal has got to the question and it has been opened: before that the gate (Start, ANSWER) speaks.
    const asking =
      !defend && choice && this.#dockedDecisionId() === choice.choiceId && this.#asksInSteps(game) ? choice : null;
    this.#panelAsking = asking !== null;
    const choosing = asking?.prompt.kind === "chooseOption" ? asking : null;
    const ordering = choosing ? null : asking;
    const rulesOf = (id: InstanceId): string => inspectModel(game, id, null, seat, gameDeps()).rulesText;

    // Today's panel's own reading of "happening now", for what it carries: the boost cards and a face that left play.
    const happening = this.#happeningBody(reveal, game, viewer, inline !== null);
    const boosts = happening.kind === "happening" ? (happening.boosts ?? []) : [];
    const countedBoostId = happening.kind === "happening" ? (happening.countedBoostId ?? null) : null;
    const enemyFace = happening.kind === "happening" ? happening.enemyFace : undefined;
    const active = reveal.steps.find((step) => step.revealStatus === "active");
    const change = inline !== null ? undefined : reveal.current?.activeChange;
    const activation = inline !== null ? this.#walkthrough.activation : (reveal.current?.activation ?? null);
    let facts: StepFacts["happening"] = { headline: reveal.current?.text ?? "", lines: [], card: null };
    if (change) {
      facts = {
        headline: t("villain.steps.activeVillain", { name: cardName(game, change.to) }),
        lines: [activeVillainWording(change, game).detail],
        card: change.to,
      };
    } else if (activation) {
      const counted = inline !== null ? (pause?.countedBoost ?? null) : null;
      const beat = inline !== null ? "" : (reveal.current?.text ?? "");
      facts = {
        ...activationWords(activation, game, viewer, { counted, said: beat }),
        card: activation.enemyInstanceId,
        landing: activation.kind === "attack" && activation.landing === true,
      };
    } else if (!facts.headline) {
      facts = { ...facts, headline: active ? t(`villain.steps.name.${active.kind}`) : "" };
    }

    const tile = revealed !== null ? strip!.tiles.find((entry) => entry.instanceId === revealed) : undefined;
    const hidden = flipping !== null;
    const notes =
      revealed === null
        ? []
        : [
            t("villain.steps.dealtTo", { seat: tile?.seat ?? "" }),
            strip!.position ? t("villain.steps.of", { ...strip!.position }) : "",
            ...(tile?.marks ?? []),
            flipping && flipping.waiting > 0 ? t("villain.steps.waitingCards", { n: flipping.waiting }) : "",
          ].filter(Boolean);
    const shownCard = revealed ?? heldBoost;
    const defendView = defend;
    const answers = inline ? this.#inlineAnswers(game, inline) : null;
    const prevented = inline?.[0] ? preventionPreviewOf(game, gameDeps(), inline[0]) : null;
    const model = inline?.[0]
      ? inspectModel(game, inline[0].instanceId, null, seat, gameDeps(), {
          face: abilityFaceOf(game, inline[0].instanceId, inline[0].abilityId),
        })
      : null;
    const windowName = pause ? t(`villain.steps.window.${pause.timing}`) : "";
    const gateFacts: StepFacts["gate"] =
      gate === null
        ? null
        : gate.kind === "start"
          ? { kind: "start", lead: gate.lead, canNevermind: gate.onNevermind !== undefined }
          : {
              kind: "decision",
              title: gate.title,
              text: gate.text,
              ...(gate.ask ? { ask: gate.ask } : {}),
              cardInstanceId: gate.cardInstanceId,
              waiting: gate.waiting === true,
            };
    const source = defendView?.summary.cause.sourceInstanceId ?? null;
    const attackNotes = defendView
      ? [
          ...defendView.summary.forcedNotes,
          // The card whose effect attacks, in its own words (#1449).
          source ? rulesOf(source) : "",
        ].filter((line): line is string => !!line)
      : [];

    const about = defendView ? null : this.#walkthrough.activeStep === 2 || inline ? activation : null;
    const content = stepPanelContent({
      happening: facts,
      attack: defendView ? attackOfDefend(defendView) : about ? attackOfActivation(about, game) : null,
      unsaid: railBodyTells(happening, reveal.current) ? null : (reveal.current?.text ?? null),
      heldBoost:
        heldBoost === null
          ? null
          : {
              instanceId: heldBoost,
              note: reveal.current?.activation
                ? t("villain.boostHold.footnoteFor", {
                    enemy: cardName(game, reveal.current.activation.enemyInstanceId),
                  })
                : t("villain.boostHold.footnote"),
              rulesText: boostParagraphFirst(rulesOf(heldBoost)),
            },
      revealed:
        revealed === null
          ? null
          : {
              instanceId: revealed,
              hidden,
              name: hidden ? "" : cardName(game, revealed),
              notes,
              said: hidden ? "" : (reveal.current?.text ?? ""),
              rulesText: hidden ? "" : rulesOf(revealed),
            },
      defend:
        defendView && choice?.prompt.kind === "declareDefender"
          ? {
              headline: whoDefendsOf(game, choice.prompt.attack, viewer, this.#walkthrough.activation),
              card: source ?? defendView.summary.attackerInstanceId,
              picked,
              options: defendView.options.map((entry) => ({
                optionId: entry.optionId,
                label: defenderLabel(entry, defendView.summary.targetInstanceId, game),
                card: entry.pictureInstanceId,
                amount: damageFigure(entry),
                facts: defendFacts(entry),
                lines: defendPickLines(entry, game, defendView.summary.facedownCount),
              })),
              lines: attackNotes,
              more: [
                defendView.summary.boostAbilityNote,
                defendView.defenseEventsNote,
                defendView.rangeCaveat ? t("villain.steps.caveat") : "",
              ].filter((line): line is string => !!line),
            }
          : null,
      order: ordering
        ? {
            options: ordering.options.map((option) => {
              const instanceId = option.ref.kind === "card" ? option.ref.instanceId : ("" as InstanceId);
              return {
                optionId: option.optionId,
                instanceId,
                name: cardName(game, instanceId),
                rulesText: rulesOf(instanceId),
              };
            }),
            picked: this.#sheetPick?.choiceId === ordering.choiceId ? this.#sheetPick.ids : [],
            min: ordering.minSelections,
            max: ordering.maxSelections,
            ...orderWords(game, ordering, viewer),
          }
        : null,
      chooseOne: choosing ? this.#chooseOneFacts(game, choosing, viewer, rulesOf) : null,
      interrupt:
        inline && pause && answers && model
          ? {
              options: inline.map((entry) => ({
                optionId: entry.optionId,
                instanceId: entry.instanceId,
                action: interruptActionLabel(game, entry),
                title: interruptName(game, entry),
                saves: preventionPreviewOf(game, gameDeps(), entry),
                prevents: preventionAmountOf(game, gameDeps(), entry),
                ...this.#offerWords(game, entry, seat),
              })),
              picks: answers.picks,
              headline: pause.label,
              windowTitle:
                game.players.length > 1 ? `${shortSeatName(game, pause.playerId, null)} — ${windowName}` : windowName,
              seat: game.players.length > 1 ? shortSeatName(game, pause.playerId, null) : null,
              costWarning: answers.costWarning,
              hp: prevented?.hp ?? null,
              cardName: model.name,
            }
          : null,
      gate: gateFacts,
      flipWaits: this.#flipGate() !== null,
      cardHeld: this.#heldCard() !== null,
      following: this.#following(),
      waitingOn: pause && !inline && !gate && !defend && !asking ? pause.label : null,
    });

    const choiceId = choice?.choiceId ?? "";
    const run = (action: StepAction): void => {
      switch (action.kind) {
        case "start":
          if (gate?.kind === "start") gate.onPress();
          return;
        case "nevermind":
          if (gate?.kind === "start") gate.onNevermind?.();
          return;
        case "answer":
          if (gate?.kind === "decision") gate.onPress();
          return;
        case "flip":
          return this.#pressFlip();
        case "next":
          return this.#nextCard();
        case "pickDefender":
          return this.#pickDefender(choiceId, action.optionId);
        case "confirmDefend":
          return this.#confirmDefender(choiceId);
        case "tapPick":
          return this.#tapPick(choiceId, action.optionId, asking?.maxSelections ?? 1);
        case "confirmPick":
          return this.#confirmPick(choiceId);
        case "togglePick":
          return answers?.onPick(action.optionId);
        case "resolve":
          return answers?.onResolve([...action.optionIds]);
        case "details":
          return;
      }
    };
    const answerOf = (entry: StepAnswer): StepPanelAnswer => ({
      key: entry.key,
      label: entry.label,
      ...(entry.sub ? { sub: entry.sub } : {}),
      ...(entry.note ? { note: entry.note } : {}),
      ...(entry.tile ? { tile: entry.tile } : {}),
      ...(entry.enabled === undefined ? {} : { enabled: entry.enabled }),
      ...(entry.selected ? { selected: true } : {}),
      ...(entry.quiet ? { quiet: true } : {}),
      ...(entry.cancels ? { glyph: "cancel" as const } : entry.primary === false ? { glyph: null } : {}),
      onPress: () => run(entry.action),
    });
    const ground: GlyphGround = shape === "side" ? "ink" : "paper";
    const choices = content.choices.map(answerOf);
    for (const { key, tile } of content.choices) if (tile) this.#answerCards.set(key, tile.card);
    const primary = content.primary ? answerOf(content.primary) : null;
    const second = content.second ? answerOf(content.second) : null;

    // A question with a sheet of its own opens it; otherwise the dock grows to hold what was cut, and shrinks back.
    const sheet = defend ? () => this.#expandDefend(choiceId) : asking ? () => this.#expandDecision(choiceId) : null;
    const details: StepPanelModel["details"] = sheet
      ? { key: "expand", label: t("villain.steps.details"), always: true, glyph: "expand", onPress: sheet }
      : inline && choice && !this.#guideActive()
        ? {
            key: "expand",
            label: t("villain.steps.details"),
            always: shape === "dock",
            glyph: "expand",
            // The full screen has all of it; a dock already stands as tall as its answers need.
            onPress: () => {
              this.#detailsFor = choice.choiceId;
              this.#draw();
            },
          }
        : shape === "dock"
          ? {
              key: "expand",
              label: t(this.#dockOpen ? "villain.steps.less" : "villain.steps.details"),
              always: this.#dockOpen,
              glyph: "expand",
              onPress: () => this.#toggleDock(),
            }
          : undefined;

    const layout = stepPanelLayout(shape, panel, { ...stepPanelNeedsOf(content), again: this.#lastMotion !== null });
    addPressShield(this, panel);
    const panelsFrom = this.children.list.length;
    const hide = (): void => this.#setHidden(true);
    this.#padPeek = hide;
    // The newest beat is left out of the log only where the words above already say it (#1342).
    const said = content.lines.includes(reveal.current?.text ?? "") || railBodyTells(happening, reveal.current);
    const log = phaseLogOf(reveal.steps, said ? (reveal.current?.text ?? "") : null, this.#endOfTurnText(game, viewer));
    const motion = this.#lastMotion;
    const card =
      content.card === null
        ? null
        : {
            instanceId: content.card,
            ...(flipping && content.card === shownCard && flipping.elapsedMs === null ? { facedown: true } : {}),
            ...(flipping && content.card === shownCard && flipping.elapsedMs !== null
              ? { turningMs: this.#flipMs() - flipping.elapsedMs }
              : {}),
            ...(enemyFace && content.card === activation?.enemyInstanceId ? { face: enemyFace } : {}),
          };
    // Skip takes the place of the button just pressed: the second tap of a quick two must not close the phase.
    const asked = choices.length > 0 || Boolean(primary || second) || Boolean(game.pendingChoice);
    this.#footSkipSince = footSkipSince(this.#footSkipSince, asked, this.time.now);
    const stops = drawStepPanel(this, layout, {
      game,
      viewerId: seat,
      round: this.#walkthrough.round,
      steps: reveal.steps,
      headline: content.headline,
      lines: content.lines,
      sum: content.sum,
      sumNeedsLine: content.sumNeedsLine,
      more: content.more,
      attack: content.attack,
      offer: content.offer,
      card,
      boosts: content.body === "happening" ? boosts : [],
      countedBoostId,
      strip: revealing ? strip : null,
      log,
      boostNotes: content.body === "happening" ? boostNotesOf(game, activation, boosts) : [],
      boostLine: activation ? boostNames(activation, game) : null,
      boxTitle: content.boxTitle,
      seat: content.seat,
      choices,
      primary,
      second,
      waiting: content.waiting,
      sentences: content.sentences,
      auto: { on: this.#autoAdvance() !== "off", onToggle: this.#following() ? null : () => this.#toggleAutoAdvance() },
      onSkip: () => this.#skip(),
      onFootSkip: () => {
        if (footSkipAnswers(this.#footSkipSince, this.time.now)) this.#skip();
      },
      onHide: hide,
      hideLabel: t("villain.steps.hide"),
      onLog: this.#logLocked() ? null : () => this.#pressLog(),
      onAgain: motion ? () => this.#boardScene()?.landVillainMotion(motion) : null,
      ...(details ? { details } : {}),
      menu: { open: this.#dockMenu, onToggle: () => this.#toggleDockMenu() },
      onInspect: (instanceId) => this.scene.launch(SCENES.inspect, { instanceId }),
      buttons: this.#buttons,
      hint: (button, ids, ground, primaryHint, enabled) =>
        this.#hintButton(button, ids, ground ?? "ink", primaryHint ?? null, enabled ?? true, true),
      hintSecondary: (button, stop) => this.#hintSecondary(button, stop, true, ground),
    });
    if (details && (stops.has(details.key) || layout.menu.width > 0)) this.#padExpand = details.onPress;
    choices.forEach((entry, index) => {
      const rect = layout.choices[index];
      if (!rect || !choice) return;
      const optionId = entry.key.slice(entry.key.indexOf(":") + 1);
      const slot = choice.options.findIndex((o) => o.optionId === optionId);
      // Beside the table the glyph rides the button's top edge; the dock has only 4 px of gap above it, but on a button
      // too narrow for its words and a glyph side by side it rides the edge there too.
      const onEdge = shape === "side" || rect.width < 220;
      if (slot >= 0) this.#registerPick(slot, rect, entry.onPress, onEdge ? rect.y : rect.y + 5, ground);
    });
    this.#route?.set(
      [
        "flip",
        "next",
        "start",
        "answer",
        ...choices.map((entry) => entry.key),
        "confirm",
        ...(inline?.map((entry) => `interrupt:${entry.optionId}`) ?? []),
        "resolve",
        "nevermind",
        "offer",
        "card",
        "expand",
        "again",
        "menu",
        "toggle",
        "skip",
        "hide",
        "log",
      ].filter((key, index, all) => all.indexOf(key) === index),
      stops,
    );
    // No press brought the question up, so a ring would otherwise be gone, or still on Skip.
    if (newDefend && choices[0] && !this.#heldChoice() && (this.#byKeys || inputDevice().mode === "pad"))
      this.#route?.focusKey(choices[0].key);
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug = {
        continueRect: () => null,
        skipRect: () => stops.get("skip")?.rect ?? null,
        hideRect: () => stops.get("hide")?.rect ?? null,
        peekRect: () => null,
        panelRect: () => panel,
        presentation: () => this.#presentation,
        useRect: () => (inline && primary ? (stops.get(primary.key)?.rect ?? null) : null),
        nextRect: () => stops.get("next")?.rect ?? null,
        heldBoostId: () => heldBoost,
        logTexts: () => log.flatMap((group) => group.lines),
        flipRect: () => stops.get("flip")?.rect ?? null,
        resolveRect: () => stops.get("resolve")?.rect ?? null,
        startRect: () => stops.get("start")?.rect ?? null,
        answerRect: () => stops.get("answer")?.rect ?? null,
        nevermindRect: () => stops.get("nevermind")?.rect ?? null,
        confirmRect: () => (defend || choosing ? (stops.get("confirm")?.rect ?? null) : null),
        expandRect: () => stops.get("expand")?.rect ?? null,
        defendOptionRect: (optionId: string) => stops.get(`option:${optionId}`)?.rect ?? null,
        defendOptionIds: () => defend?.options.map((option) => option.optionId) ?? [],
        chooseOneIds: () => choosing?.options.map((option) => option.optionId) ?? [],
      };
    }
    const objects = this.children.list.slice(panelsFrom);
    this.#motion.enter(this, { scrim: [], panels: [] });
    this.#slideStartedAt ??= this.time.now;
    const { width, height } = this.scale.gameSize;
    const viewport: Rect = { x: 0, y: 0, width, height };
    const edge = villainSlideEdge(formFactorFor(width, height), { kind, panel, viewport });
    this.#dockEdge = edge;
    slideIn(this, objects, slideOffset(edge, panel, viewport), this.time.now - this.#slideStartedAt);

    // The same answers where the cards are: who can defend, which enemy goes first, the card in hand that answers.
    const stamp = content.offer?.stamp ?? null;
    board.setVillainMarks(this.#tableMarks(game, choiceId, defend, ordering, inline, primary, stamp));
    return true;
  }

  /** What an interrupt is, where it comes from, the counters it holds, and its words with the ability on offer first. */
  #offerWords(
    game: GameState,
    option: InlineInterruptOption,
    seat: PlayerId,
  ): { readonly tags: readonly string[]; readonly rulesText: string } {
    const face = abilityFaceOf(game, option.instanceId, option.abilityId);
    const model = inspectModel(game, option.instanceId, null, seat, gameDeps(), { face });
    const trigger = option.abilityId ? gameDeps().abilities[option.abilityId]?.trigger : undefined;
    const counters = inPlayCounterNote(game, option.instanceId);
    return {
      tags: [...interruptTagWords(game, option, model), ...(counters ? [tileCounterNote(counters)] : [])],
      rulesText: trigger ? abilityFirst(model.rulesText, triggerLabel(trigger)) : model.rulesText,
    };
  }

  #tableMarks(
    game: GameState,
    choiceId: string,
    defend: DefendChoiceView | null,
    ordering: PendingChoice | null,
    inline: readonly InlineInterruptOption[] | null,
    primary: StepPanelAnswer | null,
    /** What the one card on offer prevents, said on it in the hand too. */
    stamp: string | null,
  ): readonly VillainCardMark[] {
    if (defend)
      return defend.options.flatMap((entry) =>
        entry.defenderInstanceId === null
          ? []
          : [
              {
                instanceId: entry.defenderInstanceId,
                label: defendMarkWords(entry),
                selected: this.#defendPick?.optionId === entry.optionId && this.#defendPick.choiceId === choiceId,
                onPress: () => this.#pickDefender(choiceId, entry.optionId),
              },
            ],
      );
    if (ordering) {
      const ids = this.#sheetPick?.choiceId === choiceId ? this.#sheetPick.ids : [];
      return ordering.options.flatMap((option) => {
        if (option.ref.kind !== "card") return [];
        const at = ids.indexOf(option.optionId);
        return [
          {
            instanceId: option.ref.instanceId,
            label: at >= 0 ? String(at + 1) : t("villain.steps.tapToOrder"),
            selected: at >= 0,
            onPress: () => this.#tapPick(choiceId, option.optionId, ordering.maxSelections),
          },
        ];
      });
    }
    // One answer only, and never one that would leave a cost unpaid. A first press arms it and a second uses it: the
    // card is also how it is read, and one tap must not spend it.
    const [only] = inline ?? [];
    if (!only || inline!.length !== 1 || !primary || this.#costWarning(game) !== null) return [];
    const armed = this.#armed?.choiceId === choiceId && this.#armed.optionId === only.optionId;
    return [
      {
        instanceId: only.instanceId,
        // What it prevents comes first, for a card with room for one line; armed, what the next press does.
        label: (armed ? [t("villain.steps.tapAgain", { action: primary.label }), stamp] : [stamp, primary.label])
          .filter(Boolean)
          .join("\n"),
        selected: armed,
        onPress: () => {
          if (armed) return primary.onPress();
          this.#armed = { choiceId, optionId: only.optionId };
          this.#draw();
        },
      },
    ];
  }

  /** Which step of the phase the rail is on: the one holding the last beat shown. */
  #stepAt(revealed: number): number {
    let beats = 0;
    const index = this.#walkthrough.steps.findIndex((step) => (beats += step.beats.length) >= revealed);
    return index === -1 ? this.#walkthrough.steps.length - 1 : index;
  }

  /** The short dock opened over more of the table to hold what it cut, or closed again. */
  #toggleDock(): void {
    this.#dockOpen = !this.#dockOpen;
    this.#draw();
  }

  #toggleDockMenu(): void {
    this.#dockMenu = !this.#dockMenu;
    this.#draw();
  }

  /** "Happening now" on the rail: the activation (the live one while paused, so the window never names a stale beat), else the latest narration. */
  #happeningBody(reveal: Reveal, game: GameState, viewer: PlayerId | null, paused: boolean): RailBody {
    const change = paused ? undefined : reveal.current?.activeChange;
    if (change) {
      const wording = activeVillainWording(change, game);
      return {
        kind: "happening",
        enemyInstanceId: change.to,
        headline: wording.headline,
        text: wording.detail,
        boostLine: null,
      };
    }
    const activation = paused ? this.#walkthrough.activation : (reveal.current?.activation ?? null);
    if (!activation) {
      return {
        kind: "happening",
        enemyInstanceId: null,
        headline: reveal.current?.text ?? (reveal.total === 0 ? t("villainPhase.starting") : ""),
        text: "",
        boostLine: null,
      };
    }
    const breakdown = breakdownLineOf(activation, game);
    const totalFirst = breakdownTotalFirstOf(activation, game);
    const defender = defenderLineOf(game, activation);
    const hiddenFace = activationHiddenFace(activation);
    // While a window on one boost card is open, that card: the one being counted (Chaos Control, Scarlet Witch's Crest;
    // issue #172) or the one being turned up (Preemptive Strike; issue #253).
    const counted = paused ? (this.#shownPause()?.countedBoost ?? null) : null;
    return {
      kind: "happening",
      enemyInstanceId: activation.enemyInstanceId,
      ...(hiddenFace ? { enemyFace: hiddenFace } : {}),
      headline: activationHeadline(activation, game, viewer),
      text: [breakdown ?? (paused ? "" : (reveal.current?.text ?? "")), defender ?? ""].filter(Boolean).join(" "),
      ...(totalFirst ? { cutText: [totalFirst, defender ?? ""].filter(Boolean).join(" ") } : {}),
      boostLine: activationBoostLineOf(activation, counted, game),
      boosts: activation.boosts.map((boost) => boost.instanceId),
      countedBoostId: counted?.instanceId ?? null,
    };
  }

  /** The encounter cards of this phase as far as the screen has shown them; null before any was dealt. */
  #encounterStrip(reveal: Reveal, game: GameState, viewer: PlayerId | null): EncounterStrip | null {
    const encounter = this.#walkthrough.encounter;
    if (encounter.dealt.length === 0 && encounter.revealed.length === 0) return null;
    const shown = reveal.steps.flatMap((step) => step.beats.map((beat) => beat.encounterInstanceId ?? null));
    // The card waiting to be flipped (or turning) keeps its name off the strip until it is up.
    const facedown = this.#flipState()?.card ?? null;
    return encounterStripOf(
      encounter,
      shown,
      viewer,
      (instanceId) => (instanceId === facedown ? t("villainPhase.facedown") : cardName(game, instanceId)),
      (playerId) => shortSeatName(game, playerId, viewer),
    );
  }

  /**
   * Peeking at the table (P3): the board and its tabs are the player's; the phase keeps a compact one-line banner over
   * the table, at the bottom of `area` unless the player moved it (#329), with what it waits on, MOVE and BACK, and,
   * when the decision is the player's own, its two answers in the action bar's place.
   */
  #drawPeek(footer: Rect, area: Rect, reveal: Reveal, game: GameState, viewer: PlayerId | null): void {
    this.#presentation = "peek";
    const { store } = appSession();
    // A multi-seat game: one button per seat switches whose side of the table shows, hand and all (`view/seat-peek.ts`).
    const home = store.state.perspectiveId;
    const seats = seatPeekChips(game, store.state.peekSeat ?? home, home, (id) => shortSeatName(game, id, null));
    const layout = peekBannerLayout(area, peekEdge(), footer.width < 600, 720, seats.length);
    const pause = this.#shownPause();
    const inline = this.#ownInterrupt(game);
    const peekStrip = this.#encounterStrip(reveal, game, viewer);
    const gate = this.#gate(game, viewer, peekStrip?.current ?? this.#walkthrough.activation?.enemyInstanceId ?? null);
    addPressShield(this, layout.banner);
    this.#boardScene()?.setVillainPeekBanner(layout.banner);
    if (inline || gate) addPressShield(this, footer);
    const panelsFrom = this.children.list.length;
    const stops = new Map<string, FocusStop>();

    const g = this.add.graphics();
    g.fillStyle(surface.ink.hex, 1).fillRect(
      layout.banner.x,
      layout.banner.y,
      layout.banner.width,
      layout.banner.height,
    );
    g.lineStyle(border.object, signal.caution.hex, 1);
    g.strokeRect(layout.banner.x, layout.banner.y, layout.banner.width, layout.banner.height);

    const strip = this.#encounterStrip(reveal, game, viewer);
    const active = reveal.steps.find((step) => step.revealStatus === "active");
    const position = active?.kind === "revealEncounterCards" && strip?.position ? strip.position : null;
    // What the phase waits on (the revealed card or the attacking enemy) and the card the player would answer with.
    const subject =
      position && strip?.current ? strip.current : (this.#walkthrough.activation?.enemyInstanceId ?? null);
    const option = inline?.[0] ?? null;
    const line =
      gate?.kind === "start"
        ? t("villainPhase.peekStart")
        : gate?.kind === "decision"
          ? gate.title
          : inline
            ? t("villainPhase.peekAnswer", { name: subject ? cardName(game, subject) : t("villainPhase.peekSubject") })
            : (reveal.current?.text ?? t("villainPhase.peekRunning"));
    // Up to two short lines (#329): the step and the question, then MOVE and BACK. The card itself is on the table.
    const step = active ? t("villainPhase.peekStep", { step: active.number }) : t("villainPhase.name");
    const main = this.add
      .text(
        layout.text.x,
        layout.text.y + layout.text.height / 2,
        `${step}: ${option ? `${line} (${abilityName(game, option)})` : line}`,
        textStyle({ ...typeRole.rowTitle, size: 14 }, surface.paper.hex),
      )
      .setOrigin(0, 0.5);
    fitWrapped(main, layout.text.width, 2, 14);

    const back = (): void => this.#setPeeking(false);
    const move = (): void => {
      flipPeekEdge();
      this.#draw();
    };
    const backButton = new McButton(this, {
      kind: "secondary",
      label: t("villainPhase.back"),
      type: typeRole.label,
      rect: layout.back,
      onClick: back,
    });
    this.#buttons.push(
      new McButton(this, {
        kind: "onInk",
        label: peekMoveLabel(layout.edge),
        type: typeRole.label,
        rect: layout.move,
        onClick: move,
      }),
      backButton,
    );
    // View is the same toggle that opened the peek: it goes back, and Back wears its glyph.
    this.#padPeek = back;
    this.#hintButton(backButton, ["peek"], "ink");
    stops.set("move", { rect: layout.move, activate: move });
    stops.set("back", { rect: layout.back, activate: back });
    seats.forEach((seat, index) => {
      const rect = layout.seats[index];
      if (!rect) return;
      const look = (): void => {
        store.peekAtSeat(seat.playerId);
      };
      this.#buttons.push(
        new McButton(this, {
          kind: "onInk",
          label: seatPeekLabel(seat),
          type: typeRole.label,
          rect,
          selected: seat.viewing,
          onClick: look,
        }),
      );
      stops.set(`seat:${seat.playerId}`, { rect, activate: look });
      // LB + a face button by seat order, unless an inline answer's own combo already holds that slot.
      if (seat.slot !== null && !this.#pickTaps.has(seat.slot)) this.#registerPick(seat.slot, rect, look);
    });

    if (gate) {
      const rect: Rect = {
        x: footer.x + 8,
        y: footer.y + 6,
        width: footer.width - 16,
        height: Math.max(hit.target, footer.height - 12),
      };
      const ground = this.add.graphics();
      ground.fillStyle(surface.ink.hex, 1).fillRect(footer.x, footer.y, footer.width, footer.height);
      // Nevermind takes the right share of the bar while End turn can still be taken back.
      const onNevermind = gate.kind === "start" ? gate.onNevermind : undefined;
      const backWidth = onNevermind ? Math.round((rect.width - 12) * 0.38) : 0;
      const goRect: Rect = onNevermind ? { ...rect, width: rect.width - backWidth - 12 } : rect;
      // A / Enter presses it with nothing focused, and its glyph says so (the docked rail's gate does the same).
      this.#pushHinted(
        ["activate"],
        "ink",
        gate.kind === "start" ? "start" : "answer",
        new McButton(this, {
          kind: "primary",
          label: t(gate.kind === "start" ? "villainPhase.start" : "villainPhase.answer"),
          type: { ...typeRole.barTitle, size: 22 },
          rect: goRect,
          tint: { fill: signal.caution.hex, ink: surface.ink.hex },
          onClick: gate.onPress,
        }),
      );
      stops.set(gate.kind === "start" ? "start" : "answer", { rect: goRect, activate: gate.onPress });
      if (onNevermind) {
        const backRect: Rect = { ...rect, x: rect.x + rect.width - backWidth, width: backWidth };
        this.#pushHinted(
          ["cancel"],
          "ink",
          null,
          new McButton(this, {
            kind: "onInk",
            label: nevermindLabel(),
            type: { ...typeRole.label, size: 12 },
            rect: backRect,
            wrap: true,
            onClick: onNevermind,
          }),
        );
        stops.set("nevermind", { rect: backRect, activate: onNevermind });
      }
    } else if (inline && pause) {
      const resolveWidth = Math.round((footer.width - 24) * 0.38);
      const height = Math.max(hit.target, footer.height - 12);
      drawInterruptAnswer(
        this,
        {
          use: { x: footer.x + 8, y: footer.y + 6, width: footer.width - 24 - resolveWidth, height },
          resolve: { x: footer.x + footer.width - 8 - resolveWidth, y: footer.y + 6, width: resolveWidth, height },
        },
        game,
        {
          options: inline,
          pause,
          ...this.#inlineAnswers(game, inline),
        },
        this.#buttons,
        stops,
        { thumb: true },
      );
    }

    this.#route?.set(
      [
        ...villainRailFocusOrder(inline?.map((o) => o.optionId) ?? []).filter(
          (key) => key !== "start" && key !== "answer",
        ),
        "start",
        "answer",
        "nevermind",
        "move",
        "back",
        ...seats.map((seat) => `seat:${seat.playerId}`),
      ],
      stops,
    );
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug = {
        continueRect: () => null,
        skipRect: () => null,
        backRect: () => layout.back,
        moveRect: () => layout.move,
        bannerRect: () => layout.banner,
        edge: () => layout.edge,
        presentation: () => this.#presentation,
        useRect: () => stops.get(`interrupt:${inline?.[0]?.optionId}`)?.rect ?? stops.get("confirm")?.rect ?? null,
        resolveRect: () => stops.get("resolve")?.rect ?? null,
        startRect: () => stops.get("start")?.rect ?? null,
        answerRect: () => stops.get("answer")?.rect ?? null,
        nevermindRect: () => stops.get("nevermind")?.rect ?? null,
      };
    }
    this.#motion.enter(this, { scrim: [], panels: this.children.list.slice(panelsFrom) });
  }

  /** A held decision's notice slides in from the panel's right edge the first time it is drawn, like a notification. */
  #slideNotice(objects: readonly Phaser.GameObjects.GameObject[], panel: Rect): void {
    const id = this.#heldChoiceId();
    if (id === null || !this.#started) return;
    const shownAt = this.#noticeShownAt.get(id) ?? this.time.now;
    this.#noticeShownAt.set(id, shownAt);
    slideIn(this, objects, { dx: panel.width, dy: 0 }, this.time.now - shownAt);
  }

  /**
   * The game log in the phase's panel (issue #550), or where the table has its own over a dock along the foot. It reads
   * what the table's log reads, and while that waits where the phase began, the beats the phase has shown follow it
   * (`logWithShownBeats`).
   */
  #drawLogView(kind: VillainDockKind, panel: Rect, formFactor: FormFactor): void {
    const board = this.#boardScene();
    if (!board) return;
    this.#presentation = kind;
    addPressShield(this, panel);
    const beats = board.logHeldBehindPhase()
      ? shownBeatsOf(
          revealOf(this.#walkthrough, this.#revealed).steps.flatMap((step) =>
            step.beats.map((beat) => ({
              step: step.number,
              text: beat.text,
              ...(beat.cards ? { cards: beat.cards } : {}),
            })),
          ),
          (this.#flipGate() ?? this.#flipTurning()) !== null,
        )
      : [];
    const back = (): void => this.toggleLog();
    // The tables of loose cards tell the phase in the rows of their own log.
    const table = board.looseCardsShown() ? { live: board.liveLog() } : null;
    this.#logPanel.draw(this, panel, logWithShownBeats(board.tableLog(), this.#walkthrough.round, beats, table?.live), {
      ...(table ? { table: { undo: new Map(), onUndo: () => undefined, phone: isSmallScreen(formFactor) } } : {}),
      type: logTypeFor(formFactor),
      closeLabel: t(board.looseCardsShown() ? "villain.steps.backToPhase" : "log.villainPhase"),
      onClose: back,
      glyphIds: this.#glyphsFit() ? ["cancel"] : null,
    });
    const backRect = this.#logPanel.closeRect();
    if (backRect)
      this.#route?.set(
        ["back"],
        new Map([
          [
            "back",
            {
              rect: backRect,
              activate: () => {
                const pressed = this.#logStepped ? this.#logPanel.pressCued() : this.#logPanel.jumpToLatest();
                if (!pressed) back();
              },
              // Up and down step the marked row (the new tables' log).
              steer: (way) =>
                (way === "up" || way === "down") && this.#stepLog(this.#logPanel.moveCueRow(way === "up" ? -1 : 1)),
            },
          ],
        ]),
      );
    // The controller drives this view's log, so the card name Inspect opens is marked while it is up.
    this.#logPanel.cueCards(true);
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug = {
        continueRect: () => null,
        skipRect: () => null,
        logBackRect: () => this.#logPanel.closeRect(),
        logView: () => this.#logView,
        presentation: () => this.#presentation,
      };
    }
  }

  /** The rail while hidden: a handle at the table's right edge that brings it back. */
  #drawHiddenHandle(width: number): void {
    this.#presentation = "hidden";
    const rect: Rect = { x: width - 16 - 220, y: 72, width: 220, height: hit.target };
    const show = (): void => this.#setHidden(false);
    const handle = new McButton(this, {
      kind: "onInk",
      label: t("log.villainPhase"),
      type: typeRole.label,
      rect,
      onClick: show,
    });
    this.#buttons.push(handle);
    // View brings the rail back, the same toggle that hid it.
    this.#padPeek = show;
    this.#hintButton(handle, ["peek"], "ink");
    this.#route?.set(["show"], new Map([["show", { rect, activate: show }]]));
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcVillainPhaseDebug?: unknown }).__mcVillainPhaseDebug = {
        continueRect: () => null,
        skipRect: () => null,
        showRect: () => rect,
        presentation: () => this.#presentation,
      };
    }
    this.#motion.enter(this, { scrim: [], panels: this.children.list.slice() });
  }

  /** Registers a button for cleanup and, where the layout has the room, gives it its key / pad glyph. */
  #pushHinted(ids: readonly ShortcutId[], ground: GlyphGround, primary: string | null, button: McButton): void {
    this.#buttons.push(button);
    this.#hintButton(button, ids, ground, primary);
  }

  /**
   * `primary` is the stop key when this is the screen's primary commit: Enter / A presses it while nothing is focused
   * (`FocusRoute`), so its glyph shows only while focus is null or on it (`view/primary-activation.ts`).
   */
  #hintButton(
    button: McButton,
    ids: readonly ShortcutId[],
    ground: GlyphGround,
    primary: string | null = null,
    enabled = true,
    onEdge = false,
  ): void {
    // Only a primary that can be pressed is what A and Start press: a greyed Confirm leaves them to the rest of the screen.
    if (primary !== null && enabled) this.#primaryStop = primary;
    if (!this.#glyphsFit()) return;
    this.#hints.button(
      button,
      ids,
      ground,
      primary === null
        ? { onEdge }
        : {
            onEdge,
            // A / Enter while it is what they would press; with a control focused A presses that, so a pad shows Start,
            // which presses the primary from anywhere (`FocusRoute#pressPrimary`).
            idsNow: (set) =>
              primaryGlyphShown(this.#route?.focused ?? null, primary, enabled)
                ? ids
                : enabled && (set === "pad" || this.#confirmKeyHere())
                  ? ["confirm"]
                  : null,
          },
    );
  }

  /**
   * A direct-pick combo (`view/pick-assign.ts`) for the option at `slot`, its glyph at the right end of `row`.
   * `centreY` puts it elsewhere than the row's middle, for a button whose words fill it.
   */
  #registerPick(slot: number, row: Rect, tap: () => void, centreY?: number, ground: GlyphGround = "ink"): void {
    if (slot < 0 || padPickBinding(slot) === null) return;
    this.#pickTaps.set(slot, tap);
    this.#hints.custom(
      (set, snapshot, _layer, held) =>
        set === "pad" ? pickGlyphSpecs(slot, snapshot.state, snapshot.settings, held) : null,
      18,
      ({ width, height }) => ({
        x: row.x + row.width - width - 2,
        y: centreY ?? row.y + Math.max(row.height, height) / 2,
      }),
      { ground },
    );
  }

  /**
   * The panel's second answer (Let it resolve, Full log): X on a pad, G on the keyboard (the `guide` shortcut, which this
   * screen has no other use for). It presses `stop` wherever focus is.
   */
  #hintSecondary(button: McButton, stop: string, onEdge = false, ground: GlyphGround = "ink"): void {
    this.#secondaryStop = stop;
    if (!this.#glyphsFit()) return;
    this.#hints.button(button, ["guide"], ground, { onEdge });
  }

  /** Returns true when the phase is over and Continue is showing. */
  #drawFooter(rect: Rect, reveal: Reveal): boolean {
    const done = this.#walkthrough.complete && reveal.caughtUp;
    const paused = this.#shownPause() !== null;

    if (done) {
      this.#pushHinted(
        ["activate"],
        "ink",
        "continue",
        new McButton(this, {
          kind: "primary",
          label: t("villainPhase.continue"),
          type: typeRole.barTitle,
          rect,
          onClick: () => this.#close(),
        }),
      );
      return true;
    }

    label(
      this,
      rect.x,
      rect.y + rect.height / 2 - 6,
      t(paused ? "villainPhase.waitingAbove" : "villainPhase.advancing"),
      typeRole.label,
      surface.paper.hex,
      ink.meta,
    );
    return false;
  }
}

function stepChipColors(status: StepStatus): { fill: number; textColor: number; textAlpha: number } {
  switch (status) {
    case "done":
      return { fill: signal.heal.hex, textColor: surface.paper.hex, textAlpha: 1 };
    case "active":
      return { fill: accent.heroRed.hex, textColor: surface.paper.hex, textAlpha: 1 };
    default:
      return { fill: surface.ink.hex, textColor: surface.paper.hex, textAlpha: ink.disabled };
  }
}
