/**
 * The Board's interaction controller: target-select mode, payment mode, and
 * the one route every command takes to the store.
 *
 * It decides nothing the engine owns — every target, price and legality check
 * it acts on came from `legalActions` or `paymentFor` — and it draws nothing:
 * whenever the selection changes it asks the scene to redraw.
 */

import { ATTACK_REFUSED_MESSAGE, attackRefusalWording } from "../../view/attack-bar.js";
import { thwartRefusedClause } from "../../view/thwart-bar.js";
import type { PlayGroup } from "../../view/play-sheet.js";
import { gameDeps } from "../../content/game-deps.js";
import type { AbilityId } from "@mc/content";
import type {
  Command,
  CostChoices,
  CostSelection,
  GameState,
  InstanceId,
  LegalAction,
  LegalActions,
  PendingChoice,
  PlayerId,
} from "@mc/engine";
import { paymentFor, tryPayment } from "@mc/engine";
import { appSession } from "../../session.js";
import { abilityLabelOf, abilityShortLabelOf } from "../../view/ability-label.js";
import { pagedOffset } from "../../view/pick-assign.js";
import {
  attackSourceLabel,
  powerStatSuffix,
  powerCancelled,
  powerEntries,
  powerSources,
  type PowerKind,
  type PowerSource,
} from "../../view/attacker-choice.js";
import {
  eventAbilityOptions,
  needsEventAbilityChoice,
  type EventAbilityOption,
} from "../../view/event-ability-choice.js";
import { sourceCardPanelFor, type ChoiceSourcePanel } from "../../view/choice-source-panel.js";
import { cardUseOptions, handUseOptions, useWordsOf, type HandUseOption } from "../../view/hand-use-choice.js";
import {
  formEntries,
  formSources,
  needsFormChoice,
  paymentSubjectWords,
  type FormSource,
} from "../../view/change-form-choice.js";
import type { BoardModel } from "../../view/board-model.js";
import {
  costChoicePromptFor,
  costCountValues,
  counterTypesPromptFor,
  mergedCostSelection,
  stepperMove,
  stepperStart,
  withCounterTypes,
  type CostChoicePrompt,
} from "../../view/cost-choice-model.js";
import type { CostReductionOption } from "../../view/cost-reduction-model.js";
import {
  beginDiscardChoice,
  discardChoiceView as buildDiscardChoiceView,
  toggleDiscardChoice,
  type DiscardChoiceView,
} from "../../view/discard-choice-model.js";
import { beginDividePower, divideCommand, dividePanelOf, tapDivideTarget } from "../../view/divide-power.js";
import { abilityDrags, abilityDragStartOf, droppedUses, type AbilityTable } from "../../view/ability-aim.js";
import { dragStartOf, hasBasicPower, type DragStart } from "../../view/drag-aim.js";
import type { KnownAnswer } from "../../view/table-answer.js";
import { playablePull, refusedPull, usablePull, type HandPull } from "../../view/hand-drag.js";
import { endTurnConfirmOf } from "../../view/end-turn-confirm.js";
import { exhaustBeforeDefenseOf } from "../../view/exhaust-before-defense.js";
import { guardAttackWarningOf } from "../../view/guard-attack-warning.js";
import { statusCancelWarningOf } from "../../view/status-cancel-warning.js";
import { smallHandSizeConfirmOf } from "../../view/hand-size-note.js";
import {
  advanceInPlayCostChoice,
  beginInPlayCostChoice,
  costChoicesOf,
  inPlayCostChoiceView,
  inPlayCostPendingChoice,
  isLastSlot,
  offeredNow,
  slotAnswered,
  toggleInPlayPick,
  withSlotPicks,
  type InPlayCostChoiceView,
} from "../../view/in-play-cost-choice.js";
import { inPlayCostPanelOf, seatOptionsOf, seatPanelOf } from "../../view/pick-panels.js";
import {
  BUTTON_ONLY_SELECTIONS,
  focusOrder,
  withBarStops,
  type FocusTarget,
  type MissionCardButton,
} from "../../view/focus.js";
import { roomCheatsOf, roomUndoOffOf, seatUndoReason, undoOffReason } from "../../view/room-strict.js";
import { seatUndoPolicyOf } from "../../view/room-ask-policy.js";
import { handoverTakebackOf } from "../../view/end-turn-takeback.js";
import { askHost, roomState } from "../../platform/room.js";
import { activeSeat } from "../../platform/seat-play.js";
import { bindUndo } from "../../view/undo-binding.js";
import { seatOfPlayerIn } from "../../live/room-state.js";
import { seatContext, seatNoRewind } from "../../view/seat-context.js";
import { t, tPlural, type MessageKey } from "../../i18n/translate.js";
import {
  undoOf,
  undoStepsOf,
  undoTargetsOf,
  undoneSummary,
  UNDO_REASONS,
  type UndoOffer,
  type UndoRules,
} from "../../view/undo.js";

/**
 * Undo reaches past the turn, a draw, a reveal or a random pick (issue #791, the owner 2026-11-17) unless Settings ▸
 * "Undo past your turn" is Off. On Warn (the default) the player acknowledges first that the game will then stop
 * counting toward stats and achievements; on Allow it goes without asking, and the game is marked all the same.
 */
const undoRules = (): UndoRules => ({
  pastReveals: roomCheatsOf(appSession().settings, appSession().store.state.config).undoPastTurn !== "off",
});

import {
  abilityActionsFor,
  legalEntriesOf,
  type BasicAction,
  type Highlights,
  type UsableAbilityAction,
  hasOffTurnAction,
  basicReasonWording,
} from "../../view/highlights.js";
import { readyEntries } from "../../view/pending-targets.js";
import { seatIdentityName } from "../../view/names.js";
import { cardName } from "../../view/names-shown.js";
import type { IllegalReason } from "../../view/highlights.js";
import { thwartStatOptions, type ThwartStatOption } from "../../view/thwart-stat-choice.js";
import {
  allianceHelpersOf,
  beginPayment,
  cardTapOption,
  sourceCardsOf,
  paymentView,
  handRowSources,
  offerPick,
  setPaymentX,
  severalWaysCards,
  toggleCostReduction,
  togglePayment,
  type PaymentState,
  type PaymentView,
} from "../../view/payment-model.js";
import type { PaymentVerdict } from "../../view/payment-verdict.js";
import {
  targetingPanelOf,
  playRefusalWords,
  targetOrderOf,
  type TargetingPanel,
  type TargetingSource,
} from "../../view/targeting-panel.js";
import { hintsFor, type Hint, type HintTrigger } from "../../view/guide-hints.js";
import { guidePrefs } from "../../guide/guide-store.js";
import { GuideGateHolder, type GuideGate } from "./guide-gate.js";
import {
  BASIC_TO_KIND,
  basicKindOf,
  retarget,
  targetingSourceOf,
  type BoxWarning,
  type Selection,
} from "./selection.js";
import {
  costPickSlot,
  needsPlayAim,
  paymentAimOf,
  playAimPrompt,
  searchedDecisionOf,
  searchedPickFor,
  type SearchedDecision,
  type SearchedPickView,
} from "../../view/play-aim.js";
import { actionAbilityCost } from "../../view/cost-choice-model.js";
import { narrowedByCombos, narrowedHelpPrompt, soleNarrowedTarget } from "../../view/cost-combos.js";
import { refusedAbilityLine } from "../../view/ability-refusal.js";
import { formLockedAbility, formLockedLine } from "../../view/form-locked-ability.js";
import {
  consentHelpersOf,
  costHelpPromptsFor,
  costPartDid,
  withCostHelpAnswers,
  withEntryPayers,
  type CostHelpPrompt,
} from "../../view/cost-help-model.js";
import {
  paymentIntoOf,
  playDestinationChoice,
  playInto,
  type PlayDestinationChoice,
  type PlayDestinationOption,
} from "../../view/play-destination.js";

const optionalSelection = (selection: CostSelection | undefined): { readonly costSelection?: CostSelection } =>
  selection ? { costSelection: selection } : {};

/** The scenario play area a hand play is aimed at (`playCard.into`), or undefined for the player's own area. */
const intoOf = (entry: LegalAction): string | undefined =>
  entry.example.type === "playCard" ? entry.example.into?.scenarioPlayArea : undefined;

/** What the controller reads from, and asks of, the scene that owns it. */
export interface BoardControllerHost {
  model(): BoardModel | null;
  /** The ally the basic powers' block is named for on this draw (`BoardFrame.powersAlly`). */
  powersAlly?(): InstanceId | null;
  /** What A on this idle card does instead of opening Inspect on this draw, if anything (`BoardFrame.cardActivate`). */
  cardActivate?(instanceId: InstanceId): (() => void) | undefined;
  marks(): Highlights | null;
  /** Whether the last draw was for a phone or a portrait tablet (`BoardLayout.smallScreen`). */
  smallScreen(): boolean;
  redraw(): void;
  inspect(id: InstanceId): void;
  /** A tapped card in play asks how to use it in the table's yellow box, not on its own screen (loose cards, no lesson). */
  usesCardsInBox?(): boolean;
  /** A press on a hand card the engine says cannot be played, with its reason. */
  refused?(instanceId: InstanceId, reason: IllegalReason): void;
  /** The board's own words for why a hand card cannot be played; the engine's message without it. */
  refusalWords?(id: InstanceId, reason: IllegalReason): string;
  /**
   * Asks "End your turn? You can still: …" (Settings ▸ "Confirm before ending turn",
   * `view/end-turn-confirm.ts`), and calls `onConfirm` only if the player says End turn.
   */
  /** `title` replaces "End your turn?" (the small-hand-size confirm asks "Are you sure?"). */
  confirmEndTurn(sentence: string, onConfirm: () => void, title?: string): void;
  /**
   * Warns that this game will stop counting toward stats and achievements (issue #791: an Undo past a draw, reveal or
   * random pick) and calls `onConfirm` only if the player acknowledges it.
   */
  confirmAdjustGame?(sentence: string, confirmLabel: string, onConfirm: () => void, onCancel: () => void): void;
  /**
   * Asks "Exhaust <hero>?" before a hero-phase action that would exhaust a hero who still has to defend
   * (`view/exhaust-before-defense.ts`); `onCancel` runs when the player backs out. Absent: the action goes out.
   */
  confirmExhaust?(
    title: string,
    sentence: string,
    confirmLabel: string,
    onConfirm: () => void,
    onCancel: (unanswered?: boolean) => void,
  ): void;
  /** True while a guide step is active: `confirmExhaust` then auto-confirms, so the guard warning stays out of it. */
  guideStepActive?(): boolean;
  /**
   * Guided mode's "Hold on!" safety net (`docs/guided-mode.md` §4 G9b, `scenes/hold-on.ts`): shown instead of
   * sending the command `hint` was raised against. Calls exactly one of `onSafe`/`onAnyway` if the player picks
   * that action, or neither on Escape/an outside click — the player just returns to their turn with nothing sent.
   */
  holdOn(hint: Hint, actions: { onSafe: () => void; onAnyway: () => void }): void;
  /**
   * True while something over the board owns input (Pause, Inspect, a decision sheet, a room sheet): an Attack or
   * Thwart press kept while its targets load is dropped rather than going ahead behind it (#1365).
   */
  inputBlocked?(): boolean;
  /** The Team-Up pairs whose ring is on the table now (each a stop at the end of the idle focus route), and what Enter on one does. */
  teamUpKeys?(): readonly string[];
  /** True when the card has a tile or chip on screen right now (it has a focus rect). */
  hasTile?(id: InstanceId): boolean;
  /** False when the last draw put no button up for this basic action (a table that draws only this form's powers). */
  basicDrawn?(action: BasicAction): boolean;
  /** Every card on the table in reading order (`view/board-zones.ts#tableCardsOf`): idle stops a pad can inspect. */
  tableCards?(): readonly InstanceId[];
  openTeamUp?(pairKey: string): void;
  /** How many mode-bar buttons the last draw made focus stops, and whether the bar has a Cancel; pressing one. */
  barStops?(): { readonly count: number; readonly cancel: boolean };
  pressBarStop?(index: number): void;
  /** True for a card of the hand a question's box has spread over. */
  underPromptBox?(id: InstanceId): boolean;
  /** True while the top bar's music note is drawn (a stop at the end of the idle route), and what Enter on it does. */
  hasMusicStop?(): boolean;
  openMusic?(): void;
  /** True while a story line is drawn (#1681), and what Enter on it does. */
  hasStoryStop?(): boolean;
  pressStory?(): void;
  /** True while that line's rule note is drawn, and what Enter on it does: the Mission guide. */
  hasStoryGuideStop?(): boolean;
  openStoryGuide?(): void;
  /** The mission card's buttons while it is open (#1681), and what Enter on one does. */
  missionCardStops?(): readonly MissionCardButton[];
  pressMissionCard?(button: MissionCardButton): void;
  /** True while the top bar's dark mode button is drawn (a stop before the note), and what Enter on it does (#735). */
  hasThemeStop?(): boolean;
  /** True while the top bar's Table view button is drawn, and what Enter on it does. */
  hasTableViewStop?(): boolean;
  openTableView?(): void;
  /**
   * True while the top bar's watch eye is drawn (a stop before the Table view button, or the dark mode one without
   * it), and what Enter on it does (#876).
   */
  hasWatchStop?(): boolean;
  /** The play area's group headings as drawn (a table of loose cards). */
  playGroupStops?(): readonly PlayGroup[];
  pressPlayGroup?(group: PlayGroup): void;
  /** True while the play area draws its Sort button (#1584), and what Enter on it does. */
  hasPlayAreaSortStop?(): boolean;
  /** The identity whose "+N" is drawn, or null. */
  identityNotesStop?(): InstanceId | null;
  openIdentityNotes?(id: InstanceId): void;
  stepPlayAreaOrder?(): void;
  /** True while an empty play area draws the × beside its text, and what Enter on it does. */
  hasPlayAreaHintStop?(): boolean;
  hidePlayAreaHint?(): void;
  /** True while the hand draws its Sort button (#1584), and what Enter on it does. */
  hasHandSortStop?(): boolean;
  stepHandOrder?(): void;
  /** How many buttons the room prompt under the top bar draws (#881), and what Enter on the `index`th does. */
  promptStops?(): number;
  pressPrompt?(index: number): void;
  shareWatchLink?(): void;
  toggleTheme?(): void;
  /** True while your discard pile has a card to open (a stop after the hand), and what Enter on it does. */
  hasDiscardStop?(): boolean;
  openDiscard?(): void;
  /** True while the encounter deck's top card can be read on this device, and what Enter on the deck does. */
  hasEncounterDeckStop?(): boolean;
  openEncounterTop?(): void;
  hasVictoryDisplayStop?(): boolean;
  openVictoryDisplay?(): void;
  /** The scenario areas (The Collection) with a pile drawn, by name. */
  scenarioAreaStops?(): readonly string[];
  stripStops?(): readonly string[];
  /** The full target panel covers the table, so nothing on it under the panel is a stop. */
  targetPanelUp?(): boolean;
  pressStrip?(key: string): void;
  openScenarioArea?(name: string): void;
}

/** What the "Who attacks?" bar shows: every character that could make the power, in the engine's order. */
export interface SourceChoiceView {
  readonly power: PowerKind;
  readonly sources: readonly PowerSource[];
}

/** What the "Which form?" bar shows: Spectrum's energy/density/mass, Ant-Man/Wasp's Giant form (`view/change-form-choice.js`). */
export interface FormChoiceView {
  readonly sources: readonly FormSource[];
}

/** What the "Which ability?" bar shows: the usable Action abilities of the event being played, in the engine's order. */
export interface AbilityChoiceView {
  readonly subject: string;
  readonly options: readonly EventAbilityOption[];
}

/** What the "Which one?" bar shows for a hand card with an Action that works from the hand: play it, or that Action. */
export interface HandUseChoiceView {
  readonly subject: string;
  /** The card in play asked about, pictured in the box with its ability's words; null for a hand card. */
  readonly card: ChoiceSourcePanel | null;
  /** The printed words of each ability there is to use, numbered as its answer where there are several. */
  readonly words: readonly string[];
  readonly options: readonly HandUseOption[];
}

/** What the "Thwart with?" bar shows: who is thwarting, and THW or ATK (The Red House; `view/thwart-stat-choice.ts`). */
export interface ThwartStatChoiceView {
  readonly subject: string;
  readonly options: readonly ThwartStatOption[];
}

/** What the "Where?" bar shows: each place the ally may be played, with what it costs there. */
export type DestinationChoiceView = PlayDestinationChoice;

/** What the "Play it / Decline" bar shows: the free card waiting on a yes. */
export interface PlayConfirmationView {
  readonly subject: string;
}

/**
 * What the alliance-help bar shows (docs/phase7-wave4.md §4 Q10): one helper, asked in turn, to approve the
 * cards of theirs the current payment would spend. `remaining`/`total` are the bar's own "1 of 2" counter.
 */
export interface AllianceHelpView {
  readonly playerId: PlayerId;
  readonly heroName: string;
  readonly cardNames: readonly string[];
  /** The parts of the cost this helper is asked to pay ("the damage"); empty when only cards are used. */
  readonly partNames: readonly string[];
  readonly remaining: number;
  readonly total: number;
}

/**
 * The engine's example `playCard`, sent to `controllerId` instead of whichever
 * seat the example picked. The payer's own seat is spelled as no controller,
 * the way `legalActions` builds it.
 */
function withController(command: Command, controllerId: PlayerId | null): Command {
  if (command.type !== "playCard" || controllerId === null) return command;
  const { controllerId: _example, ...rest } = command;
  return controllerId === command.playerId ? rest : { ...rest, controllerId };
}

/**
 * The targeting panel's source (docs/phase4-screen-gaps.md §3 "W5"): "Photon Blast — deal 5 damage to an enemy" for
 * an ability, or the same shape for a basic action — who's doing it, and its printed stat — plus the card the
 * tablet inspector rail (L06) shows beside the target list. `abilityLabelOf` already carries a card's own name plus
 * its printed cost/label (`view/ability-label.ts`); a basic action has no card of its own, so this reads the
 * attacker's ATK or thwarter's THW as the picker does (`powerSources`), and the rail
 * shows that character's own card instead of a card that doesn't exist.
 *
 * Every `ActionRef` kind `BoardController` ever opens target-select mode for — `basicAttack`, `basicThwart`,
 * `useAbility` — names an instance, so this never falls back to a sourceless label in practice; the fallback exists
 * only so this stays total over `ActionRef` without a runtime throw if that ever changes.
 *
 * `divided`: for the divide picker, whose tiles say each target's additional damage.
 */
function sourceOf(state: GameState, action: LegalAction, divided = false): TargetingSource {
  const { action: ref } = action;
  if (ref.kind === "basicAttack") {
    return {
      label: attackSourceLabel(state, gameDeps(), action, divided),
      name: cardName(state, ref.instanceId),
      instanceId: ref.instanceId,
    };
  }
  if (ref.kind === "basicThwart") {
    return {
      label: t("thwartAmount.plain", {
        name: cardName(state, ref.instanceId),
        total: powerStat(state, action, "thwart").trim(),
      }),
      name: cardName(state, ref.instanceId),
      instanceId: ref.instanceId,
    };
  }
  if (ref.kind === "useAbility") {
    // An ability whose cost picks a card (Rogue's friend, the Setting for a Special cost) asks that pick by name.
    const picksForCost = costPickSlot(actionAbilityCost(state, gameDeps(), action.example.playerId, ref)) !== null;
    return {
      label: picksForCost
        ? playAimPrompt(state, gameDeps(), action)
        : abilityLabelOf(state, ref.instanceId, ref.abilityId, gameDeps()),
      name: cardName(state, ref.instanceId),
      instanceId: ref.instanceId,
    };
  }
  // A hand play asking which host or cost pick: the sheet names the card and what is being chosen ("Energy Transfer:
  // choose the character it attaches to"), not a bare "Choose a target" a player cannot tell from an attack's.
  const played = action.action;
  if (played.kind === "playCard") {
    return {
      label: playAimPrompt(state, gameDeps(), action),
      name: cardName(state, played.instanceId),
      instanceId: played.instanceId,
    };
  }
  const instanceId = "instanceId" in ref ? ref.instanceId : action.targets[0]!;
  return { label: t("choice.title.chooseTarget"), name: cardName(state, instanceId), instanceId };
}

/** " 2", or the assault wording (" 2 · ATK 3 vs assault"): the number the "who attacks?" picker showed. */
function powerStat(state: GameState, action: LegalAction, power: PowerKind): string {
  return ` ${powerStatSuffix(powerSources(state, [action], power, gameDeps())[0]!)}`;
}

/** One payment selection a verdict is for: these picks, by this payer, at this game version. */
interface PaymentKey {
  readonly payment: PaymentState;
  readonly playerId: PlayerId;
  readonly version: number;
  /** The state object too: a rewind and a new move can reach the same version with a different game. */
  readonly game: GameState | null;
}

const sameKey = (a: PaymentKey, b: PaymentKey): boolean =>
  a.payment === b.payment && a.playerId === b.playerId && a.version === b.version && a.game === b.game;

/** Two verdicts the bar draws alike: the same Pay readiness, reason and coverage. */
const sameReading = (a: PaymentVerdict, b: PaymentVerdict): boolean =>
  (a.command === null) === (b.command === null) && a.blockedBy === b.blockedBy && a.covered === b.covered;

/** How many verdicts Pay waits through (a reply for a version the game moved past asks again) before giving up. */
const JUDGE_RETRIES = 3;

/** How long a notice beside Undo stays, and the pause after an undo in which another is ignored. */
const UNDO_NOTICE_MS = 3500;
const UNDO_COOLDOWN_MS = 350;

/** How long a warning in the yellow box takes no yes, so a double press never answers it unread. */
export const WARNING_REST_MS = 300;

export class BoardController {
  readonly #host: BoardControllerHost;
  #held: Selection = { kind: "idle" };
  get #selection(): Selection {
    return this.#held;
  }
  /** Whatever takes a warning's place leaves it unanswered: what waited on the answer hears so. */
  set #selection(next: Selection) {
    const before = this.#held;
    this.#held = next;
    if (before.kind === "warned") before.warning.onCancel?.(true);
  }
  #undoHover = false;
  #undoFocus = false;
  /** Worded when it is drawn, so a change of language rewords a notice still up. */
  #undoNotice: (() => string) | null = null;
  #undoNoticeTimer: ReturnType<typeof setTimeout> | null = null;
  /** True while an undo's rewind is in flight; `#undoSettledAt` is when the last one finished. */
  #undoing = false;
  /** Guard minions the player has been warned about this game (`view/guard-attack-warning.ts`). */
  readonly #guardWarned = new Set<string>();
  #undoSettledAt = 0;
  /**
   * Set when the board is showing a replayed state rather than the live
   * session — the minimal safe seam S7 leaves for W4's "jump to a moment"
   * and W8's "watch the replay" (docs/phase4-screen-gaps.md §2), landed ahead
   * of either because wiring a replayed `GameState` through the rest of the
   * board (which reads the live session via `appSession()` in a dozen more
   * places — `hand.ts`, `action-bar.ts`, `motion.ts`, this file) turned out to
   * be a scene-sized job, not a seam; see the doc for what's still open.
   *
   * Every method here that would enter a target/payment/discard/controller-
   * choice mode, or dispatch a command, becomes a no-op while this is set —
   * regardless of what the live session's own `legalActions` say — so a
   * replay screen built on this controller can never act on, or even *look
   * like it could act on*, the game actually being played. `#dispatch` is
   * also guarded on its own, as the one choke point every mutating path
   * already funnels through, so the guarantee holds even if a future caller
   * reaches one of the other guards incorrectly.
   */
  #readOnly: boolean;
  /** The active lesson step's soft gate (§3.10, `guide-gate.ts`), or nothing outside one — see that module's own
   * doc comment, including the "two inert clicks lift it" and Escape-release behavior. Set by G5c's guide
   * controller; every input entry point below checks it the same way it already checks `#readOnly`. */
  readonly #guideGate = new GuideGateHolder();
  /**
   * The engine's verdict on the open payment's picks (issue #258), for one selection: the `PaymentState` (a new object
   * on every pick), the payer and the game version. The worker host judges it off the main thread; until it lands the
   * bar shows the picks and Pay waits for it.
   */
  #verdict: (PaymentKey & { readonly verdict: PaymentVerdict }) | null = null;
  /** The verdict being judged, if any: a newer selection replaces it, and a superseded reply is dropped. */
  #judging: (PaymentKey & { readonly done: Promise<void> }) | null = null;
  /** The last verdict drawn for this payment (same `action` object): the bar keeps it while the next is judged. */
  #shown: { readonly action: PaymentState["action"]; readonly verdict: PaymentVerdict } | null = null;
  /** Pay was pressed and is waiting for its verdict. */
  #committing = false;
  /** The direct-pick page showing (`pickOffset`) and the candidates it was for; the targeting panel's ids for one selection and game. */
  #pickOffset = 0;
  #pickKey = "";
  #pickCache: {
    readonly selection: Selection;
    readonly game: GameState | null;
    readonly ids: readonly InstanceId[] | null;
  } | null = null;

  constructor(host: BoardControllerHost, options: { readonly readOnly?: boolean } = {}) {
    this.#host = host;
    this.#readOnly = options.readOnly ?? false;
  }

  get selection(): Selection {
    return this.#selection;
  }

  get readOnly(): boolean {
    return this.#readOnly;
  }

  /** Sets (or clears, with `null`) the current lesson step's soft input gate — "Stop tutorial" calls this with
   * `null` directly. A no-op redraw isn't needed here — the gate only changes what a *future* tap does, never what
   * is currently drawn. */
  setGuideGate(gate: GuideGate | null): void {
    this.#guideGate.set(gate);
  }

  /** Escape's own release (§3.10, owner: "no one should ever feel locked into a tutorial"): lifts the active gate
   * immediately and fires its `onGateReleased`. Returns whether a gate was actually open, so `board.ts`'s own
   * Escape handling knows whether to fall through to its usual cancel/Pause behavior. */
  /** Whether a guided-mode gate is open (Escape would release it), without releasing it. */
  hasGuideGate(): boolean {
    return this.#guideGate.current !== null;
  }

  releaseGuideGate(): boolean {
    return this.#guideGate.release();
  }

  /** Flips read-only mode. A scene switching between a live board and a replayed one calls this rather than rebuilding the controller. */
  setReadOnly(readOnly: boolean): void {
    if (this.#readOnly === readOnly) return;
    this.#readOnly = readOnly;
    this.#selection = { kind: "idle" };
    this.#host.redraw();
  }

  /**
   * Drops any half-made selection without redrawing. For a new state, which
   * redraws anyway: the engine may have changed what is legal, and a stale
   * target would just be rejected.
   */
  reset(): void {
    this.#selection = { kind: "idle" };
    this.#queuedBasic = null;
  }

  /** True while an Attack or Thwart press waits for its targets (`chooseBasic`): Escape / B then drops it. */
  hasQueuedPress(): boolean {
    return this.#queuedBasic !== null;
  }

  /** Drops the press waiting for its targets, if any (Escape / B, Pause opening). True when there was one. */
  dropQueuedPress(): boolean {
    const had = this.#queuedBasic !== null;
    this.#queuedBasic = null;
    return had;
  }

  /**
   * An Attack or Thwart pressed while its targets load (`chooseBasic`, #1365): it goes ahead once they are in, if the
   * player has not moved on. Null when none is waiting.
   */
  #queuedBasic: {
    readonly action: "attack" | "thwart";
    readonly version: number;
    /** `SessionStore.seatChanges` at the press. */
    readonly seats: number;
    /** The wait that owns this press (`#queuedToken` when it began). */
    readonly token: number;
  } | null = null;
  /** Numbers each wait `chooseBasic` starts for a press while targets load. */
  #queuedToken = 0;

  /** A new game: every guard minion warns again. */
  resetGuardWarnings(): void {
    this.#guardWarned.clear();
  }

  /** Backs out of whatever mode is open, and redraws. */
  cancel(): void {
    const warning = this.warning();
    this.#held = { kind: "idle" };
    this.#aimedUse = null;
    this.#queuedBasic = null;
    this.#host.redraw();
    warning?.onCancel?.();
  }

  /** Asks `warning` in the yellow box, with the table in view. A question already open is backed out of first. */
  askInBox(warning: BoxWarning): void {
    if (this.#selection.kind !== "idle") this.cancel();
    this.#selection = { kind: "warned", warning, askedAt: performance.now(), seats: appSession().store.seatChanges };
    this.#host.redraw();
  }

  /** The warning the yellow box is asking, or null. */
  warning(): BoxWarning | null {
    return this.#selection.kind === "warned" ? this.#selection.warning : null;
  }

  /**
   * A warning, or how to use a card, is the business of the seat it was asked on: another seat shown takes it away.
   * The screens that asked these before covered the table, so the seat could not change under them.
   */
  dropOtherSeatsQuestion(): void {
    const { kind } = this.#selection;
    if (kind !== "warned" && kind !== "choosingHandUse") return;
    if (this.#selection.seats !== appSession().store.seatChanges) this.reset();
  }

  /** Another layout has just landed, maybe with no yellow box to ask these in: only some tables do (`usesCardsInBox`). */
  dropBoxQuestion(): void {
    const asked = this.#selection;
    if (asked.kind === "warned" || (asked.kind === "choosingHandUse" && asked.inPlay)) this.reset();
  }

  /** The warning's yes. Not in its first moment: it can stand where the button that raised it was pressed twice. */
  confirmWarning(): void {
    if (this.#selection.kind !== "warned") return;
    const { warning, askedAt } = this.#selection;
    if (performance.now() - askedAt < WARNING_REST_MS) return;
    this.#held = { kind: "idle" };
    this.#host.redraw();
    warning.onConfirm();
  }

  /**
   * The focus route for whatever the board is currently asking for. `alsoTiled` names cards that count as drawn though
   * they have no tile this frame (a play area card scrolled out of its row), for a caller that must not depend on scroll.
   */
  focusOrder(alsoTiled?: (id: InstanceId) => boolean): readonly FocusTarget[] {
    const route = this.#routeOf(alsoTiled);
    if (this.#selection.kind === "idle") return route;
    // The mode bar's own buttons (Pay, Play it, a form) come after the cards and before the way out, so a pad can reach
    // and press every one of them (`board/bar-stops.ts`).
    const bar = this.#host.barStops?.() ?? { count: 0, cancel: false };
    const under = (target: FocusTarget) => target.kind === "card" && this.#host.underPromptBox?.(target.instanceId);
    return withBarStops(
      route.filter((target) => !under(target)),
      bar,
    );
  }

  #routeOf(alsoTiled?: (id: InstanceId) => boolean): readonly FocusTarget[] {
    const model = this.#host.model();
    if (!model) return [];
    const marks = this.#host.marks();
    if (this.#selection.kind === "targeting") {
      const { action } = this.#selection;
      const game = appSession().store.state.game;
      const targets = game ? targetOrderOf(game, gameDeps(), action) : action.targets;
      return [...focusOrder({ kind: "targeting", targets }, marks), ...this.#areaStops()];
    }
    if (this.#selection.kind === "paying") {
      const { sources } = this.#selection.payment.query;
      const view = this.paymentView();
      // A card with several tiles in the strip is stepped to by its tiles (`drawPaymentTable`); one in hand is a stop
      // as well, for spending it plainly.
      const tiled = view ? severalWaysCards(view) : new Set<InstanceId>();
      const inHand = new Set(view ? handRowSources(view) : []);
      return focusOrder(
        {
          kind: "paying",
          // Each card once: an upgrade a multi-pick ability could exhaust is in many of its options (#966).
          sources: [...new Set(sources.flatMap(sourceCardsOf))].filter((id) => !tiled.has(id) || inHand.has(id)),
          ...(this.#selection.payment.xRange ? { x: true as const } : {}),
        },
        marks,
      );
    }
    if (this.#selection.kind === "choosingDiscard") {
      // Same route shape as "paying": only the candidates are worth stepping through.
      return focusOrder({ kind: "paying", sources: this.#selection.choice.candidates }, marks);
    }
    if (this.#selection.kind === "choosingSource") {
      return focusOrder({ kind: "targeting", targets: this.#selection.sources.map((s) => s.instanceId) }, marks);
    }
    if (this.#selection.kind === "choosingThwartStat") {
      // Only the way out: the scheme is ringed, but Enter on it would put the thwart back, not answer the bar.
      return focusOrder({ kind: "targeting", targets: [] }, marks);
    }
    if (this.#selection.kind === "choosingInPlayCost") {
      return focusOrder({ kind: "targeting", targets: offeredNow(this.#selection.choice), confirm: true }, marks);
    }
    if (this.#selection.kind === "dividingPower") {
      const divided = this.#selection.choice.action.targets;
      return [...focusOrder({ kind: "targeting", targets: divided, confirm: true }, marks), ...this.#areaStops()];
    }
    if (this.#selection.kind === "choosingController") {
      return focusOrder({ kind: "targeting", targets: this.#seatTiles(this.#selection.controllers) }, marks);
    }
    if (this.#selection.kind === "choosingHandUse") {
      return focusOrder({ kind: "targeting", targets: [this.#selection.instanceId] }, marks);
    }
    if (this.#selection.kind === "choosingAbility" || this.#selection.kind === "choosingDestination") {
      const { action } = this.#selection.entry;
      return focusOrder({ kind: "targeting", targets: action.kind === "playCard" ? [action.instanceId] : [] }, marks);
    }
    // Bars whose answers are all buttons: nothing on the table to step through, only the bar (`focusOrder`).
    if (BUTTON_ONLY_SELECTIONS.has(this.#selection.kind)) return [];
    if (this.#selection.kind === "confirmingPlay") {
      // The card itself (Enter on it is "Play it") and the way out, the same two stops targeting offers.
      const { action } = this.#selection.action;
      return focusOrder({ kind: "targeting", targets: action.kind === "playCard" ? [action.instanceId] : [] }, marks);
    }
    return focusOrder(
      {
        kind: "idle",
        hand: model.hand.map((card) => card.instanceId),
        teamUps: this.#host.teamUpKeys?.() ?? [],
        ...(this.#host.hasStoryStop?.() ? { story: true as const } : {}),
        ...(this.#host.hasStoryGuideStop?.() ? { storyGuide: true as const } : {}),
        missionCard: this.#host.missionCardStops?.() ?? [],
        ...(this.#host.hasMusicStop?.() ? { music: true as const } : {}),
        ...(this.#host.hasWatchStop?.() ? { watch: true as const } : {}),
        ...((this.#host.promptStops?.() ?? 0) > 0 ? { prompts: this.#host.promptStops!() } : {}),
        ...(this.#host.hasTableViewStop?.() ? { tableView: true as const } : {}),
        ...(this.#host.hasThemeStop?.() ? { theme: true as const } : {}),
        ...(this.#host.hasDiscardStop?.() ? { discard: true as const } : {}),
        ...(this.#host.hasEncounterDeckStop?.() ? { encounterDeck: true as const } : {}),
        ...(this.#host.hasVictoryDisplayStop?.() ? { victoryDisplay: true as const } : {}),
        scenarioAreas: this.#host.scenarioAreaStops?.() ?? [],
        strip: this.#host.stripStops?.() ?? [],
        playGroups: this.#host.playGroupStops?.() ?? [],
        ...(this.#host.hasPlayAreaSortStop?.() ? { playAreaSort: true as const } : {}),
        ...(this.#host.hasPlayAreaHintStop?.() ? { playAreaHint: true as const } : {}),
        ...(this.#host.identityNotesStop?.() ? { identityNotes: this.#host.identityNotesStop()! } : {}),
        ...(this.#host.hasHandSortStop?.() ? { handSort: true as const } : {}),
        undo: this.undoOffer() !== null,
        table: this.#host.tableCards?.() ?? [],
        ...(this.#host.basicDrawn ? { basicDrawn: (action: BasicAction) => this.#host.basicDrawn!(action) } : {}),
        ...(this.#host.hasTile
          ? { tiled: (id: InstanceId) => this.#host.hasTile!(id) || (alsoTiled?.(id) ?? false) }
          : {}),
      },
      marks,
    );
  }

  /**
   * The targeting panel (docs/phase4-screen-gaps.md §3 "W5"): each legal target's outcome and why every other card
   * in play isn't one, or null outside target-select mode. Built fresh on every call rather than cached on the
   * selection, since a preview must always reflect the state as it is right now (`preview()`'s own doc comment). The
   * previews themselves are asked through `view/previews.ts`, which keeps each answer until the state changes: one is
   * a whole `applyCommand`.
   */
  targetingPanel(): TargetingPanel | null {
    const { game, perspectiveId } = appSession().store.state;
    if (!game) return null;
    // Two questions that are answered with tiles but not with a target: which cards pay a cost with a range, and whose
    // play area a card goes to. Same panel, so they read and work the same on every layout.
    if (this.#selection.kind === "choosingInPlayCost") {
      return inPlayCostPanelOf(game, gameDeps(), inPlayCostChoiceView(game, gameDeps(), this.#selection.choice));
    }
    if (this.#selection.kind === "dividingPower") {
      const { choice } = this.#selection;
      return dividePanelOf(game, gameDeps(), choice, sourceOf(game, choice.action, true));
    }
    if (this.#selection.kind === "choosingController") {
      const { action, controllers } = this.#selection;
      return seatPanelOf(game, action, seatOptionsOf(game, controllers, perspectiveId));
    }
    if (this.#selection.kind !== "targeting") return null;
    const { action } = this.#selection;
    return targetingPanelOf(
      game,
      action,
      sourceOf(game, action),
      (target) => retarget(game, action.example, target),
      gameDeps(),
    );
  }

  /** Acts on the focused target, meaning whatever a tap or a press on it would mean right now. */
  activate(focus: FocusTarget): void {
    // Reading a story line sends nothing either.
    if (focus.kind === "story") {
      this.#host.pressStory?.();
      return;
    }
    if (focus.kind === "storyGuide") {
      this.#host.openStoryGuide?.();
      return;
    }
    if (focus.kind === "missionCard") {
      this.#host.pressMissionCard?.(focus.button);
      return;
    }
    // Reading what a Team-Up gives the table sends nothing, so it works on a replayed board too.
    if (focus.kind === "teamUp") {
      this.#host.openTeamUp?.(focus.pairKey);
      return;
    }
    // So does reading a card on the table: it opens on a replayed board, and past a guided step's gate, as a tap does.
    if (focus.kind === "card" && this.#selection.kind === "idle" && this.opensOnActivate(focus.instanceId)) {
      this.onCharacterTap(focus.instanceId);
      return;
    }
    // How the table is laid out and its theme are settings, not moves: both work on a replayed board too.
    if (focus.kind === "tableView") {
      this.#host.openTableView?.();
      return;
    }
    if (focus.kind === "theme") {
      this.#host.toggleTheme?.();
      return;
    }
    // A room prompt's buttons (#881) answer the room, not the table: they work while the table is read-only.
    if (focus.kind === "prompt") {
      this.#host.pressPrompt?.(focus.index);
      return;
    }
    // Sharing the link sends nothing to the game either.
    if (focus.kind === "watch") {
      this.#host.shareWatchLink?.();
      return;
    }
    // The play area's order is only how this device lays out the table: it works on a read-only table too.
    if (focus.kind === "playGroup") {
      this.#host.pressPlayGroup?.(focus.group);
      return;
    }
    if (focus.kind === "playAreaSort") {
      this.#host.stepPlayAreaOrder?.();
      return;
    }
    if (focus.kind === "playAreaHint") {
      this.#host.hidePlayAreaHint?.();
      return;
    }
    // Reading sends nothing to the game.
    if (focus.kind === "identityNotes") {
      this.#host.openIdentityNotes?.(focus.instanceId);
      return;
    }
    if (focus.kind === "handSort") {
      this.#host.stepHandOrder?.();
      return;
    }
    // A pile sends nothing, so it opens on a replayed board too, as a tap does. The encounter deck's stop always reads
    // its top card, even where a tap lists the cards left in the deck.
    if (focus.kind === "encounterDeck") {
      this.#host.openEncounterTop?.();
      return;
    }
    if (focus.kind === "victoryDisplay") {
      this.#host.openVictoryDisplay?.();
      return;
    }
    if (focus.kind === "strip") {
      this.#host.pressStrip?.(focus.key);
      return;
    }
    if (focus.kind === "scenarioArea") {
      this.#host.openScenarioArea?.(focus.name);
      return;
    }
    // On a read-only table (a replay being looked around, #735) A on any other card reads it, a card in hand too, as Y does.
    if (this.#readOnly && focus.kind === "card") {
      this.#host.inspect(focus.instanceId);
      return;
    }
    if (this.#readOnly) return;
    // The targeting panel's own "Cancel · Esc" control, reached by tab as well as by Escape.
    if (focus.kind === "cancel") {
      this.cancel();
      return;
    }
    if (focus.kind === "confirm") {
      void this.confirmPick();
      return;
    }
    if (focus.kind === "music") {
      this.#host.openMusic?.();
      return;
    }
    // Reading the pile sends nothing, like a click on it, but is held back with the rest while the board is read-only.
    if (focus.kind === "discard") {
      this.#host.openDiscard?.();
      return;
    }
    if (focus.kind === "bar") {
      this.#host.pressBarStop?.(focus.index);
      return;
    }
    if (focus.kind === "xLess" || focus.kind === "xMore") {
      this.stepX(focus.kind === "xMore" ? 1 : -1);
      return;
    }
    if (focus.kind === "undo") {
      void this.undo();
      return;
    }
    if (focus.kind === "basic") {
      if (!this.#guideGate.allowsAction(focus.action)) {
        this.#guideGate.noteInertClick();
        return;
      }
      if (focus.action === "endTurn") void this.dispatchExample("endTurn");
      else this.chooseBasic(focus.action);
      return;
    }
    if (focus.kind === "card" && !this.#pickOpen && !this.#guideGate.allowsCard(focus.instanceId)) {
      this.#guideGate.noteInertClick();
      return;
    }
    // Enter on the card a free play is asking about is the keyboard's "Play it": the bar's buttons are not on the
    // focus route, and the route's other stop is the way out. A *tap* on the card deselects it (`tapInMode`).
    if (this.#selection.kind === "confirmingPlay") {
      const { action } = this.#selection.action;
      if (action.kind === "playCard" && action.instanceId === focus.instanceId) void this.confirmPlay();
      return;
    }
    if (this.tapInMode(focus.instanceId)) return;
    // A card in play opens, or asks how to use it (`onCharacterTap`); so does any other card on the table (the villain,
    // a scheme, an attachment), which is on the route to be read. A hand card is played, or asked about first when it
    // also has an Action that works from the hand (`#offerHandUses`).
    const inHand = this.#host.model()?.hand.some((card) => card.instanceId === focus.instanceId) ?? false;
    if (!inHand) this.onCharacterTap(focus.instanceId);
    else if (!this.#offerHandUses(focus.instanceId)) void this.playCard(focus.instanceId, { confirmFree: true });
  }

  /** True when A on this idle card only opens it in Inspect: a card on the table with no ability to use now. */
  opensOnActivate(id: InstanceId): boolean {
    if (this.#host.model()?.hand.some((card) => card.instanceId === id) ?? true) return false;
    return !(this.#host.marks()?.usableAbilities.has(id) ?? false);
  }

  /** A target or source pick was opened by the taught action, so its own options answer whatever the gate names. */
  get #pickOpen(): boolean {
    return this.#selection.kind === "targeting" || this.#selection.kind === "choosingSource";
  }

  /** The strip's headings and chips that open an area's fan: a pick's target may be in there, the strip folded. */
  #areaStops(): readonly FocusTarget[] {
    if (this.#host.targetPanelUp?.()) return [];
    return (this.#host.stripStops?.() ?? [])
      .filter((key) => key.startsWith("area:"))
      .map((key) => ({ kind: "strip" as const, key }));
  }

  /**
   * A tap on a card while a mode is open answers that mode: it spends the card
   * during payment, or aims at it during targeting. Returns false when idle, so
   * the card's own tap behavior can run instead.
   */
  tapInMode(id: InstanceId): boolean {
    if (this.#readOnly) return false;
    // Gated the same way any other card tap is: a mode already open still only answers with an allowed card —
    // reported as "handled" (true) rather than falling through to `onTap`, so a gated card outside the mode's own
    // targets doesn't also try to play itself. Idle falls through to `onTap` (`tapHandCard`/`onCharacterTap`),
    // which gate — and count the inert click — on their own, so this doesn't double-count that tap.
    if (!this.#pickOpen && !this.#guideGate.allowsCard(id)) {
      if (this.#selection.kind === "idle") return false;
      this.#guideGate.noteInertClick();
      return true;
    }
    if (this.#selection.kind === "paying") {
      this.#spendByInstance(id);
      return true;
    }
    if (this.#selection.kind === "choosingDiscard") {
      this.toggleDiscardPick(id);
      return true;
    }
    if (this.#selection.kind === "targeting") {
      void this.#commitTarget(id);
      return true;
    }
    if (this.#selection.kind === "choosingInPlayCost") {
      this.toggleInPlayPick(id);
      return true;
    }
    if (this.#selection.kind === "dividingPower") {
      this.tapDivideTarget(id);
      return true;
    }
    if (this.#selection.kind === "choosingController") {
      // A seat's tile is its identity card; picking it is the seat's answer.
      const seat = this.offeredSeatAt(id);
      if (seat) void this.chooseController(seat);
      return true;
    }
    if (this.#selection.kind === "choosingSource") {
      // Tapping one of the offered characters on the table picks it, the same as its button in the bar.
      this.chooseSource(id);
      return true;
    }
    if (this.#selection.kind === "choosingThwartStat") {
      // A second tap on the scheme puts the thwart back; the bar's buttons are the only way to answer.
      if (this.#selection.schemeId === id) this.cancel();
      return true;
    }
    // Only the box's own buttons answer a warning.
    if (this.#selection.kind === "warned") return true;
    if (this.#selection.kind === "choosingHandUse") {
      // The card being asked about goes back on a second tap; the bar's buttons are the only way to answer.
      const { instanceId, inPlay } = this.#selection;
      if (instanceId !== id && !inPlay) return true;
      this.cancel();
      // Asked about a card in play, the player may only be looking around: another card is pressed as if nothing was asked.
      return instanceId === id;
    }
    if (
      this.#selection.kind === "choosingAbility" ||
      this.#selection.kind === "choosingDestination" ||
      this.#selection.kind === "choosingSearched"
    ) {
      // The card being asked about goes back on a second tap; the bar's buttons are the only way to answer.
      const { action } = this.#selection.entry;
      if (action.kind === "playCard" && action.instanceId === id) this.cancel();
      return true;
    }
    if (this.#selection.kind === "confirmingPlay") {
      // A second tap on the card being asked about puts it back — a tap selects, a tap deselects, and only the
      // bar's own "Play it" plays. A tap anywhere else changes nothing.
      const { action } = this.#selection.action;
      if (action.kind === "playCard" && action.instanceId === id) this.cancel();
      return true;
    }
    return false;
  }

  /**
   * Enters target-select mode, or dispatches immediately when the action needs
   * no target. The engine decided both: `targets` came from `legalActions`.
   */
  chooseBasic(action: BasicAction): void {
    if (this.#readOnly) return;
    if (!this.#guideGate.allowsAction(action)) {
      this.#guideGate.noteInertClick();
      return;
    }
    if ((action === "attack" || action === "thwart") && this.#targetsLoading(action)) {
      // Its targets are still being worked out (`view/pending-targets.ts`, #1365): the press, a key, the pad or a hint's
      // safe action, goes ahead once they are in, or retries a fill that failed. Nothing is aimed at a partial list.
      // One press is kept, the latest: a double click or a held key goes ahead once. It is dropped if the player has
      // moved on by then: another command, another seat shown, or anything else begun on the board. Each wait owns
      // the press it was started for (`token`): an older wait answering late never takes a newer press.
      const { store } = appSession();
      const { version } = store.state;
      const seats = store.seatChanges;
      const press = { action, version, seats };
      const waiting = this.#queuedBasic;
      if (waiting && waiting.version === version && waiting.seats === seats) {
        // The same wait is still running for this state: the latest press replaces the one it keeps.
        this.#queuedBasic = { ...press, token: waiting.token };
        return;
      }
      const token = ++this.#queuedToken;
      this.#queuedBasic = { ...press, token };
      void store.pendingTargets().then((ready) => {
        const queued = this.#queuedBasic;
        if (!queued || queued.token !== token) return;
        this.#queuedBasic = null;
        if (!ready || this.#selection.kind !== "idle" || this.#host.inputBlocked?.()) return;
        const now = store.state;
        // Any seat change since the press drops it, even one that came back to the same seat.
        if (
          now.version !== queued.version ||
          store.seatChanges !== queued.seats ||
          this.#targetsLoading(queued.action)
        ) {
          return;
        }
        this.chooseBasic(queued.action);
      });
      return;
    }
    if (action === "attack" || action === "thwart") {
      // More than one character could go — the hero and an ally, say — so who goes (and so in what order their
      // effects land) is the player's pick, not whichever the engine happened to list first.
      const sources = this.powerSourcesFor(action);
      // The block in an ally's name (#1827) never acts for someone else unasked: the one who could is named first.
      const named = this.#host.powersAlly?.() ?? null;
      if (sources.length > 1 || (named !== null && sources.length === 1 && sources[0]!.instanceId !== named)) {
        this.#selection = { kind: "choosingSource", power: action, sources };
        this.#host.redraw();
        return;
      }
    }
    if (action === "changeForm") {
      // A three-or-more-sided identity (Spectrum's energy/density/mass forms, Ant-Man/Wasp's Giant form) offers a
      // distinct `changeForm` entry per destination — which one is the player's call (`view/change-form-choice.ts`).
      const sources = this.formSourcesFor();
      if (needsFormChoice(sources.map((source) => source.entry))) {
        this.#selection = { kind: "choosingForm", sources };
        this.#host.redraw();
        return;
      }
      const entry = this.#legalFor(action);
      if (!entry) return;
      this.#flipEntry(entry, false);
      return;
    }
    const entry = this.#legalFor(action);
    if (!entry) return;
    this.#aim(entry, action);
  }

  /**
   * Flip's own hint check (`docs/guided-mode.md` §4 G9b) before actually aiming — shared by `chooseBasic`'s
   * two-sided fast path and `chooseForm`'s "Which form?" bar answer. `bypassHint` is set only by a hint's own
   * safe action (`#flipSafely`), which has already had this conversation and would otherwise re-trigger itself.
   */
  #flipEntry(entry: LegalAction, bypassHint: boolean): void {
    if (bypassHint) {
      this.#aim(entry, "changeForm");
      return;
    }
    const trigger: HintTrigger = { kind: "flip" };
    const hint = this.#hintsFor(trigger)[0];
    if (hint) {
      this.#host.holdOn(hint, {
        onSafe: () => this.#runHintSafe(hint, trigger),
        onAnyway: () => this.#aim(entry, "changeForm"),
      });
      return;
    }
    this.#aim(entry, "changeForm");
  }

  /** A hint's own "Flip to alter-ego"/flip-back-to-hero safe action: the same flip path, with no further hint
   * check (`#flipEntry`'s own doc comment). */
  #flipSafely(): void {
    const sources = this.formSourcesFor();
    if (needsFormChoice(sources.map((source) => source.entry))) {
      this.#selection = { kind: "choosingForm", sources };
      this.#host.redraw();
      return;
    }
    const entry = this.#legalFor("changeForm");
    if (!entry) return;
    this.#flipEntry(entry, true);
  }

  /** What the player may do on their own turn right now; null while a teammate's side is only being looked at. */
  #turnActions(): LegalActions | null {
    const { state } = appSession().store;
    return state.peekSeat === null ? (state.legal?.actions ?? null) : null;
  }

  /**
   * Whether a card is one that can be dragged onto a target: the hero, or an ally the player controls, on their turn, or
   * an upgrade or support whose own ability goes at an enemy or a scheme.
   */
  dragsFrom(id: InstanceId): boolean {
    const actions = this.#turnActions();
    if (this.#readOnly || !actions) return false;
    return hasBasicPower(actions, id) || this.dragsAbility(id);
  }

  /** The second of those. A guide's step talks the player through the questions a drop would answer, so not during one. */
  dragsAbility(id: InstanceId): boolean {
    const table = this.#abilityTable();
    return table !== null && !this.#host.guideStepActive?.() && abilityDrags(table, id);
  }

  #abilityTable(): AbilityTable | null {
    const { game, legal } = appSession().store.state;
    const actions = this.#turnActions();
    if (this.#readOnly || !game || !legal || !actions) return null;
    return { state: game, deps: gameDeps(), actions, playerId: legal.playerId };
  }

  /** What dragging this card starts now (`view/drag-aim.ts`); null while anything else is being decided. */
  dragStart(id: InstanceId): DragStart | null {
    const { game, inFlight } = appSession().store.state;
    if (this.#readOnly || !game || this.#selection.kind !== "idle") return null;
    const powers = (["attack", "thwart"] as const).filter((power) => this.#guideGate.allowsAction(power));
    const actions = this.#turnActions();
    const table = this.dragsAbility(id) ? this.#abilityTable() : null;
    // The drop is kept for the one use that is sent, so a card's own ability waits for the last command's answer.
    if (table) return inFlight ? null : abilityDragStartOf(table, id);
    return dragStartOf(game, gameDeps(), actions, id, powers, (entry) =>
      targetingPanelOf(
        game,
        entry,
        sourceOf(game, entry),
        (target) => retarget(game, entry.example, target),
        gameDeps(),
      ),
    );
  }

  /** A guided step holds back every move a drag could make: the press counts as one on anything else it holds back. */
  dragHeldBack(): boolean {
    if (this.#guideGate.allowsAction("attack") || this.#guideGate.allowsAction("thwart")) return false;
    this.#guideGate.noteInertClick();
    return true;
  }

  /** A character dropped on a target: on from where a target picked any other way goes. */
  async commitDrag(source: InstanceId, power: PowerKind, target: InstanceId): Promise<void> {
    const { game, perspectiveId } = appSession().store.state;
    const entry = this.#legalEntries().find(
      ({ action }) => action.kind === BASIC_TO_KIND[power] && "instanceId" in action && action.instanceId === source,
    );
    if (this.#readOnly || !game || this.#selection.kind !== "idle" || !entry?.targets.includes(target)) return;
    this.#queuedBasic = null;
    const divide = entry.targets.length > 1 ? beginDividePower(game, gameDeps(), entry) : null;
    if (divide && (perspectiveId === null || !beginDiscardChoice(game, perspectiveId, entry, gameDeps()))) {
      // Its points are still the player's to place, the first where it was dropped.
      this.#selection = { kind: "dividingPower", choice: divide };
      this.tapDivideTarget(target);
      return;
    }
    this.#selection = { kind: "targeting", action: entry, prompt: "" };
    await this.#commitTarget(target);
  }

  /** The target an ability in use was dropped on, while its cost is still being asked about. */
  #aimedUse: { readonly source: InstanceId; readonly abilityId: AbilityId; readonly target: InstanceId } | null = null;
  /** The same once the use is sent, and the one choice it answers once that is asked. */
  #sentAim: {
    readonly source: InstanceId;
    readonly abilityId: AbilityId;
    readonly target: InstanceId;
    choiceId: string | null;
  } | null = null;

  /** An upgrade or support dropped on a target: its ability is used as from Inspect, the target already chosen. */
  async commitAbilityDrag(source: InstanceId, abilities: readonly AbilityId[], target: InstanceId): Promise<void> {
    const table = this.#abilityTable();
    if (!table || appSession().store.state.inFlight || this.#selection.kind !== "idle") return;
    if (!this.#guideGate.allowsAbility(source)) return;
    const uses = droppedUses(table, source, abilities, target);
    const [use] = uses;
    if (!use) return;
    this.#queuedBasic = null;
    if (uses.length > 1) {
      const entries = uses.map(({ entry }) => entry);
      const options = handUseOptions(table.state, source, false, entries, table.deps);
      this.#selection = {
        kind: "choosingHandUse",
        instanceId: source,
        options,
        target,
        seats: appSession().store.seatChanges,
      };
      this.#host.redraw();
      return;
    }
    this.#aimedUse = use.each ? null : { source, abilityId: use.entry.action.abilityId, target };
    await this.#useAbility(use.entry);
  }

  /**
   * What an upgrade's or support's drop says to a choice: the first target its ability asks for, or to ask the
   * player when that is no longer on offer, so that no other card is picked for them in its place. Anything else the
   * ability asks is nothing to the drop (null), which is spent on the first choice this is asked about.
   */
  droppedAnswer(choice: PendingChoice, local: boolean): KnownAnswer {
    const sent = this.#sentAim;
    if (!sent || !local || choice.prompt.kind !== "chooseTarget") return null;
    const asking = appSession().store.state.game?.stack.find((frame) => frame.frameId === choice.frameId);
    if (asking?.kind !== "effects" || asking.selfInstanceId !== sent.source || asking.abilityId !== sent.abilityId)
      return null;
    sent.choiceId ??= choice.choiceId;
    if (sent.choiceId !== choice.choiceId || choice.minSelections !== 1 || choice.maxSelections !== 1) return null;
    const dropped = choice.options.find(({ ref }) => ref.kind === "card" && ref.instanceId === sent.target);
    return dropped?.optionId ?? { ask: true };
  }

  /**
   * Whether a card is one the player may pull out of their hand: one of theirs, able to be played or not, on their turn
   * or while they have an Action to take on another's.
   */
  pullsFromHand(id: InstanceId): boolean {
    const actions = this.#turnActions();
    return (
      !this.#readOnly &&
      actions !== null &&
      (actions.kind === "turn" || hasOffTurnAction(actions)) &&
      (this.#host.model()?.hand.some((card) => card.instanceId === id) ?? false)
    );
  }

  /** What pulling this hand card out says and may be dropped on now (`view/hand-drag.ts`); null for nothing at all. */
  handPull(id: InstanceId): HandPull | null {
    const { game } = appSession().store.state;
    if (!game || this.#selection.kind !== "idle" || !this.pullsFromHand(id)) return null;
    const name = cardName(game, id);
    const entry = this.#playEntryOf(id);
    const usable = this.usableAbilitiesFor(id).length > 0;
    if (entry) return playablePull(id, name, usable ? null : this.#pullPanel(game, entry));
    if (usable) return usablePull(id, name);
    const reason = this.#host.marks()?.unplayable.get(id);
    if (reason) return refusedPull(id, name, this.#host.refusalWords?.(id, reason) ?? reason.message);
    // On another player's turn the engine lists only the Actions, so no other card has a reason of its own.
    return this.#turnActions()?.kind === "notYourTurn" ? refusedPull(id, name, t("board.deckTop.notYourTurn")) : null;
  }

  /**
   * The cards a card being pulled out can be put on, when that is the first thing its play asks; null for any other,
   * whose questions follow the drop as they follow a tap.
   */
  #pullPanel(game: GameState, entry: LegalAction): TargetingPanel | null {
    const { perspectiveId } = appSession().store.state;
    const controllers = entry.controllers ?? [];
    if (entry.costHelp || this.#abilityOptionsFor(entry).length > 1) return null;
    if (perspectiveId === null || beginDiscardChoice(game, perspectiveId, entry, gameDeps())) return null;
    // "Play under any player's control": each player's identity stands for them, as when the board asks whose it is.
    if (entry.controllers && game.players.length > 1) return this.#seatPanel(game, entry, entry.controllers);
    const aimed = narrowedByCombos(entry, { controllerId: controllers[0] ?? null });
    // Only a card it attaches to is one it is dropped on. One its cost picks (who is healed, which scheme loses threat)
    // is asked in words after the drop.
    const { example } = aimed;
    const attaches =
      (example.type === "playCard" && example.attachToInstanceId != null) ||
      actionAbilityCost(game, gameDeps(), example.playerId, entry.action)?.attach !== undefined;
    if (!attaches || searchedPickFor(game, gameDeps(), aimed)) return null;
    // One card it can go on and others it can't is still a choice of where to let go.
    const places = [...aimed.targets, ...aimed.blockedTargets.map(({ instanceId }) => instanceId)];
    if (aimed.targets.length === 0 || places.length < 2) return null;
    return targetingPanelOf(
      game,
      aimed,
      sourceOf(game, aimed),
      (target) => retarget(game, aimed.example, target),
      gameDeps(),
    );
  }

  /** The players a card can go to, and why it can't go to the others. */
  #seatPanel(game: GameState, entry: LegalAction, controllers: readonly PlayerId[]): TargetingPanel {
    const others = game.players.flatMap(({ playerId, eliminated }) =>
      eliminated || controllers.includes(playerId) ? [] : [playerId],
    );
    const refusals = seatOptionsOf(game, others, null).flatMap(({ playerId, identityId, name }) => {
      // A player's own limit is checked before the price, so nothing need be paid to hear it.
      const tried = tryPayment(game, entry.example.playerId, entry.action, [], { controllerId: playerId }, gameDeps());
      return tried.ok ? [] : [{ instanceId: identityId, name, label: playRefusalWords(tried.message) }];
    });
    const seats = seatOptionsOf(game, controllers, appSession().store.state.perspectiveId);
    return { ...seatPanelOf(game, entry, seats), refusals };
  }

  /** A guided step holds this card back: the pull counts as a press on anything else it holds back. */
  pullHeldBack(id: InstanceId): boolean {
    if (this.#guideGate.allowsCard(id)) return false;
    this.#guideGate.noteInertClick();
    return true;
  }

  /**
   * A card pulled out of the hand and let go over the table: played as a tap plays it, but for the "Play it?" of a free
   * card, which the drop has answered. `target` is the card it was dropped on, when that is one its play asks for.
   */
  async commitPull(id: InstanceId, target: InstanceId | null): Promise<void> {
    const pull = this.handPull(id);
    if (!pull?.words.allowed) return;
    this.#queuedBasic = null;
    const use = this.#offerHandUses(id);
    if (use) return use;
    await this.playCard(id, { target: target !== null && pull.targets.get(target)?.allowed ? target : null });
  }

  /** The "Who attacks?" bar's answer (or a tap on that character): that character's attack, aimed next. */
  chooseSource(id: InstanceId): void {
    if (this.#readOnly || this.#selection.kind !== "choosingSource") return;
    const source = this.#selection.sources.find((candidate) => candidate.instanceId === id);
    if (!source) return;
    const { power, target } = this.#selection;
    this.#selection = { kind: "idle" };
    if (target !== undefined) {
      void this.commitDrag(id, power, target);
      return;
    }
    this.#aim(source.entry, basicKindOf(source.entry));
  }

  /** The characters who can go at `target` with this power now, by the engine's own list. */
  #strikersAt(target: InstanceId, power: PowerKind): readonly PowerSource[] {
    if (this.#readOnly || this.#selection.kind !== "idle" || !this.#turnActions()) return [];
    if (!this.#guideGate.allowsAction(power)) return [];
    return this.powerSourcesFor(power).filter(({ entry }) => entry.targets.includes(target));
  }

  /** The basic power that can go at this card now, for the button on its Inspect sheet; null when none can. */
  strikeAt(target: InstanceId): PowerKind | null {
    return (["attack", "thwart"] as const).find((power) => this.#strikersAt(target, power).length > 0) ?? null;
  }

  /** "Attack it" / "Thwart it": straight at the card, after asking who goes when more than one character could. */
  strike(target: InstanceId): void {
    const power = this.strikeAt(target);
    if (!power) return;
    const sources = this.#strikersAt(target, power);
    if (sources.length > 1) {
      this.#selection = { kind: "choosingSource", power, sources, target };
      this.#host.redraw();
      return;
    }
    void this.commitDrag(sources[0]!.instanceId, power, target);
  }

  /** The "Which form?" bar's answer: that destination form's `changeForm`, dispatched straight away (it needs no target). */
  chooseForm(source: FormSource): void {
    if (this.#readOnly || this.#selection.kind !== "choosingForm") return;
    this.#selection = { kind: "idle" };
    this.#flipEntry(source.entry, false);
  }

  /** The characters the "Who attacks?" bar offers, or null when it isn't open. */
  sourceChoice(): SourceChoiceView | null {
    if (this.#selection.kind !== "choosingSource") return null;
    const { power, sources } = this.#selection;
    // Worded anew: the language can change while the question is open.
    const now = new Map(this.powerSourcesFor(power).map((source) => [source.instanceId, source]));
    return { power, sources: sources.map((source) => now.get(source.instanceId) ?? source) };
  }

  /**
   * The candidates a direct pick (RT + A / X / Y / B, the digits; `view/pick-assign.ts`) chooses among right now, in the
   * order they are drawn: the "Who attacks?" characters, or the targeting panel's tiles. Null when no such choice is
   * open or it holds nothing. Read from the same data the bar and the panel draw, never recomputed.
   */
  pickIds(): readonly InstanceId[] | null {
    const ids = this.#pickIdsNow();
    // The page starts over with every new choice: once nothing is open, forget where the last one had got to.
    if (ids === null) {
      this.#pickKey = "";
      this.#pickOffset = 0;
    }
    return ids;
  }

  /** The targets of an action being aimed, or null when nothing is. */
  targetChoice(): readonly InstanceId[] | null {
    return this.#selection.kind === "targeting" ? this.#pickIdsNow() : null;
  }

  /** Whose action is being aimed (`targetingSourceOf`). */
  targetingSource(): InstanceId | null {
    return targetingSourceOf(this.#selection);
  }

  #pickIdsNow(): readonly InstanceId[] | null {
    if (this.#readOnly) return null;
    const selection = this.#selection;
    const kind = selection.kind;
    if (kind === "choosingSource") return selection.sources.map((source) => source.instanceId);
    if (
      kind !== "targeting" &&
      kind !== "choosingInPlayCost" &&
      kind !== "dividingPower" &&
      kind !== "choosingController"
    )
      return null;
    // The panel is built from a preview per tile: once per selection and game, not once per glyph.
    const { game } = appSession().store.state;
    if (this.#pickCache?.selection !== selection || this.#pickCache.game !== game) {
      const ids = this.targetingPanel()?.options.map((option) => option.instanceId) ?? [];
      this.#pickCache = { selection, game, ids: ids.length > 0 ? ids : null };
    }
    return this.#pickCache.ids;
  }

  /** Which candidate the page showing starts at; starts over whenever the list of candidates changes. */
  pickOffset(): number {
    const ids = this.pickIds();
    const key = ids === null ? "" : `${this.#selection.kind}:${ids.join(",")}`;
    if (key !== this.#pickKey) {
      this.#pickKey = key;
      this.#pickOffset = 0;
    }
    return this.#pickOffset;
  }

  /** Pages the candidates a step (LB / RB under RT, the zone keys), cycling past the end. False when there is only one page. */
  pagePicks(direction: 1 | -1, size: number): boolean {
    const ids = this.pickIds();
    if (ids === null || ids.length <= size) return false;
    this.#pickOffset = pagedOffset(ids.length, this.pickOffset(), size, direction);
    return true;
  }

  /** Answers the open choice with its `index`th candidate, as a tap on it would. */
  pickByIndex(index: number): boolean {
    const id = this.pickIds()?.[index];
    if (id === undefined) return false;
    if (this.#selection.kind === "choosingSource") this.chooseSource(id);
    else this.tapInMode(id);
    return true;
  }

  /** The forms the "Which form?" bar offers, or null when it isn't open. */
  formChoice(): FormChoiceView | null {
    return this.#selection.kind === "choosingForm" ? { sources: this.#selection.sources } : null;
  }

  /** Every character that could make this basic power right now, with what going costs it. */
  powerSourcesFor(power: PowerKind): readonly PowerSource[] {
    const { game, legal } = appSession().store.state;
    if (!game) return [];
    return powerSources(game, powerEntries(legal?.actions, power), power, gameDeps());
  }

  /**
   * Who the engine lists a basic attack or thwart for on this seat's own turn; empty otherwise. Read off the list as it
   * stands, not `powerEntries`: that holds a whole kind back while one of its targets is still being worked out, and
   * the block would jump to the identity or the next ally after each command. Who may act is already settled.
   */
  basicActors(): ReadonlySet<InstanceId> {
    const actions = this.#turnActions();
    if (actions?.kind !== "turn") return new Set();
    return new Set(
      actions.legal.flatMap(({ action }) =>
        action.kind === "basicAttack" || action.kind === "basicThwart" ? [action.instanceId] : [],
      ),
    );
  }

  /** Why this character cannot make this basic power, in the button's words; null when the engine says nothing. */
  basicRefusalFor(power: PowerKind, id: InstanceId): string | null {
    const actions = this.#turnActions();
    if (actions?.kind !== "turn") return null;
    const kind = BASIC_TO_KIND[power];
    const refused = actions.illegal.find(
      ({ action }) => action.kind === kind && "instanceId" in action && action.instanceId === id,
    );
    const { game } = appSession().store.state;
    if (!refused || !game) return null;
    // The cause in the cards' names, as the hero's own button words it
    // (`withAttackBarWording`, `withThwartBarWording`).
    const plain = basicReasonWording(power, refused.reason, refused.message);
    if (kind === "basicAttack" && refused.message === ATTACK_REFUSED_MESSAGE) {
      return attackRefusalWording(game, gameDeps(), id, refused.message);
    }
    return (kind === "basicThwart" ? thwartRefusedClause(game, gameDeps(), refused) : null) ?? plain;
  }

  /** For each character that could make this basic power, whether a status card will replace it: cheap enough to draw. */
  powerCancelledFor(power: PowerKind): readonly boolean[] {
    const { game, legal } = appSession().store.state;
    if (!game) return [];
    return powerCancelled(game, powerEntries(legal?.actions, power), power, gameDeps());
  }

  /** Every legal `changeForm` destination right now, labeled. */
  formSourcesFor(): readonly FormSource[] {
    const { game, legal } = appSession().store.state;
    if (!game) return [];
    return formSources(game, formEntries(legal?.actions), gameDeps());
  }

  /**
   * Dispatches a basic action straight away when it needs no target or has only one, and otherwise enters
   * target-select mode. The prompt names who is acting, since with allies in play "attack" alone doesn't say.
   */
  #aim(entry: LegalAction, action: BasicAction | null): void {
    if (entry.targets.length <= 1) {
      // A change of form with an additional cost (`RuleSpec formChangeCost`, wave 8 §3.63) owes the player the payment
      // decision like any costed action; `entry.example` is only the engine's proof that some payment works. A change
      // whose cost only discards (Work-Life Balance, #1314) asks no payment and opens the discard picker below; no card
      // in the pool adds both resources and a discard to a change of form.
      if (action === "changeForm" && entry.needsPayment && this.#openPayment(entry, null)) return;
      // The one scheme to thwart may still let the thwart use ATK (The Red House; issue #365): that is a decision.
      const only = entry.targets[0];
      const { game } = appSession().store.state;
      const stats = game && only !== undefined ? thwartStatOptions(game, gameDeps(), entry, only) : [];
      if (only !== undefined && stats.length > 1) {
        this.#selection = { kind: "choosingThwartStat", action: entry, schemeId: only, options: stats };
        this.#host.redraw();
        return;
      }
      // A basic power whose own cost discards from hand (Wonder Man, `03014`): which card is the player's choice.
      if (this.#tryOpenDiscardChoice(entry)) return;
      // No target, or one legal target: not a decision; aim and go.
      void this.#dispatch(entry.example);
      return;
    }
    const { game, perspectiveId } = appSession().store.state;
    // A basic power its character may divide (Wasp's Giant face; issue #322): the player places it point by point. A
    // power with a hand discard to choose keeps the one-target flow, which asks for the discard.
    const divide = game ? beginDividePower(game, gameDeps(), entry) : null;
    if (game && divide && (perspectiveId === null || !beginDiscardChoice(game, perspectiveId, entry, gameDeps()))) {
      this.#selection = { kind: "dividingPower", choice: divide };
      this.#host.redraw();
      return;
    }
    const ref = entry.action;
    const who = game && "instanceId" in ref ? cardName(game, ref.instanceId) : null;
    const prompt = targetPromptFor(who, action);
    this.#selection = { kind: "targeting", action: entry, prompt };
    this.#host.redraw();
  }

  async #commitTarget(id: InstanceId): Promise<void> {
    if (this.#selection.kind !== "targeting") return;
    const { action, playAs } = this.#selection;
    if (!action.targets.includes(id)) return;
    this.#selection = { kind: "idle" };
    // A hand play that asked which host or cost pick carries on as any play does: its own cost choice, payment, dispatch.
    if (playAs) {
      await this.#playAs(action, playAs.controllerId, false, id);
      return;
    }
    const { game } = appSession().store.state;
    // A scheme that lets the thwart use ATK instead of THW (The Red House; issue #365) asks which, before any cost.
    const stats = game ? thwartStatOptions(game, gameDeps(), action, id) : [];
    if (stats.length > 1) {
      this.#selection = { kind: "choosingThwartStat", action, schemeId: id, options: stats };
      this.#host.redraw();
      return;
    }
    await this.#commitAimed(action, id);
  }

  /** The "Thwart with?" bar's answer: the thwart goes on at its scheme with that stat. */
  async chooseThwartStat(useAtk: boolean): Promise<void> {
    if (this.#readOnly || this.#selection.kind !== "choosingThwartStat") return;
    const { action, schemeId, options } = this.#selection;
    if (!options.some((option) => option.useAtk === useAtk)) return;
    this.#selection = { kind: "idle" };
    const { example } = action;
    if (!useAtk || example.type !== "basicThwart") {
      await this.#commitAimed(action, schemeId);
      return;
    }
    await this.#commitAimed({ ...action, example: { ...example, useAtk: true } }, schemeId, true);
  }

  /** The stats the "Thwart with?" bar offers, or null when it isn't open. */
  thwartStatChoice(): ThwartStatChoiceView | null {
    if (this.#selection.kind !== "choosingThwartStat") return null;
    const { game } = appSession().store.state;
    const { action, options } = this.#selection;
    if (!game || action.action.kind !== "basicThwart") return null;
    return { subject: cardName(game, action.action.instanceId), options };
  }

  /** An aimed action from here on: its discard choice, its payment, or straight to the engine. */
  async #commitAimed(aimedAt: LegalAction, id: InstanceId, useAtk = false): Promise<void> {
    const { game } = appSession().store.state;
    // Only what pays with this target is offered from here on (`LegalAction.combos`, #1242).
    const action = narrowedByCombos(aimedAt, { target: id });
    // A basic power whose own cost discards from hand (Wonder Man, `03014`) asks which card, aimed at this target.
    if (
      game &&
      (action.action.kind === "basicAttack" || action.action.kind === "basicThwart") &&
      this.#tryOpenDiscardChoice({ ...action, example: retarget(game, action.example, id) })
    ) {
      return;
    }
    // The target picked, its cost's own questions come next, as on the one-target path (`#useAbility`): the branch and
    // X that pay with this target (narrowed above by `combos`), then any pick among cards in play (Codex review of
    // PR #1285). Their answers ride into the payment or the command. No basic thwart has such a cost yet, so `useAtk`
    // (The Red House, #365) is only carried on the payment below; pass it through here if one ever does.
    if (this.#tryOpenCostChoice(action, id, null)) return;
    if (this.#tryOpenInPlayCost(action, id, null)) return;
    // An aimed action that also costs something still owes the player the payment decision; a free one goes to the
    // engine, built from the picks when `combos` narrowed it.
    if (action.needsPayment && this.#openPayment(action, id)) {
      // The payment builds its command from the action and target alone, so the stat rides on the payment itself.
      if (useAtk && this.#selection.kind === "paying") {
        this.#selection = { kind: "paying", payment: { ...this.#selection.payment, useAtk: true } };
      }
      return;
    }
    // Narrowed by `combos`, or unverified (`costUnverified`: `example` may pay nothing, #1242): the engine builds the
    // command for the picks, and a refusal shows its reason.
    if (action.combos || action.costUnverified) {
      await this.#sendFree(action, id);
      return;
    }
    await this.#send(game ? retarget(game, action.example, id) : action.example);
  }

  /**
   * A free use of an action narrowed by its `combos` (#1242), built by the engine for the picks: `target`, and the branch
   * and X the narrowed action implies (`mergedCostSelection`), not `example`'s, which may name a branch or a target the
   * picks ruled out. Refused, nothing is sent and the engine's reason goes on the banner.
   */
  async #sendFree(action: LegalAction, target: InstanceId | null): Promise<void> {
    const built = this.#freeNarrowed(action, target, null, undefined);
    if ("command" in built) {
      await this.#send(built.command);
      return;
    }
    this.#selection = { kind: "idle" };
    appSession().store.advise(built.refused);
    this.#host.redraw();
  }

  /** The command `#sendFree` sends, or why the engine refuses it; a targetless play builds it the same way. */
  #freeNarrowed(
    action: LegalAction,
    target: InstanceId | null,
    controllerId: PlayerId | null,
    costChoices: CostChoices | undefined,
  ): { readonly command: Command } | { readonly refused: string } {
    const { game, perspectiveId } = appSession().store.state;
    if (!game || perspectiveId === null) return { refused: "this cannot be played now" };
    const attempt = tryPayment(
      game,
      perspectiveId,
      action.action,
      [],
      {
        target,
        ...(controllerId ? { controllerId } : {}),
        ...optionalSelection(withEntryPayers(action, mergedCostSelection(action))),
        ...(costChoices ? { costChoices } : {}),
        ...(action.example.type === "playCard" && action.example.abilityId
          ? { abilityId: action.example.abilityId }
          : {}),
        ...paymentIntoOf({ into: intoOf(action) ?? null }),
      },
      gameDeps(),
    );
    return attempt.ok ? { command: attempt.command } : { refused: attempt.message };
  }

  /**
   * What tapping a hand card does.
   *
   * On a tall layout the hand is a row of thumbnails a centimetre wide — too
   * small to read, and far too small to commit a turn on. So a tap there opens
   * the card first and the sheet offers to play it, which is the second step
   * the phone needs and the desktop does not: at desk widths the card is
   * already legible, and a hold still opens the sheet.
   */
  tapHandCard(instanceId: InstanceId): void {
    // Read-only: a tap can still open the card to read it, same as the
    // small-screen layout's own idle behavior below, but never offers to play it.
    // A teammate's hand being looked at (`peekSeat`) is read-only the same way.
    if (
      this.#readOnly ||
      appSession().store.state.peekSeat !== null ||
      (this.#host.smallScreen() && this.#selection.kind === "idle")
    ) {
      this.#host.inspect(instanceId);
      return;
    }
    if (this.#offerHandUses(instanceId)) return;
    void this.playCard(instanceId, { confirmFree: true });
  }

  /**
   * A hand card with an Action that works from the hand (Slingshot, issue #634: "Spend a [energy] resource → put
   * Slingshot into play from your hand"). A tap used to play it and nothing else, so the action was only reachable
   * through Inspect, and a Slingshot the player could not afford to play did nothing. With only the action usable it
   * starts straight away; with the play as well, "Which one?" asks first. Null when the card has no such
   * action, else done once the game has answered.
   */
  #offerHandUses(instanceId: InstanceId): Promise<void> | null {
    const abilities = this.usableAbilitiesFor(instanceId);
    const { game } = appSession().store.state;
    if (abilities.length === 0 || !game) return null;
    if (!this.#guideGate.allowsCard(instanceId)) {
      this.#guideGate.noteInertClick();
      return Promise.resolve();
    }
    const playable = this.#host.marks()?.playable.has(instanceId) ?? false;
    if (!playable && abilities.length === 1) {
      return this.#useAbility(abilities[0]!);
    }
    this.#selection = {
      kind: "choosingHandUse",
      seats: appSession().store.seatChanges,
      instanceId,
      options: handUseOptions(game, instanceId, playable, abilities, gameDeps()),
    };
    this.#host.redraw();
    return Promise.resolve();
  }

  /** The hand card's "Which one?" answer, by its place on the bar: the play goes on as a tap's would, an Action as Inspect's. */
  async chooseHandUse(index: number): Promise<void> {
    if (this.#readOnly || this.#selection.kind !== "choosingHandUse") return;
    const { instanceId, options, target } = this.#selection;
    const option = options[index];
    if (!option) return;
    this.#selection = { kind: "idle" };
    if (option.kind === "ability" && target !== undefined)
      await this.commitAbilityDrag(instanceId, [option.abilityId], target);
    else if (option.kind === "read") {
      this.#host.redraw();
      this.#host.inspect(instanceId);
    } else if (option.kind === "play") await this.playCard(instanceId);
    else this.useAbilityById(instanceId, option.abilityId);
  }

  /** The hand card's "Which one?" bar, or null when it isn't open. */
  handUseChoice(): HandUseChoiceView | null {
    if (this.#selection.kind !== "choosingHandUse") return null;
    const { game, perspectiveId } = appSession().store.state;
    if (!game) return null;
    const { instanceId, options, inPlay } = this.#selection;
    const deps = gameDeps();
    const uses = options.map((option) => (option.kind === "ability" ? option.abilityId : null));
    const card =
      inPlay && perspectiveId !== null
        ? sourceCardPanelFor(game, instanceId, perspectiveId, deps, null, uses.find((id) => id !== null) ?? null)
        : null;
    const words = card ? useWordsOf(game, card, uses, deps) : [];
    return { subject: cardName(game, instanceId), card, words, options };
  }

  /**
   * Plays a hand card. A card that costs something opens the payment mode
   * rather than spending whatever the engine found first: what you spend is a
   * real decision, and the engine's `example` payment is only a proof that
   * *some* payment works.
   *
   * `confirmFree`: the gesture was a bare tap (or Enter) on the card, so a card with nothing to pay and nothing
   * else to decide asks "Play it / Decline" first rather than resolving under the player's thumb. Inspect's own
   * "Play it" button is already an explicit yes and passes nothing.
   */
  async playCard(
    instanceId: InstanceId,
    options: { readonly confirmFree?: boolean; readonly target?: InstanceId | null } = {},
  ): Promise<void> {
    if (this.#readOnly) return;
    if (!this.#guideGate.allowsCard(instanceId)) {
      this.#guideGate.noteInertClick();
      return;
    }
    const entry = this.#playEntryOf(instanceId);
    if (!entry) {
      const reason = this.#host.marks()?.unplayable.get(instanceId);
      if (reason) this.#host.refused?.(instanceId, reason);
      return;
    }
    // An event with several usable Action abilities: which one is asked first, before any payment (RRG "Event", p. 18).
    const choice = this.#abilityOptionsFor(entry);
    if (choice.length > 1) {
      this.#selection = { kind: "choosingAbility", entry, options: choice };
      this.#host.redraw();
      return;
    }
    await this.#playEntry(entry, options.confirmFree ?? false, options.target ?? null);
  }

  #playEntryOf(instanceId: InstanceId): LegalAction | undefined {
    if (!this.#host.marks()?.playable.has(instanceId)) return undefined;
    return this.#legalEntries().find(
      (candidate) => candidate.action.kind === "playCard" && candidate.action.instanceId === instanceId,
    );
  }

  #abilityOptionsFor(entry: LegalAction): readonly EventAbilityOption[] {
    const { game } = appSession().store.state;
    return game && needsEventAbilityChoice(entry) ? eventAbilityOptions(game, entry, gameDeps()) : [];
  }

  /** The "Which ability?" bar's answer: the play goes on with that ability's own cost, targets and seat. */
  async chooseEventAbility(abilityId: AbilityId): Promise<void> {
    if (this.#readOnly || this.#selection.kind !== "choosingAbility") return;
    const { entry, options } = this.#selection;
    const option = options.find((candidate) => candidate.abilityId === abilityId);
    const { game } = appSession().store.state;
    if (!option || !game || option.command.type !== "playCard") return;
    this.#selection = { kind: "idle" };
    // Each ability has its own price: ask the engine what this one costs rather than reusing the first one's.
    const needsPayment = paymentFor(game, option.command.playerId, entry.action, { abilityId }, gameDeps()) !== null;
    // `combos` describe the event's first ability (`LegalAction.abilities`): another one's choices are not narrowed by them.
    const { combos, ...rest } = entry;
    const own = combos && abilityId === entry.abilities?.[0] ? { combos } : {};
    await this.#playEntry({ ...rest, ...own, example: option.command, needsPayment, abilities: [abilityId] }, false);
  }

  /** The abilities the "Which ability?" bar offers, or null when it isn't open. */
  abilityChoice(): AbilityChoiceView | null {
    if (this.#selection.kind !== "choosingAbility") return null;
    const { game } = appSession().store.state;
    const { action } = this.#selection.entry;
    if (!game || action.kind !== "playCard") return null;
    return { subject: cardName(game, action.instanceId), options: this.#selection.options };
  }

  /** The searched-minion list: the card being played and each minion the search found, with its area, or null. */
  searchedPick(): SearchedPickView | null {
    if (this.#selection.kind !== "choosingSearched") return null;
    const { pick, chosen, page } = this.#selection;
    return { ...pick, page, ...(pick.confirm ? { chosen } : {}) };
  }

  /**
   * Previous / Next on a list longer than the sheet holds. The sheet passes the page it shows plus or minus one, so a
   * page left past the end by a resize (fewer, larger pages) never takes a dead press to come back.
   */
  showSearchedPage(page: number): void {
    if (this.#selection.kind !== "choosingSearched") return;
    this.#selection = { ...this.#selection, page: Math.max(0, page) };
    this.#host.redraw();
  }

  /**
   * A tap on one of the list's cards. Hunted's list answers at once: the play goes on with that minion in the cost's
   * slot, as a board pick would. Make the Call's selects the ally (a second tap clears it) and waits for Confirm.
   */
  async chooseSearched(instanceId: InstanceId): Promise<void> {
    if (this.#readOnly || this.#selection.kind !== "choosingSearched") return;
    const { entry, pick, chosen, controllerId, confirmFree } = this.#selection;
    const option = pick.options.find((candidate) => candidate.instanceId === instanceId);
    if (!option?.available) return;
    if (pick.confirm) {
      this.#selection = { ...this.#selection, chosen: chosen === instanceId ? null : instanceId };
      this.#host.redraw();
      return;
    }
    this.#selection = { kind: "idle" };
    await this.#playAs(entry, controllerId, confirmFree, instanceId);
  }

  /** The same pick as a decision for the choice screen, as a table of loose cards asks it. */
  searchedDecision(): SearchedDecision | null {
    const { game } = appSession().store.state;
    if (this.#selection.kind !== "choosingSearched" || !game || game.pendingChoice) return null;
    return searchedDecisionOf(game, gameDeps(), this.#selection.entry, this.#selection.pick);
  }

  async answerSearched(instanceId: InstanceId): Promise<boolean> {
    if (this.#readOnly || this.#selection.kind !== "choosingSearched") return false;
    const { entry, pick, controllerId, confirmFree } = this.#selection;
    if (!pick.options.some((option) => option.available && option.instanceId === instanceId)) return false;
    this.#selection = { kind: "idle" };
    await this.#playAs(entry, controllerId, confirmFree, instanceId);
    return true;
  }

  /** Confirm on a list that waits for it (Make the Call): the play goes on with the selected ally, to its payment. */
  async confirmSearched(): Promise<void> {
    if (this.#readOnly || this.#selection.kind !== "choosingSearched") return;
    const { entry, chosen, controllerId, confirmFree } = this.#selection;
    if (chosen === null) return;
    this.#selection = { kind: "idle" };
    await this.#playAs(entry, controllerId, confirmFree, chosen);
  }

  /** The "Where?" bar: the ally being played and each place it may go, with its price there, or null when not open. */
  destinationChoice(): DestinationChoiceView | null {
    return this.#selection.kind === "choosingDestination" ? this.#selection.choice : null;
  }

  /** The "Where?" bar's answer: the play goes on aimed at that area, and priced there. */
  async chooseDestination(option: PlayDestinationOption): Promise<void> {
    if (this.#readOnly || this.#selection.kind !== "choosingDestination") return;
    const { entry, choice, target, controllerId, confirmFree } = this.#selection;
    if (!choice.options.some((candidate) => candidate.into === option.into)) return;
    this.#selection = { kind: "idle" };
    await this.#playAs(
      { ...entry, example: playInto(entry.example, option.into) },
      controllerId,
      confirmFree,
      target,
      true,
    );
  }

  /** `target`: where the card was dropped (`#pullPanel`), which answers the one question it would ask first. */
  async #playEntry(entry: LegalAction, confirmFree: boolean, target: InstanceId | null = null): Promise<void> {
    if (this.#tryOpenCostHelp(entry, { play: { confirmFree } })) return;
    // "Discard X cards from your hand" (Shield Toss, `03006`) is a real
    // decision the engine's `example` only guessed the minimum answer to —
    // see `#tryOpenDiscardChoice`. Checked before the controller picker below
    // since a card could in principle need both; nothing in the pool does yet.
    if (this.#tryOpenDiscardChoice(entry)) return;
    // Dropped on a player's identity (`#seatPanel`): theirs.
    const seat = entry.controllers?.find((playerId) => target !== null && this.#identityOf(playerId) === target);
    if (seat) return this.#playAs(entry, seat, confirmFree);
    // "Play under any player's control" makes whose card it becomes a real
    // decision, and the engine's `example` had quietly made it for the player
    // (the first seat that could take it). So a choice of seats opens the picker.
    if (entry.controllers && entry.controllers.length > 1) {
      this.#selection = { kind: "choosingController", action: entry, controllers: entry.controllers };
      this.#host.redraw();
      return;
    }
    await this.#playAs(entry, entry.controllers?.[0] ?? null, confirmFree, target);
  }

  /** "Play it": the free card the board was asking about. */
  async confirmPlay(): Promise<void> {
    if (this.#readOnly || this.#selection.kind !== "confirmingPlay") return;
    const { action, controllerId, command } = this.#selection;
    this.#selection = { kind: "idle" };
    // Through `#send`, as a play that skips the question goes: another player's contribution still asks them first.
    await this.#send(command ?? withController(action.example, controllerId));
  }

  /** The card a free play is waiting on a yes for, or null when nothing is. */
  playConfirmation(): PlayConfirmationView | null {
    if (this.#selection.kind !== "confirmingPlay") return null;
    const { game } = appSession().store.state;
    if (!game) return null;
    const { action } = this.#selection.action;
    return { subject: action.kind === "playCard" ? cardName(game, action.instanceId) : "This card" };
  }

  /** The controller picker's answer: play the card under that seat's control. */
  async chooseController(controllerId: PlayerId): Promise<void> {
    if (this.#readOnly) return;
    if (this.#selection.kind !== "choosingController") return;
    const { action } = this.#selection;
    if (!action.controllers?.includes(controllerId)) return;
    this.#selection = { kind: "idle" };
    await this.#playAs(action, controllerId);
  }

  /** The player asked for whose identity card this is, while a card asks whose play area it goes to. */
  offeredSeatAt(id: InstanceId): PlayerId | null {
    if (this.#selection.kind !== "choosingController") return null;
    return this.#selection.controllers.find((playerId) => this.#identityOf(playerId) === id) ?? null;
  }

  /** A seat's identity card: the tile that stands for it in the "whose play area?" panel. */
  #identityOf(playerId: PlayerId): InstanceId | null {
    const { game } = appSession().store.state;
    return game?.players.find((seat) => seat.playerId === playerId)?.identity.instanceId ?? null;
  }

  #seatTiles(controllers: readonly PlayerId[]): readonly InstanceId[] {
    const { game, perspectiveId } = appSession().store.state;
    return game ? seatOptionsOf(game, controllers, perspectiveId).map((seat) => seat.identityId) : [];
  }

  /**
   * `target` is the host or cost pick the player made, or null when there was nothing to pick. Several picks the
   * engine lists (an attach cost's hosts, an upgrade's hosts, a hand card a cost chooses) are asked first, as a target
   * pick on the board, never answered by whichever variant `example` happens to be.
   */
  async #playAs(
    entry: LegalAction,
    controllerId: PlayerId | null,
    confirmFree = false,
    target: InstanceId | null = null,
    destinationAsked = false,
  ): Promise<void> {
    const { game } = appSession().store.state;
    // The seat and the pick made so far narrow what is asked next to what pays with them (`LegalAction.combos`, #1242):
    // the targets offered for this seat, and the branches and X for this target.
    entry = narrowedByCombos(entry, { controllerId, target });
    // A search cost (Hunted) or an ally in a discard pile (Make the Call): the candidates are not on the board, so a
    // list asks; Make the Call's asks even for one ally, so the player sees which it is before paying (#419). Asked
    // before a sole narrowed target is taken below, so one left by `combos` is still shown (Codex review of PR #1285).
    const pick = target === null && game ? searchedPickFor(game, gameDeps(), entry) : null;
    if (pick) {
      this.#selection = { kind: "choosingSearched", entry, pick, chosen: null, page: 0, controllerId, confirmFree };
      this.#host.redraw();
      return;
    }
    // Narrowed to one target (a helper's answer ruled the others out): aimed at it as a pick, since `example` may name
    // one the answers ruled out.
    target ??= soleNarrowedTarget(entry);
    if (target === null && needsPlayAim(entry) && game) {
      this.#selection = {
        kind: "targeting",
        action: entry,
        prompt: playAimPrompt(game, gameDeps(), entry),
        playAs: { controllerId },
      };
      this.#host.redraw();
      return;
    }
    // An ally that may go to the mission area as well as the player's own is asked where, before it is priced: a
    // reduction can read the destination (`view/play-destination.ts`). The engine lists the areas; nothing is guessed.
    let destinationNote: string | null = null;
    if (!destinationAsked && game) {
      const choice = playDestinationChoice(game, gameDeps(), entry);
      if (choice?.needsChoice) {
        this.#selection = { kind: "choosingDestination", entry, choice, target, controllerId, confirmFree };
        this.#host.redraw();
        return;
      }
      // Payable only at the mission: no question, the entry already names that area, and the price says why.
      destinationNote = choice?.note ?? null;
    }
    if (this.#tryOpenCostChoice(entry, target, controllerId)) return;
    if (this.#tryOpenInPlayCost(entry, target, controllerId)) return;
    // A pick for a cost that searches the encounter deck (Hunted) is a cost choice, not a host (`view/play-aim.ts`).
    const aim = game ? paymentAimOf(game, gameDeps(), entry.action, target) : { target };
    // A picked target is priced as itself: `needsPayment` is the first working variant's, so a free first ally must not
    // skip the pay step for a paid one the player picked, nor a paid first ally lend its price to a free pick (#1050).
    if (
      (entry.needsPayment || target !== null) &&
      this.#openPayment(entry, aim.target, controllerId, undefined, aim.costChoices, destinationNote)
    ) {
      return;
    }
    // `example` names no X of its own choosing: a cost with a choice of X asked above, else the engine's default stands.
    let aimed: Command = entry.example;
    if (target !== null && game) {
      const built = this.#freeAimed(game, entry, target, controllerId, aim.costChoices);
      // Refused with nothing paid: nothing is sent, and above all not `example` re-aimed with its payment. The engine's
      // reason goes on the advisory banner, as a refused command's would.
      if ("refused" in built) {
        this.#selection = { kind: "idle" };
        appSession().store.advise(built.refused);
        this.#host.redraw();
        return;
      }
      aimed = built.command;
    } else if (target === null && (entry.combos || entry.costUnverified)) {
      // A pick or helper answer narrowed the branches: `example` may name one it ruled out, so the engine builds the
      // command from the narrowed picks (#1242), as for a targeted play. So for an unverified cost, whose `example` may
      // pay nothing (`costUnverified`): a refusal shows the engine's reason.
      const built = this.#freeNarrowed(entry, null, controllerId, aim.costChoices);
      if ("refused" in built) {
        this.#selection = { kind: "idle" };
        appSession().store.advise(built.refused);
        this.#host.redraw();
        return;
      }
      aimed = built.command;
    }
    aimed = withController(aimed, controllerId);
    // The command goes with the question, so its yes sends the pick the player made, not `example` (#1050).
    if (confirmFree) {
      this.#selection = { kind: "confirmingPlay", action: entry, controllerId, command: aimed };
      this.#host.redraw();
      return;
    }
    await this.#send(aimed);
  }

  /**
   * A hand play aimed at `target` that has nothing to pay there, built by the engine with an empty payment, or why the
   * engine refuses it. `example` is only the first variant `legalActions` found, with the payment that variant needed
   * (Make the Call's: the first ally in any discard pile, with hand cards spent for it), so it is never sent in place of
   * the player's own pick (#1050). The command must be aimed at `target`: its host or one of its cost picks.
   */
  #freeAimed(
    game: GameState,
    entry: LegalAction,
    target: InstanceId,
    controllerId: PlayerId | null,
    costChoices: CostChoices | undefined,
  ): { readonly command: Command } | { readonly refused: string } {
    const { perspectiveId } = appSession().store.state;
    if (perspectiveId === null || entry.action.kind !== "playCard" || entry.example.type !== "playCard") {
      return { refused: "this play cannot be aimed there" };
    }
    const attempt = tryPayment(
      game,
      perspectiveId,
      entry.action,
      [],
      {
        target,
        ...(controllerId ? { controllerId } : {}),
        ...optionalSelection(withEntryPayers(entry, mergedCostSelection(entry))),
        ...(costChoices ? { costChoices } : {}),
        ...(entry.example.abilityId ? { abilityId: entry.example.abilityId } : {}),
        ...paymentIntoOf({ into: intoOf(entry) ?? null }),
      },
      gameDeps(),
    );
    if (!attempt.ok) return { refused: attempt.message };
    if (attempt.command.type !== "playCard") return { refused: "this play cannot be aimed there" };
    // The engine aims at the listed variant whose pick is `target`; a command aimed anywhere else is not the player's.
    const { attachToInstanceId, costChoices: picks } = attempt.command;
    const aimedAtTarget =
      attachToInstanceId === target || Object.values(picks ?? {}).some((ids) => ids.includes(target));
    return aimedAtTarget ? { command: attempt.command } : { refused: "this play cannot be aimed there" };
  }

  /** Every `useAbility` entry `legalActions` currently lists for one card, in order. */
  usableAbilitiesFor(instanceId: InstanceId): readonly UsableAbilityAction[] {
    const { legal, peekSeat } = appSession().store.state;
    const actions = peekSeat === null ? legal?.actions : undefined;
    return actions ? abilityActionsFor(actions, instanceId) : [];
  }

  /**
   * A tap on a card in play, while idle: opens it in Inspect, and never uses it. On a table of loose cards a card with
   * an ability to use asks in the yellow box instead, with the table in view; reading the card is one of the answers.
   * A tap used to fire a card's one usable ability on the spot, and since most of those cost "exhaust this card", a
   * stray tap on the hero or an ally exhausted it with no way back — reported from play, more than once. Inspect shows
   * the card's full text and one button per usable ability (`inspectModel.abilities`, `scenes/inspect.ts`), so using
   * one is a deliberate second tap on a button that names it, the same two steps a free hand card already takes.
   */
  onCharacterTap(instanceId: InstanceId): void {
    // A card that takes A for something of its own on this draw (the scheme stack's cards) does that instead.
    const own = this.#host.cardActivate?.(instanceId);
    if (own) {
      own();
      return;
    }
    if (!this.offerCardUses(instanceId)) this.#host.inspect(instanceId);
  }

  /** Asks how to use this card in play; false where its own screen is what a tap opens. */
  offerCardUses(instanceId: InstanceId): boolean {
    const { game, inFlight } = appSession().store.state;
    if (!game || inFlight || this.#readOnly || this.#selection.kind !== "idle") return false;
    if (!this.#host.usesCardsInBox?.() || !this.#guideGate.allowsAbility(instanceId)) return false;
    const abilities = this.usableAbilitiesFor(instanceId);
    if (abilities.length === 0) return false;
    const options = cardUseOptions(game, instanceId, abilities, gameDeps());
    this.#selection = {
      kind: "choosingHandUse",
      instanceId,
      options,
      inPlay: true,
      seats: appSession().store.seatChanges,
    };
    this.#host.redraw();
    return true;
  }

  /** The Inspect sheet's ability picker reports its pick here; it never dispatches itself. */
  useAbilityById(instanceId: InstanceId, abilityId: AbilityId): void {
    if (this.#readOnly) return;
    if (!this.#guideGate.allowsAbility(instanceId)) {
      this.#guideGate.noteInertClick();
      return;
    }
    const entry = this.usableAbilitiesFor(instanceId).find((candidate) => candidate.action.abilityId === abilityId);
    this.#aimedUse = null;
    if (entry) void this.#useAbility(entry);
    // No longer offered: the box that asked is closed already, so it is drawn away.
    else this.#host.redraw();
  }

  /**
   * Triggers one action ability, the same three-step machinery `chooseBasic`
   * / `#commitTarget` already use for basic actions: enter target-select mode
   * when the engine lists more than one legal target, open payment when the
   * engine says it costs something, otherwise dispatch its `example` command
   * straight away. Nothing here decides a target, a price, or legality —
   * `legalActions` and `paymentFor` already did.
   */
  async #useAbility(entry: UsableAbilityAction): Promise<void> {
    if (this.#tryOpenCostHelp(entry, "ability")) return;
    if (this.#tryOpenDiscardChoice(entry)) return;
    if (entry.targets.length > 1) {
      const { game } = appSession().store.state;
      const name = game
        ? abilityLabelOf(game, entry.action.instanceId, entry.action.abilityId, gameDeps())
        : "this ability";
      const picksForCost =
        game !== null &&
        costPickSlot(actionAbilityCost(game, gameDeps(), entry.example.playerId, entry.action)) !== null;
      this.#selection = {
        kind: "targeting",
        action: entry,
        prompt: game && picksForCost ? playAimPrompt(game, gameDeps(), entry) : t("board.aim.forCard", { name }),
      };
      this.#host.redraw();
      return;
    }
    const target = entry.targets[0] ?? null;
    // The one target narrows the branches and X to those that pay with it (`LegalAction.combos`, #1242).
    entry = narrowedByCombos(entry, { target });
    if (this.#tryOpenCostChoice(entry, target, null)) return;
    if (this.#tryOpenInPlayCost(entry, target, null)) return;
    if (entry.needsPayment && this.#openPayment(entry, target)) return;
    // No X is named: the engine's default (the smallest payable X, `LegalAction.costX`) stands in, and a cost with
    // several payable Xs has already asked above. Narrowed by combos, `example` may name a target or a branch the picks
    // ruled out (#1242), so the command is built for the target and the branch left (`#sendFree`); so is an unverified
    // cost's (`costUnverified`), whose `example` may pay nothing.
    if (entry.combos || entry.costUnverified) {
      await this.#sendFree(entry, target);
      return;
    }
    await this.#send(entry.example);
  }

  /**
   * The small "you can do something here" line on a card in play — the one
   * control PLAN.md's Phase 4 open item said the board was missing entirely.
   * Reuses `signal.heal`, the token the palette already spends on "this is a
   * good, legal state" (recover, HP gain, deck-legal), rather than inventing
   * a new one; the leading glyph keeps the affordance readable without color
   * (PLAN.md Phase 4 accessibility, "never color alone"). Hidden mid-decision
   * — while targeting or paying for a *different* action, tapping this card
   * would be intercepted for that instead, and a line promising otherwise
   * would be wrong.
   */
  abilityLine(instanceId: InstanceId): string | null {
    if (this.#readOnly) return null;
    if (this.#selection.kind !== "idle" || !this.#host.marks()?.usableAbilities.has(instanceId)) return null;
    const { game } = appSession().store.state;
    if (!game) return null;
    const abilities = this.usableAbilitiesFor(instanceId);
    if (abilities.length === 0) return null;
    // The card's own name is already on the card, so the line carries the cost —
    // see `abilityShortLabelOf`. "Use" is the fallback for an ability the engine
    // prices at nothing, which is still worth a tap target.
    const text =
      abilities.length === 1
        ? (abilityShortLabelOf(game, instanceId, abilities[0]!.action.abilityId, gameDeps()) ?? "use")
        : `${abilities.length} abilities — tap to see`;
    return `▶ ${text}`;
  }

  /**
   * The line a scheme draws in place of its ability line when the player's form rules the ability out (issue #1339:
   * The Grand Collection's Hero Action as an alter-ego), so the way to use it is on the table and not only in Inspect.
   * Null whenever `abilityLine` would draw, mid-decision, or with nothing refused for form.
   */
  formLockedAbilityLine(instanceId: InstanceId): string | null {
    if (this.#readOnly || this.#selection.kind !== "idle") return null;
    const { game, legal, perspectiveId } = appSession().store.state;
    if (!game || !legal || perspectiveId === null) return null;
    const locked = formLockedAbility(game, legal.actions, perspectiveId, instanceId);
    if (!locked) return null;
    const what = abilityShortLabelOf(game, instanceId, locked.abilityId, gameDeps()) ?? t("refusal.thisAbility");
    return formLockedLine(locked.needs, what);
  }

  /**
   * Why an ability on this card cannot be used right now, one line each, for the abilities the engine refused because a
   * printed condition is unmet (New Labors of Hercules with a Labor card in play). The card's own strips carry them.
   */
  refusedAbilityLines(instanceId: InstanceId): readonly string[] {
    if (this.#readOnly) return [];
    const ids = this.#host.marks()?.refusedAbilities?.get(instanceId);
    const { game, perspectiveId } = appSession().store.state;
    if (!ids || !game || perspectiveId === null) return [];
    return ids.map((id) => refusedAbilityLine(game, instanceId, perspectiveId, id, gameDeps(), ids.length > 1));
  }

  /**
   * Enters discard-choice mode for an action whose cost has a real "discard
   * from your hand" decision in it (`view/discard-choice-model.ts`). Returns
   * false when there is nothing to decide — no such cost, or so few hand
   * cards that `legalActions`'s own default is the only legal answer — so
   * the caller falls through to its usual targeting/payment/dispatch path.
   */
  // A cost with its own `discardFromHand` beside `eachPlayer.discardFromHand` is asked here (the payer's own discard);
  // the engine then asks each paying player for theirs as a PendingChoice.
  #tryOpenDiscardChoice(entry: LegalAction): boolean {
    const { game, perspectiveId } = appSession().store.state;
    if (!game || perspectiveId === null) return false;
    const choice = beginDiscardChoice(game, perspectiveId, entry, gameDeps());
    if (!choice) return false;
    this.#selection = { kind: "choosingDiscard", choice };
    this.#host.redraw();
    return true;
  }

  /** Adds or removes one hand card from the discard choice. A card not offered, or past its cap, is a no-op. */
  toggleDiscardPick(id: InstanceId): void {
    if (this.#readOnly) return;
    if (this.#selection.kind !== "choosingDiscard") return;
    this.#selection = { kind: "choosingDiscard", choice: toggleDiscardChoice(this.#selection.choice, id) };
    this.#host.redraw();
  }

  /** The discard choice as the engine currently sees it, or null outside that mode. */
  discardChoiceView(): DiscardChoiceView | null {
    if (this.#selection.kind !== "choosingDiscard") return null;
    const { game } = appSession().store.state;
    if (!game) return null;
    return buildDiscardChoiceView(game, this.#selection.choice, gameDeps());
  }

  /**
   * Confirms the discard choice: dispatches the exact command the engine
   * just accepted (`discardChoiceView().command`) — the ability's cost paid
   * with the player's own picks and, in the same command, its effects
   * (Shield Toss's "deal 4 damage to X enemies") begin resolving. A "choose
   * X enemies" decision, if the ability needs one, opens as an ordinary
   * `PendingChoice` afterward — the same generic overlay every other card's
   * `chooseTarget` already uses, nothing new here.
   */
  async commitDiscardChoice(): Promise<void> {
    if (this.#readOnly) return;
    const view = this.discardChoiceView();
    if (!view?.command) return;
    await this.#send(view.command);
  }

  /**
   * Enters payment mode for an action. Returns false when the engine says the
   * action needs no payment after all, so the caller can just dispatch it.
   */
  #openPayment(
    entry: LegalAction,
    target: InstanceId | null,
    controllerId: PlayerId | null = null,
    costSelection?: CostSelection,
    costChoices?: CostChoices,
    destinationNote: string | null = null,
  ): boolean {
    const { store } = appSession();
    const { game, perspectiveId } = store.state;
    if (!game || perspectiveId === null) return false;
    const payment = beginPayment(
      game,
      perspectiveId,
      entry.action,
      target,
      gameDeps(),
      controllerId,
      withEntryPayers(entry, mergedCostSelection(entry, costSelection)),
      costChoices,
      entry.example.type === "playCard" ? entry.example.abilityId : undefined,
      intoOf(entry),
    );
    if (!payment) return false;
    // A new payment starts with nothing judged: an abandoned one for the same card must not lend it its look.
    this.#shown = null;
    this.#verdict = null;
    this.#judging = null;
    this.#selection = { kind: "paying", payment: destinationNote ? { ...payment, destinationNote } : payment };
    this.#host.redraw();
    return true;
  }

  /**
   * Opens the either/or branch or "up to N" counter picker for an action whose cost has one
   * (docs/phase7-wave3.md §3.32, §3.36; `view/cost-choice-model.ts`). Returns false when there is nothing to ask —
   * no such cost, or only one legal answer — so the caller falls through to its usual payment/dispatch path.
   */
  #tryOpenCostChoice(
    entry: LegalAction,
    target: InstanceId | null,
    controllerId: PlayerId | null,
    answers: CostSelection = {},
  ): boolean {
    const { game } = appSession().store.state;
    if (!game) return false;
    // Each answer narrows the next question to what pays with it (a branch, the X on it; `LegalAction.combos`, #1242).
    const narrowed = narrowedByCombos(entry, {
      target,
      controllerId,
      ...(answers.branch === undefined ? {} : { branch: answers.branch }),
    });
    const prompt = costChoicePromptFor(game, gameDeps(), narrowed, answers);
    if (!prompt) return false;
    this.#costPromptSerial += 1;
    this.#selection = {
      kind: "choosingCostSelection",
      action: narrowed,
      target,
      controllerId,
      prompt,
      stepIndex: stepperStart(),
      answers,
    };
    this.#host.redraw();
    return true;
  }

  #costPromptSerial = 0;

  /**
   * Counts cost prompts opened. Every prompt of a compound cost is the same selection kind, so a bar focus would carry
   * from one to the next; the board resets it to the first stop when this changes.
   */
  costPromptSerial(): number {
    return this.#costPromptSerial;
  }

  /** The stepper's current value for the open counter prompt, or null outside one. */
  costStepValue(): number | null {
    const s = this.#selection;
    if (s.kind !== "choosingCostSelection" || s.prompt.kind !== "counters") return null;
    return costCountValues(s.prompt)[s.stepIndex] ?? null;
  }

  /** Steps the open prompt's stepper one value (sparse payable values are skipped over), then redraws. */
  stepCostX(delta: number): void {
    const s = this.#selection;
    if (s.kind !== "choosingCostSelection" || s.prompt.kind !== "counters") return;
    this.#selection = { ...s, stepIndex: stepperMove(s.stepIndex, delta, costCountValues(s.prompt).length) };
    this.#host.redraw();
  }

  /** Puts the open prompt's stepper on `value`, one of its own (a quick number), then redraws. */
  setCostX(value: number): void {
    const s = this.#selection;
    if (s.kind !== "choosingCostSelection" || s.prompt.kind !== "counters") return;
    const stepIndex = costCountValues(s.prompt).indexOf(value);
    if (stepIndex < 0) return;
    this.#selection = { ...s, stepIndex };
    this.#host.redraw();
  }

  /** Pays the stepper's held value. */
  async confirmCostStep(): Promise<void> {
    const value = this.costStepValue();
    if (value !== null) await this.chooseCostCounters(value);
  }

  /** The branch/counter prompt open right now, or null outside that mode. */
  costChoiceView(): CostChoicePrompt | null {
    const selection = this.#selection;
    return selection.kind === "choosingCostSelection" || selection.kind === "choosingCounterTypes"
      ? selection.prompt
      : null;
  }

  /**
   * Opens the picker for a cost with a choice among cards in play (`view/in-play-cost-choice.ts`). False when there is
   * nothing to ask: no such cost, or every pick forced, so the caller goes on to payment as before.
   */
  #tryOpenInPlayCost(
    entry: LegalAction,
    target: InstanceId | null,
    controllerId: PlayerId | null,
    costSelection?: CostSelection,
  ): boolean {
    const { game } = appSession().store.state;
    if (!game) return false;
    // The one payable branch when nobody asked which: Confirm's payment step reads its cost, not the first branch's.
    const selection = mergedCostSelection(entry, costSelection);
    const choice = beginInPlayCostChoice(game, gameDeps(), entry, selection);
    if (!choice) return false;
    this.#selection = {
      kind: "choosingInPlayCost",
      choice,
      target,
      controllerId,
      ...(selection ? { costSelection: selection } : {}),
    };
    this.#host.redraw();
    return true;
  }

  /** Picks or puts back one card of the in-play cost. A card not offered, or one past the cap, is a no-op. */
  toggleInPlayPick(id: InstanceId): void {
    if (this.#readOnly || this.#selection.kind !== "choosingInPlayCost") return;
    const { choice, ...rest } = this.#selection;
    this.#selection = { ...rest, choice: toggleInPlayPick(choice, id) };
    this.#host.redraw();
  }

  /** Places one more point of a divided power on this target, or takes one back once every point is placed. */
  tapDivideTarget(id: InstanceId): void {
    if (this.#readOnly || this.#selection.kind !== "dividingPower") return;
    const { game } = appSession().store.state;
    if (!game) return;
    this.#selection = { kind: "dividingPower", choice: tapDivideTarget(game, gameDeps(), this.#selection.choice, id) };
    this.#host.redraw();
  }

  /** The multi-pick footer's Confirm: a divided power is made, or the in-play cost picker moves on. */
  async confirmPick(): Promise<void> {
    if (this.#readOnly) return;
    if (this.#selection.kind !== "dividingPower") return this.confirmInPlayCost();
    const { game } = appSession().store.state;
    const { choice } = this.#selection;
    const command = game ? divideCommand(game, gameDeps(), choice) : null;
    if (!command) return;
    // Every point on one scheme is an undivided thwart, which The Red House lets use ATK (issue #365): ask which.
    const only = choice.shares.length === 1 ? choice.shares[0]!.targetInstanceId : null;
    const stats = game && only !== null ? thwartStatOptions(game, gameDeps(), choice.action, only) : [];
    if (only !== null && stats.length > 1) {
      this.#selection = { kind: "choosingThwartStat", action: choice.action, schemeId: only, options: stats };
      this.#host.redraw();
      return;
    }
    this.#selection = { kind: "idle" };
    await this.#send(command);
  }

  /** The in-play cost picker as the engine's own candidates and the picks so far read, or null outside that mode. */
  inPlayCostView(): InPlayCostChoiceView | null {
    if (this.#selection.kind !== "choosingInPlayCost") return null;
    const { game } = appSession().store.state;
    return game ? inPlayCostChoiceView(game, gameDeps(), this.#selection.choice) : null;
  }

  /**
   * The in-play cost pick as a decision for the choice sheet (`view/local-choice.ts`, issue #991), or null outside that
   * mode or while the engine itself is asking something.
   */
  inPlayCostDecision(): PendingChoice | null {
    if (this.#selection.kind !== "choosingInPlayCost") return null;
    const { game } = appSession().store.state;
    if (!game || game.pendingChoice) return null;
    return inPlayCostPendingChoice(game, gameDeps(), this.#selection.choice);
  }

  /** The in-play cost picker as it would read with these cards picked for the current slot (the sheet's selection). */
  inPlayCostViewFor(ids: readonly string[]): InPlayCostChoiceView | null {
    if (this.#selection.kind !== "choosingInPlayCost") return null;
    const { game } = appSession().store.state;
    return game ? inPlayCostChoiceView(game, gameDeps(), withSlotPicks(this.#selection.choice, ids)) : null;
  }

  /**
   * The choice sheet's answer to `inPlayCostDecision`: these cards for the current slot, then Confirm as the picker's
   * footer did. False when the picks are not an answer the cost takes (a combined total short of its mark), so the
   * sheet stays up.
   */
  async answerInPlayCost(ids: readonly string[]): Promise<boolean> {
    if (this.#readOnly || this.#selection.kind !== "choosingInPlayCost") return false;
    const { game } = appSession().store.state;
    const choice = withSlotPicks(this.#selection.choice, ids);
    if (!game || !slotAnswered(choice, game, gameDeps())) return false;
    this.#selection = { ...this.#selection, choice };
    await this.confirmInPlayCost();
    return true;
  }

  /**
   * Confirm on the in-play cost picker: the next slot of a cost with several, or, on the last, the play continues
   * exactly as any other does, with the picks in place of the engine's default ones: payment when it has one, else
   * the command the engine accepts for them.
   */
  async confirmInPlayCost(): Promise<void> {
    if (this.#readOnly || this.#selection.kind !== "choosingInPlayCost") return;
    const { choice, target, controllerId, costSelection } = this.#selection;
    const { game: current } = appSession().store.state;
    if (!current || !slotAnswered(choice, current, gameDeps())) return;
    if (!isLastSlot(choice)) {
      this.#selection = { ...this.#selection, choice: advanceInPlayCostChoice(choice, current, gameDeps()) };
      this.#host.redraw();
      return;
    }
    const costChoices = costChoicesOf(choice);
    const { action } = choice;
    this.#selection = { kind: "idle" };
    if (this.#openPayment(action, target, controllerId, costSelection, costChoices)) return;
    const { game, perspectiveId } = appSession().store.state;
    if (!game || perspectiveId === null) return;
    const attempt = tryPayment(
      game,
      perspectiveId,
      action.action,
      [],
      {
        target,
        ...(controllerId ? { controllerId } : {}),
        ...optionalSelection(withEntryPayers(action, costSelection)),
        costChoices,
        ...paymentIntoOf({ into: intoOf(action) ?? null }),
      },
      gameDeps(),
    );
    if (attempt.ok) await this.#send(attempt.command);
    else this.#host.redraw();
  }

  /** Picks an either/or cost's branch, then continues exactly as an ordinary play/ability use would. */
  async chooseCostBranch(branch: number): Promise<void> {
    if (this.#readOnly) return;
    await this.#continueWithCostSelection({ branch });
  }

  /**
   * Which counters an "any type" counter cost takes (`counterTypesPromptFor`, review of #1172): the command that waited
   * on it goes on with them named, as it would have gone (`#send`).
   */
  async chooseCostCounterTypes(counterTypes: Readonly<Record<string, number>>): Promise<void> {
    if (this.#readOnly || this.#selection.kind !== "choosingCounterTypes") return;
    const { command, payment } = this.#selection;
    await this.#send(withCounterTypes(command, counterTypes), payment);
  }

  /** Picks how many counters an "up to N" cost removes, then continues as usual. */
  async chooseCostCounters(counters: number): Promise<void> {
    if (this.#readOnly) return;
    // The same number picker asks a cost's X (`selects: "x"`, #1172).
    const asksX =
      this.#selection.kind === "choosingCostSelection" &&
      this.#selection.prompt.kind === "counters" &&
      this.#selection.prompt.selects === "x";
    await this.#continueWithCostSelection(asksX ? { x: counters } : { counters });
  }

  async #continueWithCostSelection(costSelection: CostSelection): Promise<void> {
    if (this.#selection.kind !== "choosingCostSelection") return;
    const { action, target, controllerId } = this.#selection;
    // Keep the earlier answers, and ask the next prompt the cost still owes (branch, then counters, then X) before
    // anything is paid or sent; Cancel at any step drops the whole play.
    const answered: CostSelection = { ...this.#selection.answers, ...costSelection };
    this.#selection = { kind: "idle" };
    if (this.#tryOpenCostChoice(action, target, controllerId, answered)) return;
    costSelection = answered;
    if (this.#tryOpenInPlayCost(action, target, controllerId, costSelection)) return;
    if (this.#openPayment(action, target, controllerId, costSelection)) return;
    // Nothing to pay (a free branch, or a fixed cost the engine already sizes) — build the command directly, the
    // same way a free card's own confirm path does, rather than opening a payment mode with nothing to spend.
    const { store } = appSession();
    const { game, perspectiveId } = store.state;
    if (!game || perspectiveId === null) return;
    const attempt = tryPayment(
      game,
      perspectiveId,
      action.action,
      [],
      {
        target,
        ...(controllerId ? { controllerId } : {}),
        ...optionalSelection(withEntryPayers(action, mergedCostSelection(action, costSelection))),
        ...paymentIntoOf({ into: intoOf(action) ?? null }),
      },
      gameDeps(),
    );
    if (attempt.ok) await this.#send(attempt.command);
    // Refused: the picker is already closed, so redraw rather than leave its bar on screen with buttons that do nothing.
    else this.#host.redraw();
  }

  /** Tapping a card during payment spends it, if the engine listed it as spendable. */
  #spendByInstance(id: InstanceId): void {
    if (this.#selection.kind !== "paying") return;
    const optionId = cardTapOption(this.#selection.payment, id);
    if (optionId) this.#togglePayment(optionId);
  }

  /**
   * The Inspect overlay's "Use as resource"/"Pay with" button (docs/phase4-screen-gaps.md §3 "W8"): spends a card
   * for the payment currently open, exactly as tapping it on the board during payment mode would. Returns whether
   * a payment was open and this card was one of its sources — Inspect uses that to decide whether the button did
   * anything, since it closes itself either way and has no other way to report failure. No-op, and returns false,
   * outside payment mode or read-only mode: never opens a payment of its own (that's the Board's own tap-to-play
   * path, `playCard`) and never spends a card the engine hasn't already listed as spendable.
   */
  payWithCard(id: InstanceId): boolean {
    if (this.#readOnly || this.#selection.kind !== "paying") return false;
    const optionId = cardTapOption(this.#selection.payment, id);
    if (!optionId) return false;
    this.#togglePayment(optionId);
    return true;
  }

  /**
   * Spends or un-spends one source by its option id. The engine re-judges the
   * whole selection. Public for the payment strip, where a card offering two
   * resource abilities is two tiles and a tap must mean one of them.
   */
  togglePaymentOption(optionId: string): void {
    if (this.#readOnly) return;
    this.#togglePayment(optionId);
  }

  /** Spends or un-spends one source. The engine re-judges the whole selection. */
  #togglePayment(optionId: string): void {
    if (this.#selection.kind !== "paying") return;
    // The view decides what is held (an overpay-only source before the cost is covered), never this scene. It holds
    // it by these picks' own verdict: a tap on one while they are still judged waits for it.
    const view = this.paymentView();
    const source = view?.sources.find((candidate) => candidate.optionId === optionId);
    if (view?.judging && source?.overpayOnly && !source.spent) {
      void this.#toggleWhenJudged(optionId, this.#selection.payment);
      return;
    }
    if (source?.lockedReason) return;
    const { game, perspectiveId } = appSession().store.state;
    if (!game || perspectiveId === null) return;
    const offered = offerPick(game, perspectiveId, this.#selection.payment, optionId, gameDeps());
    this.#selection = { kind: "paying", payment: togglePayment(offered, optionId) };
    this.#host.redraw();
  }

  async #toggleWhenJudged(optionId: string, payment: PaymentState): Promise<void> {
    const view = await this.#judgedPaymentView(payment);
    if (view && !view.judging) this.#togglePayment(optionId);
  }

  /** The X picker's minus (-1) and plus (+1): the payment is priced again at the new X, the picked sources kept where valid. */
  stepX(delta: number): void {
    if (this.#readOnly || this.#selection.kind !== "paying") return;
    const { payment } = this.#selection;
    if (payment.x === undefined) return;
    const { game, perspectiveId } = appSession().store.state;
    if (!game || perspectiveId === null) return;
    this.#selection = {
      kind: "paying",
      payment: setPaymentX(game, perspectiveId, payment, payment.x + delta, gameDeps()),
    };
    this.#host.redraw();
  }

  /** Names or un-names one `playCostReduction` ability on the play (docs/phase7-wave3.md §3.20). */
  toggleCostReduction(option: CostReductionOption): void {
    if (this.#readOnly || this.#selection.kind !== "paying") return;
    this.#selection = { kind: "paying", payment: toggleCostReduction(this.#selection.payment, option) };
    this.#host.redraw();
  }

  /** The payment as the engine currently sees it, or null outside payment mode. */
  paymentView(): PaymentView | null {
    if (this.#selection.kind !== "paying") return null;
    const { store } = appSession();
    const { game, perspectiveId } = store.state;
    if (!game || perspectiveId === null) return null;
    const { payment } = this.#selection;
    const subject =
      payment.action.kind === "playCard" || payment.action.kind === "useAbility" ? payment.action.instanceId : null;
    const headline = [
      subject ? cardName(game, subject) : paymentSubjectWords(payment.action),
      payment.target ? `→ ${cardName(game, payment.target)}` : null,
    ]
      .filter(Boolean)
      .join(" ");
    const verdict = this.#verdictFor(payment, perspectiveId);
    if (verdict) this.#shown = { action: payment.action, verdict };
    const shown = this.#shown?.action === payment.action ? this.#shown.verdict : null;
    return paymentView(game, perspectiveId, payment, headline, gameDeps(), verdict, shown);
  }

  /**
   * The verdict for these exact picks at the current version, or null while it is being judged (and the request for it
   * sent). An in-thread host answers at once.
   */
  #verdictFor(payment: PaymentState, playerId: PlayerId): PaymentVerdict | null {
    const { store } = appSession();
    const { version, game } = store.state;
    const key: PaymentKey = { payment, playerId, version, game };
    if (this.#verdict && sameKey(this.#verdict, key)) return this.#verdict.verdict;
    const now = store.judgePaymentNow(playerId, payment);
    if (now) {
      this.#verdict = { ...key, verdict: now.verdict };
      return now.verdict;
    }
    if (this.#judging && sameKey(this.#judging, key)) return null;
    const done: Promise<void> = store.judgePayment(playerId, payment).then(
      (judged) => {
        if (this.#judging?.done !== done) return;
        this.#judging = null;
        // Judged at another version (the game moved on): the next draw asks again for the version it shows.
        const now = appSession().store.state;
        if (judged.version !== version || now.version !== version || now.game !== game) return;
        this.#verdict = { ...key, verdict: judged.verdict };
        if (this.#selection.kind !== "paying" || this.#selection.payment !== payment) return;
        // The bar already shows the verdict on the picks before; a board redraw is only worth it when this one reads
        // differently (a full redraw is the costliest thing a tap does on a slow tablet).
        const before = this.#shown?.action === payment.action ? this.#shown.verdict : null;
        this.#shown = { action: payment.action, verdict: judged.verdict };
        if (!before || !sameReading(before, judged.verdict)) this.#host.redraw();
      },
      (cause: unknown) => {
        if (this.#judging?.done !== done) return;
        this.#judging = null;
        // Said on the bar rather than left judging: Pay stays off with the reason, and the next pick asks again.
        const message = cause instanceof Error ? cause.message : String(cause);
        const verdict = { command: null, blockedBy: `Couldn't check this payment: ${message}`, covered: false };
        this.#verdict = { ...key, verdict };
        if (this.#selection.kind === "paying" && this.#selection.payment === payment) this.#host.redraw();
      },
    );
    this.#judging = { ...key, done };
    return null;
  }

  /**
   * The payment view once the engine has judged `payment`, the picks on screen when the player pressed: Pay never acts
   * on a verdict for older picks, and null when the picks changed while it waited.
   */
  async #judgedPaymentView(payment: PaymentState): Promise<PaymentView | null> {
    for (let asked = 0; ; asked += 1) {
      if (this.#selection.kind !== "paying" || this.#selection.payment !== payment) return null;
      const view = this.paymentView();
      const pending = this.#judging;
      if (!view?.judging || !pending || asked === JUDGE_RETRIES) return view;
      await pending.done;
    }
  }

  async commitPayment(): Promise<void> {
    if (this.#readOnly) return;
    if (this.#selection.kind !== "paying" || this.#committing) return;
    // One press at a time: a second tap while the first waits for its verdict would raise the Hold on prompt twice.
    this.#committing = true;
    let payment: PaymentView | null;
    try {
      payment = await this.#judgedPaymentView(this.#selection.payment);
    } finally {
      this.#committing = false;
    }
    if (!payment?.command) return;
    const trigger: HintTrigger = { kind: "confirmPayment", payment };
    const hint = this.#hintsFor(trigger)[0];
    if (hint) {
      this.#host.holdOn(hint, {
        // "Change payment": nothing to dispatch — closing the overlay already leaves payment mode open exactly
        // as it was (`#runHintSafe`'s own doc comment), so the player picks different sources on their own.
        onSafe: () => this.#runHintSafe(hint, trigger),
        onAnyway: () => void this.#finishPayment(),
      });
      return;
    }
    await this.#finishPayment();
  }

  /** Payment's own alliance-help check and dispatch, run after guided mode's own hint has already had its say. */
  async #finishPayment(): Promise<void> {
    if (this.#selection.kind !== "paying") return;
    const payment = this.paymentView();
    if (!payment?.command) return;
    // A payment that spends another seat's card (RRG 1.8 "Alliance", p. 6) or hands one of them a part of the cost
    // (`costSelection.paidBy`): each of those players agrees to their own share before the command goes anywhere
    // (docs/phase7-wave4.md §4 Q10). Hot-seat: `allianceHelpersOf`'s own doc comment on why this is a same-device prompt.
    // Judged as the THW thwart (the payment's command is built from the action and target alone); the stat changes no
    // cost, and `thwartStatOptions` only offered ATK where the engine takes it.
    const { command } = payment;
    const withStat: Command =
      this.#selection.payment.useAtk && command.type === "basicThwart" ? { ...command, useAtk: true } : command;
    await this.#send(withStat, this.#selection.payment);
  }

  /**
   * Sends a command, after each other player it takes something from has agreed: their hand or resource cards a
   * payment spends (`allianceHelpersOf`), the cards it names as cost picks, and the parts of the cost handed to them
   * (`consentHelpersOf`). A command that touches only the payer's own things goes straight out.
   */
  async #send(command: Command, payment: PaymentState | null = null): Promise<void> {
    const { game, perspectiveId } = appSession().store.state;
    // Every way a play or an ability use is sent passes here, so its "remove a counter of any type" cost is asked here:
    // which counters go is the payer's (Energy Surge; review of #1172), once its picks and payment are made.
    const counterTypes = game ? counterTypesPromptFor(game, gameDeps(), command) : null;
    if (counterTypes) {
      this.#selection = { kind: "choosingCounterTypes", command, payment, prompt: counterTypes };
      this.#host.redraw();
      return;
    }
    const helpers =
      game && perspectiveId !== null
        ? consentHelpersOf(game, perspectiveId, command, payment ? allianceHelpersOf(game, perspectiveId, payment) : [])
        : [];
    if (helpers.length === 0) {
      this.#selection = { kind: "idle" };
      await this.#dispatch(command);
      return;
    }
    this.#selection = { kind: "confirmingAllianceHelp", payment, command, helpers, approved: [] };
    this.#host.redraw();
  }

  /** The helper currently being asked, or null outside that mode — `#drawAllianceHelpBar`'s own input. */
  allianceHelpView(): AllianceHelpView | null {
    if (this.#selection.kind !== "confirmingAllianceHelp") return null;
    const { game } = appSession().store.state;
    if (!game) return null;
    const { helpers, approved } = this.#selection;
    const helper = helpers[approved.length];
    if (helper === undefined) return null;
    return {
      playerId: helper.playerId,
      heroName: seatIdentityName(game, helper.playerId),
      cardNames: helper.instanceIds.map((id) => cardName(game, id)),
      partNames: helper.parts.map(costPartDid),
      remaining: helpers.length - approved.length,
      total: helpers.length,
    };
  }

  /** The current helper hands the controller back: their contribution is approved. Sends the command once every helper has approved. */
  async approveAllianceHelp(): Promise<void> {
    if (this.#readOnly || this.#selection.kind !== "confirmingAllianceHelp") return;
    const { payment, command, helpers, approved } = this.#selection;
    const helper = helpers[approved.length];
    if (helper === undefined) return;
    const nextApproved = [...approved, helper.playerId];
    if (nextApproved.length < helpers.length) {
      this.#selection = { kind: "confirmingAllianceHelp", payment, command, helpers, approved: nextApproved };
      this.#host.redraw();
      return;
    }
    this.#selection = { kind: "idle" };
    await this.#dispatch(command);
  }

  /**
   * The current helper says no. RRG 1.8 "Alliance" (p. 6) makes each contribution that player's own choice, so
   * declining doesn't end the play — it returns the payer to payment selection with the same picks, so they can
   * choose different cards to spend instead (docs/phase7-wave4.md §4 Q10). A command with no payment to go back to
   * (an ability with no resource cost, a discard pick) is dropped, and the player starts the use again.
   */
  declineAllianceHelp(): void {
    if (this.#readOnly || this.#selection.kind !== "confirmingAllianceHelp") return;
    const { payment } = this.#selection;
    this.#selection = payment ? { kind: "paying", payment } : { kind: "idle" };
    this.#host.redraw();
  }

  /**
   * Opens the "who pays?" questions of an ability whose cost any player may help pay (`LegalAction.costHelp`). False
   * when there is nothing to ask (no shareable part, or only the user can pay it), so the use goes on as before.
   * The answered entry is what `#playEntry` / `#useAbility` continue with, so the question is asked once.
   */
  #tryOpenCostHelp(
    entry: LegalAction,
    resume: "ability" | { readonly play: { readonly confirmFree: boolean } },
  ): boolean {
    if (!entry.costHelp || this.#helpAnswered.has(entry)) return false;
    const { game } = appSession().store.state;
    if (!game) return false;
    const prompts = costHelpPromptsFor(game, entry, gameDeps());
    if (prompts.length === 0) return false;
    this.#selection = { kind: "choosingCostHelp", entry, prompts, answers: [], resume };
    this.#host.redraw();
    return true;
  }

  /** Entries whose questions are answered: asked once per use, not again at each later step. */
  readonly #helpAnswered = new WeakSet<LegalAction>();

  /** The question open now ("Who takes the damage?") with who can answer it, or null outside that mode. */
  costHelpView(): CostHelpPrompt | null {
    if (this.#selection.kind !== "choosingCostHelp") return null;
    return this.#selection.prompts[this.#selection.answers.length] ?? null;
  }

  /** Answers the open question: `payerId` pays that part. The last answer carries the use on. */
  async chooseCostHelper(payerId: PlayerId): Promise<void> {
    if (this.#readOnly || this.#selection.kind !== "choosingCostHelp") return;
    const { entry, prompts, answers, resume } = this.#selection;
    const prompt = prompts[answers.length];
    if (!prompt || !prompt.options.some((option) => option.playerId === payerId)) return;
    const next = [...answers, [prompt.part, payerId] as const];
    if (next.length < prompts.length) {
      // The next question offers only the payers that pay with the answers so far (`LegalAction.combos`, #1242).
      const narrowed = prompts.map((later, index) =>
        index === next.length ? narrowedHelpPrompt(entry, later, next) : later,
      );
      this.#selection = { ...this.#selection, prompts: narrowed, answers: next };
      this.#host.redraw();
      return;
    }
    // Who pays narrows the seats, targets and branches offered next to those that pay with them (#1242).
    const answered = narrowedByCombos(withCostHelpAnswers(entry, next), { payers: Object.fromEntries(next) });
    this.#helpAnswered.add(answered);
    this.#selection = { kind: "idle" };
    if (resume === "ability") void this.#useAbility(answered as UsableAbilityAction);
    else await this.#playEntry(answered, resume.play.confirmFree);
  }

  /**
   * Undo (`view/undo.ts`): what the action bar's Undo button offers right now, or null when it isn't offered at all
   * (someone else's turn, an off-turn seat on show, a choice open). While any selection is open (a payment, a cost
   * choice, the cost-help prompt, the consent walk, an aim, the X stepper, the Hunted sheet, a which-one sheet) it is
   * offered greyed with the reason "finish or cancel what you're doing first": Escape / Cancel closes the selection
   * and only that, so Undo never does both (the QA's F2: Z cancelled a payment and took the move before it back).
   */
  undoOffer(): UndoOffer | null {
    const { game, perspectiveId, commandTrail, offTurnSeat, config } = appSession().store.state;
    if (!game || !perspectiveId || offTurnSeat !== null) return null;
    // An Epic table (#882): the pod has already heard its moves, so a rewind past them is refused. Greyed, with why.
    if (config?.epic) {
      return game.outcome || game.pendingChoice ? null : { kind: "unavailable", reason: "epic.undo.no" };
    }
    // A seated guest never rewinds: in a Host control room Undo asks the host, in a Strict one it says who turned it off.
    // It is offered only while the acting hero is one this device holds (any other hero is not the guest's to undo).
    const seat = seatContext();
    if (seat?.seatGame) {
      if (game.outcome || game.pendingChoice) return null;
      if (!seatOfPlayerIn(seat.room, perspectiveId)?.mine) return null;
      const policy = seatUndoPolicyOf(seat.room.settings);
      // Each player undoes their own moves: offered exactly as single player's Undo is (back to a draw or reveal, or the
      // start of the turn), and done by the host's device at once (GarethMagis, 2026-11-25).
      if (policy === "own") {
        const own = undoOf(commandTrail, game, perspectiveId, { pastReveals: false });
        if (!own) return null;
        return own.kind === "available" && own.revealed !== true
          ? { kind: "ask", own: { target: own.target } }
          : own.kind === "unavailable"
            ? own
            : { kind: "unavailable", reason: UNDO_REASONS.revealed };
      }
      // Ask only under the "ask" policy; Host only and Off say why where Undo would be (#904).
      return policy === "ask" ? { kind: "ask" } : { kind: "unavailable", reason: seatUndoReason(seat.room.settings) };
    }
    // A lobby room that turned Undo off (Strict rules, or the host's Undo setting): Undo stays on the bar, greyed, with why.
    if (roomUndoOffOf(config)) {
      return game.outcome || game.pendingChoice ? null : { kind: "unavailable", reason: undoOffReason(config) };
    }
    // Nevermind after End turn (`view/end-turn-takeback.ts`): the next hero's turn has just begun and nothing else has
    // happened, so the same Undo button takes the End turn back to the hero who pressed it.
    const handover = handoverTakebackOf(commandTrail, game);
    const offer: UndoOffer | null =
      handover &&
      game.step.phase === "player" &&
      game.step.kind === "turn" &&
      game.step.activePlayerId === perspectiveId
        ? { kind: "available", ...handover }
        : undoOf(commandTrail, game, perspectiveId, undoRules());
    if (offer && this.#selection.kind !== "idle") return { kind: "unavailable", reason: UNDO_REASONS.selecting };
    return offer;
  }

  /**
   * The line the board draws beside Undo, or null: the notice of a press / Z / an undo just made, else the reason
   * Undo is greyed while the pointer is on it or the keyboard focus is.
   */
  undoWhy(): string | null {
    if (this.#undoNotice) return this.#undoNotice();
    if (!this.#undoHover && !this.#undoFocus) return null;
    const offer = this.undoOffer();
    return offer?.kind === "unavailable" ? t(offer.reason) : null;
  }

  /** The pointer entered or left the Undo button. No redraw: the bar toggles its own label (a redraw would destroy the button under the pointer). */
  setUndoHover(over: boolean): void {
    this.#undoHover = over;
  }

  /** Keyboard focus moved onto or off the Undo button (the board redraws right after). */
  setUndoFocus(on: boolean): void {
    this.#undoFocus = on;
  }

  /** Shows `text` beside Undo for a few seconds. */
  #noteUndo(text: () => string): void {
    if (this.#undoNoticeTimer !== null) clearTimeout(this.#undoNoticeTimer);
    this.#undoNotice = text;
    this.#undoNoticeTimer = setTimeout(() => {
      this.#undoNoticeTimer = null;
      this.#undoNotice = null;
      this.#host.redraw();
    }, UNDO_NOTICE_MS);
    this.#host.redraw();
  }

  /** Stops the notice timer when the board goes away. */
  dispose(): void {
    if (this.#undoNoticeTimer !== null) clearTimeout(this.#undoNoticeTimer);
    this.#undoNoticeTimer = null;
    this.#undoNotice = null;
  }

  /**
   * Takes back the active hero's last move this turn, when `undoOffer` allows it, and says what it took back
   * ("Undid: played Backflip"). A press (or Z, or Enter) while it is greyed says why instead. One undo at a time: a
   * second press while one is in flight, or in the moment after one, is ignored, so two undos are two deliberate steps.
   */
  async undo(): Promise<void> {
    // The guest's ask goes to the host, which undoes the acting hero's last move; it is offered on my own hero's turn only.
    const asked = this.undoOffer();
    if (asked?.kind === "ask") {
      if (asked.own) {
        // Each player: bound to the table this guest sees, one at a time (#1019 review). The host's device does it
        // only while its table still matches, so a move of this guest's still on its way is never the one taken back.
        if (this.#undoing || roomState().myRequest?.status === "waiting") return;
        const { version, inFlight, commandTrail } = appSession().store.state;
        if (inFlight) return;
        const bound = bindUndo(commandTrail, version, asked.own.target);
        if (!bound) return;
        const epoch = activeSeat()?.epoch;
        askHost("undo", "", { ...bound, ...(epoch === undefined ? {} : { epoch }) });
        this.#noteUndo(() => t("ask.undoOwnSent"));
        return;
      }
      askHost("undo");
      this.#noteUndo(() => t("ask.undoSent"));
      return;
    }
    if (this.#readOnly) return;
    // A guided step teaching one control keeps Undo inert, the same as any other control it doesn't name.
    if (this.#guideGate.current !== null) {
      this.#guideGate.noteInertClick();
      return;
    }
    const offer = this.undoOffer();
    if (!offer || offer.kind === "ask") return;
    if (offer.kind === "unavailable") {
      this.#noteUndo(() => t(offer.reason));
      return;
    }
    if (this.#undoing || Date.now() < this.#undoSettledAt + UNDO_COOLDOWN_MS) return;
    // The version the target was worked out from: a dialog may delay the rewind, and a seat's move landing meanwhile refuses it.
    const fromVersion = appSession().store.state.version;
    if (offer.revealed) {
      if (!(await this.#acknowledgeAdjusting())) return;
      // The table may have moved while the warning was up: take back only what was offered.
      const still = this.undoOffer();
      if (still?.kind !== "available" || still.target !== offer.target) return;
      if (this.#undoing || Date.now() < this.#undoSettledAt + UNDO_COOLDOWN_MS) return;
    }
    this.#undoing = true;
    try {
      const { game } = appSession().store.state;
      const what = (): string =>
        game ? undoneSummary(offer.command, (id) => cardName(game, id)) : t("undo.did.lastMove");
      const adjusted = offer.revealed === true;
      if (await appSession().store.rewindTo(offer.target, { adjusted, fromVersion }))
        this.#noteUndo(() => t("undo.notice", { what: what() }));
    } finally {
      this.#undoing = false;
      this.#undoSettledAt = Date.now();
    }
  }

  /**
   * The player's go-ahead to step outside the rules (issue #791): asked only while the game still counts, so a game
   * already adjusted takes its next Undo past a reveal without asking again. Resolves false when they cancel, and
   * true at once on a host with no warning to show.
   */
  #acknowledgeAdjusting(): Promise<boolean> {
    if (
      appSession().store.state.adjusted ||
      roomCheatsOf(appSession().settings, appSession().store.state.config).undoPastTurn === "allow" ||
      !this.#host.confirmAdjustGame
    ) {
      return Promise.resolve(true);
    }
    const ask = this.#host.confirmAdjustGame.bind(this.#host);
    return new Promise((resolve) => {
      ask(
        t("undo.warn.pastReveal"),
        t("undo.warn.anyway"),
        () => resolve(true),
        () => resolve(false),
      );
    });
  }

  /**
   * Every point Undo could reach by pressing it again and again (`undoTargetsOf`), newest first: the Pause log's
   * "Jump to a moment" offers these and nothing else. Empty whenever Undo itself isn't available.
   */
  undoTargets(): readonly number[] {
    if (this.#readOnly || this.#guideGate.current !== null) return [];
    if (this.undoOffer()?.kind !== "available") return [];
    const { game, perspectiveId, commandTrail } = appSession().store.state;
    if (!game || !perspectiveId) return [];
    return undoTargetsOf(commandTrail, game, perspectiveId, undoRules());
  }

  /**
   * Undo pressed as many times as it takes to get back to `target` (one of `undoTargets`), in one rewind, with the
   * same notice and the same one-at-a-time guard as Undo. False when `target` isn't reachable or nothing was undone.
   */
  async undoTo(target: number): Promise<boolean> {
    // A guest's seat game never rewinds on its own (#881): the host takes moves back.
    if (seatNoRewind()) return false;
    const targets = this.undoTargets();
    const steps = targets.indexOf(target) + 1;
    if (steps === 0) return false;
    if (this.#undoing || Date.now() < this.#undoSettledAt + UNDO_COOLDOWN_MS) return false;
    // Any step on the way that takes back a draw, reveal or random pick marks the game adjusted (issue #791).
    const { game: now, perspectiveId, commandTrail } = appSession().store.state;
    const adjusted =
      !!now &&
      !!perspectiveId &&
      undoStepsOf(commandTrail, now, perspectiveId, undoRules())
        .slice(0, steps)
        .some((step) => step.revealed);
    if (adjusted) {
      if (!(await this.#acknowledgeAdjusting())) return false;
      if (!this.undoTargets().includes(target)) return false;
      if (this.#undoing || Date.now() < this.#undoSettledAt + UNDO_COOLDOWN_MS) return false;
    }
    this.#undoing = true;
    try {
      const offer = this.undoOffer();
      const { game } = appSession().store.state;
      const what = (): string =>
        steps > 1
          ? tPlural("undo.moves", steps)
          : game && offer?.kind === "available"
            ? undoneSummary(offer.command, (id) => cardName(game, id))
            : t("undo.did.lastMove");
      if (!(await appSession().store.rewindTo(target, { adjusted }))) return false;
      this.#noteUndo(() => t("undo.notice", { what: what() }));
      return true;
    } finally {
      this.#undoing = false;
      this.#undoSettledAt = Date.now();
    }
  }

  async dispatchExample(kind: BasicAction): Promise<void> {
    if (this.#readOnly) return;
    if (!this.#guideGate.allowsAction(kind)) {
      this.#guideGate.noteInertClick();
      return;
    }
    const entry = this.#legalFor(kind);
    if (!entry) return;
    if (kind === "endTurn") {
      const trigger: HintTrigger = { kind: "endTurn" };
      const hint = this.#hintsFor(trigger)[0];
      if (hint) {
        this.#host.holdOn(hint, {
          onSafe: () => this.#runHintSafe(hint, trigger),
          onAnyway: () => void this.#finishEndTurn(kind, entry),
        });
        return;
      }
    }
    await this.#finishEndTurn(kind, entry);
  }

  /**
   * End turn's existing "Confirm before ending turn" check (Settings), run after guided mode's own hint has
   * already had its say — or found nothing to say (`docs/guided-mode.md` §3.5, "Confirm-before-end-turn stays
   * separate" — both can show in sequence, neither replaces the other).
   */
  async #finishEndTurn(kind: BasicAction, entry: LegalAction): Promise<void> {
    if (kind === "endTurn") {
      const { game, legal } = appSession().store.state;
      // A hand size under 4 always asks (issue #150); what's still open asks only with the setting on.
      const smallHand = game && legal ? smallHandSizeConfirmOf(game, legal.playerId, gameDeps()) : null;
      const confirm =
        game && legal && appSession().settings.confirmBeforeEndTurn
          ? endTurnConfirmOf(game, legal.actions, legal.playerId)
          : null;
      if (smallHand || confirm) {
        const sentence = [smallHand, confirm?.sentence].filter((part) => part).join("\n\n");
        const send = (): void => void this.#dispatch(entry.example);
        if (smallHand) this.#host.confirmEndTurn(sentence, send, t("confirm.smallHandTitle"));
        else this.#host.confirmEndTurn(sentence, send);
        return;
      }
    }
    await this.#dispatch(entry.example);
  }

  /**
   * Every hint `guide-hints.ts#hintsFor` raises for `trigger` right now, most relevant first — empty outside a
   * live game, in read-only mode, or when the guide level/silenced keys say to stay quiet (that filtering is
   * `hintsFor`'s own job, not this controller's).
   */
  #hintsFor(trigger: HintTrigger): readonly Hint[] {
    if (this.#readOnly) return [];
    const { game, perspectiveId, legal } = appSession().store.state;
    if (!game || perspectiveId === null) return [];
    return hintsFor(
      {
        state: game,
        deps: gameDeps(),
        playerId: perspectiveId,
        trigger,
        ...(legal?.playerId === perspectiveId ? { legal: legal.actions } : {}),
      },
      guidePrefs(),
    );
  }

  /**
   * A hint's safe action (`docs/guided-mode.md` §4 G9b): "Thwart first" and "Flip to alter-ego"/"Stay in hero
   * form" go through the same controller path the Thwart/Flip buttons do, so the engine — not this switch —
   * still decides targets and legality. `wastedPay`'s safe action has nothing to dispatch: closing the overlay
   * already leaves payment mode open exactly as it was, so the player can change their own picks.
   */
  #runHintSafe(hint: Hint, trigger: HintTrigger): void {
    switch (hint.key) {
      case "schemeFinish":
      case "schemeClose":
        this.chooseBasic("thwart");
        return;
      case "lethal":
        this.#flipSafely();
        return;
      case "flipDanger":
        // "flip" trigger: cancel the flip outright, staying in hero form — nothing to dispatch. "endTurn"
        // trigger: the player is already in alter-ego, so the safe move is flipping back to hero before the
        // villain phase.
        if (trigger.kind === "endTurn") this.#flipSafely();
        return;
      case "wastedPay":
        return;
    }
  }

  /**
   * The one choke point every mutating path above funnels through — guarded
   * on its own, not only at each of those call sites, so read-only mode holds
   * even if a future caller reaches this some other way.
   */
  async #dispatch(command: Command): Promise<void> {
    if (this.#readOnly) return;
    const aimed = this.#aimedUse;
    this.#aimedUse = null;
    const dropped =
      command.type === "useAbility" &&
      command.cardInstanceId === aimed?.source &&
      command.abilityId === aimed.abilityId;
    const asked = this.#exhaustAllowed(command, dropped);
    if (asked && !(await asked)) {
      // Callers have already cleared their selection, so redraw to drop the payment bar and target highlights.
      this.#host.redraw();
      return;
    }
    const { store } = appSession();
    const before = store.state.version;
    // While a use is still on its way the store takes nothing else, and the target it was dropped on stays its own.
    if (!store.state.inFlight) this.#sentAim = dropped ? { ...aimed, choiceId: null } : null;
    await store.dispatch(command);
    // A rejection doesn't change the version, so redraw to show the message.
    if (store.state.version === before) this.#host.redraw();
  }

  /**
   * "Exhaust <hero>?" (`view/exhaust-before-defense.ts`): a promise that is false when the player backs out of a
   * command that would exhaust the hero the villain's coming attack needs ready; null when nothing warns. `aimed`: its
   * target is chosen already, so guard has nothing to warn of.
   */
  #exhaustAllowed(command: Command, aimed: boolean): Promise<boolean> | null {
    const { game } = appSession().store.state;
    const host = this.#host;
    if (!game || !host.confirmExhaust) return null;
    const ask = host.confirmExhaust.bind(host);
    // A stunned or confused character's labelled play is cancelled whole (#1589; RRG 1.8 "Labeled Ability", p. 26):
    // that outweighs the warnings below, which are about what the play would still do. A guide step stays out of it.
    const status = host.guideStepActive?.() ? null : statusCancelWarningOf(game, gameDeps(), command);
    if (status)
      return new Promise((resolve) => {
        ask(
          status.title,
          status.sentence,
          t("confirm.statusCancelAnyway"),
          () => resolve(true),
          () => resolve(false),
        );
      });
    const exhaust = exhaustBeforeDefenseOf(game, gameDeps(), command);
    // RRG 1.8 Guard p.21 (blocks attacks on villains only); Initiating Abilities p.24 step 2 (a valid target must exist
    // before paying); the target is picked after paying (step 6; ruling #175, May 10, 2024).
    const guard =
      exhaust || aimed || host.guideStepActive?.()
        ? null
        : guardAttackWarningOf(game, gameDeps(), command, this.#guardWarned);
    // Once per guard minion per game, whether the player confirms or cancels. One that went away unanswered (a
    // teammate's command, another seat shown) was maybe never read: it is asked again.
    const answered = (): void => void (guard && this.#guardWarned.add(guard.guardInstanceId));
    const warning = exhaust ?? guard;
    if (!warning) return null;
    return new Promise((resolve) => {
      ask(
        exhaust ? t("confirm.exhaustHeroTitle", { hero: exhaust.heroName }) : t("confirm.guardAttackTitle"),
        warning.sentence,
        exhaust ? t("confirm.exhaustAnyway") : t("confirm.guardAttackAnyway"),
        () => {
          answered();
          resolve(true);
        },
        (unanswered) => {
          if (!unanswered) answered();
          resolve(false);
        },
      );
    });
  }

  /** True while some character's `action` is still waiting on its targets (`view/pending-targets.ts`). */
  #targetsLoading(action: "attack" | "thwart"): boolean {
    const kind = BASIC_TO_KIND[action];
    const { store } = appSession();
    const actions = store.state.peekSeat === null ? store.state.legal?.actions : undefined;
    return actions
      ? legalEntriesOf(actions).some((entry) => entry.action.kind === kind && entry.targetsPending)
      : false;
  }

  #legalEntries(): readonly LegalAction[] {
    const { store } = appSession();
    // While a teammate's side is only being looked at (`peekSeat`), the table offers nothing to do.
    const actions = store.state.peekSeat === null ? store.state.legal?.actions : undefined;
    // A basic power whose targets are still being worked out is not offered yet (`view/pending-targets.ts`, #1365):
    // its one listed target is not a decision, and aiming at it would skip the choice among the others.
    return actions ? readyEntries(legalEntriesOf(actions)) : [];
  }

  #legalFor(action: BasicAction): LegalAction | undefined {
    const kind = BASIC_TO_KIND[action];
    return this.#legalEntries().find((entry) => entry.action.kind === kind);
  }
}

/** The verb in "Choose a target for Spider-Man's recover", for the basic powers other than attack and thwart. */
const AIM_VERBS: Readonly<Record<Exclude<BasicAction, "attack" | "thwart">, MessageKey>> = {
  recover: "board.aimVerb.recover",
  changeForm: "board.aimVerb.changeForm",
  endTurn: "board.aimVerb.endTurn",
};

/** "Choose a target to attack" and the rest, when no card names who acts. */
const AIM_TO: Readonly<Record<BasicAction, MessageKey>> = {
  attack: "board.aim.toAttack",
  thwart: "board.aim.toThwart",
  recover: "board.aim.toRecover",
  changeForm: "board.aim.toChangeForm",
  endTurn: "board.aim.toEndTurn",
};

/** The targeting bar's question for a basic power: "Choose a target for Spider-Man's attack". */
function targetPromptFor(who: string | null, action: BasicAction | null): string {
  if (who && action) {
    if (action === "attack") return t("board.aim.attack", { who });
    if (action === "thwart") return t("board.aim.thwart", { who });
    return t("board.aim.forAction", { who, action: t(AIM_VERBS[action]) });
  }
  return t(action ? AIM_TO[action] : "board.aim.toAct");
}
