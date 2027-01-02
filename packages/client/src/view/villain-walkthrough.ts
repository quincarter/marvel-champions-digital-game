/**
 * The villain phase, replayed as the design's five-step walkthrough.
 *
 * The engine runs a whole villain phase inside one command, so the auto-
 * advancing screen in `Screens - Desktop` can't be driven by asking the engine
 * "what step are you on" — it has to be reconstructed from that command's
 * `GameEvent` stream (PLAN.md Phase 4, "villain phase as a walkthrough"). This
 * module does exactly that, and nothing else: no rules, no engine calls.
 *
 * Where the engine parked a `PendingChoice`, the walkthrough stops and labels
 * why that player is the one deciding, using `PendingChoice.authority`. That is
 * the whole point of the tag — Phase 3 established that the villain never
 * chooses, so every pause here is a player's decision made on the encounter
 * side's behalf, and the screen should say which rule put it there
 * (docs/phase3-encounter-ai.md).
 */

import { keywordWaitsAfter, type KeywordWait } from "./keyword-waits.js";
import { languageNow, t, tPlural } from "../i18n/translate.js";
import type { AbilityId, CardId } from "@mc/content";
import {
  activeAbilityRefs,
  boostIconsFor,
  cardOf,
  categoriesOf,
  faceVisible,
  getInstance,
  cardsInPlay,
} from "@mc/engine";
import type {
  FacedownRole,
  ChoiceBehalf,
  ChoiceOption,
  ChoicePrompt,
  DecisionAuthority,
  EngineDeps,
  FrameId,
  GameEvent,
  GameState,
  InstanceId,
  PendingChoice,
  PlayerId,
  TriggerEvent,
} from "@mc/engine";
import { beatsByEvent, type Beat } from "./beats.js";
import { facedownUntilLater } from "./facedown-history.js";
import { cardMentionsOf, type LogCardMention } from "./log-card-mentions.js";
import {
  beatTextWithStatus,
  keepsDealtBefore,
  logLine,
  nameAsOf,
  shownPrintedName,
  waitLinesBefore,
  type DealtBefore,
} from "./log-lines.js";
import { renderWords, wordingNow } from "./log-words.js";
import { faceAtLine, faceChangesAfter } from "./log-face-then.js";
import { faceOf } from "./board-model.js";
import type { CardFace } from "../art/art-source.js";
import { facedownRoleName } from "./facedown-history.js";
import { cardName, numberWord, playerName, shortSeatName } from "./names.js";
import { answeredCardNamesOf, answeredOptionLabelsOf } from "./trigger-answered-card.js";
import { activationCountFromOf, triggerChoiceHeadlineOf } from "./trigger-window-context.js";
import { INLINE_INTERRUPT_MAX } from "./villain-rail-layout.js";

export type { DealtBefore, EncounterDealSource } from "./log-lines.js";

/** The engine's own villain-phase steps, in RRG order. */
export const VILLAIN_STEPS = [
  "placeThreat",
  "enemyActivations",
  "dealEncounterCards",
  "revealEncounterCards",
  "passFirstPlayer",
] as const;

export type VillainStepKind = (typeof VILLAIN_STEPS)[number];

/** A step's name in the app language, as the steps list prints it. */
export const stepTitleOf = (kind: VillainStepKind): string => t(`villainPhase.step.${kind}`);

export type WindowTimingName = "interrupt" | "response";

/** The window a pending choice is in: its own `prompt.timing` when it has one, else the interrupt the screen opened for. */
export function windowTimingOf(choice: { readonly prompt: ChoicePrompt }): WindowTimingName {
  const timing = "timing" in choice.prompt ? (choice.prompt as { readonly timing?: string }).timing : undefined;
  return timing === "response" ? "response" : "interrupt";
}

/**
 * "Your interrupt window" / "Your response window", as the overlay heads the inline panel. With more than one seat
 * playing, the seat is named first ("She-Hulk — Your interrupt window"): on a shared screen "your" is whoever holds it.
 */
export const windowTitleOf = (timing: WindowTimingName, seat: string | null = null): string =>
  seat
    ? t("villainPhase.window.seat", { seat, window: t(`villainPhase.window.${timing}`) })
    : t(`villainPhase.window.${timing}`);

export interface Pause {
  readonly playerId: PlayerId;
  readonly promptKind: string;
  readonly authority: DecisionAuthority;
  /** Which kind of window the decision sits in (`prompt.timing`); an interrupt unless the prompt says otherwise. */
  readonly timing: WindowTimingName;
  /**
   * For an interrupt or response window, what it is about ("The Break In is about to get 1 threat"); otherwise
   * "Auto-advance paused for your decision" and the like, in the design's words.
   */
  readonly label: string;
  /** RRG "Peril": only this player may decide, and nobody else may act. */
  readonly soleDecider: boolean;
  /**
   * What the pause is actually offering, straight off `PendingChoice.options`
   * — never invented here. Blank only when the engine parked no options at all.
   * The pending-choice sheet still owns collecting the answer; this is the
   * walkthrough saying, before that sheet is even read, what there is to
   * decide (a defend, an interrupt, a card) so the pause never reads as an
   * unexplained wall.
   */
  readonly offer: string;
  /**
   * A window about one boost card: a boost-count window (Chaos Control, Scarlet Witch's Crest: "when boost icons on an
   * encounter card would be counted"), whose card's icons are about to be counted, or a window on a boost card being
   * turned faceup (Preemptive Strike), one per boost card. The interrupt panel takes the place of the boost panel while
   * it is open, so it shows this card itself (issue #172), and an attack dealt two boost cards opens two windows that
   * differ only by this card (issue #253). Absent for every other decision.
   */
  readonly countedBoost?: CountedBoost;
}

/** The boost card a window is about (`Pause.countedBoost`). */
export interface CountedBoost {
  /** The boost card itself (the rail's highlight). */
  readonly instanceId: InstanceId;
  /**
   * The card whose icons are counted when it is not the boost card (Chaos Control's), for the "Being counted" strip
   * and Inspect; null when that card is facedown, so nothing is drawn. Absent: the boost card is the one counted.
   */
  readonly source?: InstanceId | null;
  readonly name: string;
  /** The icons its flip reported (0 once cancelled); null when this activation's beats never saw it flip. */
  readonly icons: number | null;
  /** Its icons are about to be counted, or it is being turned faceup. */
  readonly reason: "counting" | "turnedUp";
}

/** One boost card revealed during the activation this beat belongs to (`boostCardFlipped`/`boostCancelled`). */
export interface BoostCardBeat {
  readonly instanceId: InstanceId;
  /**
   * From the *unmodified* flip, less the amplify icons a `boostAmplifyWithheld` later left out (its Boost moved it
   * away before the count, #1538); `cancelled` says whether the icons still count.
   */
  readonly boostIcons: number;
  /** Set once a `boostCancelled` names this card — "icons" (the icons don't count) or "ability" (its Boost text didn't fire). */
  readonly cancelled: "icons" | "ability" | "discarded" | null;
}

/** `attackResolved`'s own terms, once the activation actually resolves. */
export interface AttackBreakdown {
  readonly targetInstanceId: InstanceId;
  readonly baseAtk: number;
  readonly boostIcons: number;
  readonly defenseReduction: number;
  readonly damageDealt: number;
  /** Who took the damage, when an interrupt sent it to another character than the one attacked. */
  readonly damageTo?: InstanceId;
  /** What that character (`damageTo`, else the one attacked) was called as the attack resolved. */
  readonly targetName?: string;
}

/** `schemeResolved`'s own terms. */
export interface SchemeBreakdown {
  readonly schemeInstanceId: InstanceId;
  readonly baseSch: number;
  readonly boostIcons: number;
  readonly threatBonus: number;
  readonly threatPlaced: number;
}

/**
 * The activation the current step is walking, built up one event at a time —
 * "happening now" reads whichever snapshot is stamped on the beat it is
 * currently showing, so a boost card that has flipped but whose activation
 * hasn't resolved yet is already visible, and the breakdown itself only
 * appears once `attackResolved`/`schemeResolved` actually arrives. Every
 * number is copied off the event that reported it — nothing here is computed.
 */
export type ActivationBeat =
  | (ActivationAbout & {
      readonly kind: "attack";
      readonly attackedPlayerId: PlayerId;
      /**
       * `defenderDeclared`/`defenseDeclined`; null before either has happened. `labeled` is a "(defense)" card played
       * for this attack (Barely a Scratch), which defends without being declared the defender.
       */
      readonly defender: {
        readonly instanceId: InstanceId | null;
        readonly declined: boolean;
        readonly labeled?: true;
        /** What the defender was called as it defended. */
        readonly name?: string;
      } | null;
      readonly resolved: AttackBreakdown | null;
      /** The attack has resolved and its damage is still on its way: every beat until it lands answers the attack. */
      readonly landing?: true;
    })
  | (ActivationAbout & {
      readonly kind: "scheme";
      readonly playerId: PlayerId;
      readonly resolved: SchemeBreakdown | null;
      /** The threat is still on its way to the scheme. */
      readonly placing?: true;
      /** What really went onto the scheme, after anything prevented: absent when none did. */
      readonly placed?: number;
    });

interface ActivationAbout {
  /** One for each activation of the phase, the same on every beat of it. */
  readonly id: number;
  readonly enemyInstanceId: InstanceId;
  /**
   * What the enemy was while facedown, when it left play later in the same command (#291): its name and picture
   * are then the Drone's, not the card the state after the command shows faceup in a discard pile.
   */
  readonly enemyFacedownAs?: FacedownRole;
  /** What the enemy was called as it acted: the card may be out of play, or facedown, by the end of the phase. */
  readonly enemyName?: string;
  readonly boosts: readonly BoostCardBeat[];
  /** The card whose reveal started it, by its place in `EncounterTracking.revealed`. */
  readonly from?: number;
  /** The engine has said whom it is against (`triggerEvent` `enemyAttack` or `enemyScheme`, initiated). */
  readonly announced?: true;
  /** It had to wait for the ability that started it to finish. */
  readonly waited?: true;
  /** Its frame has left the engine's stack: nothing later is part of it. */
  readonly over?: true;
  /** A card stopped it, or did something in its place, before it could resolve. */
  readonly stopped?: true;
}

/** The player an activation is against. */
export const againstOf = (activation: ActivationBeat): PlayerId =>
  activation.kind === "attack" ? activation.attackedPlayerId : activation.playerId;

/** An activation as it begins, or one that takes on the other kind before it resolves: the same one, against `player`. */
function asBegun(kind: ActivationBeat["kind"], player: PlayerId, of: ActivationAbout): ActivationBeat {
  const about: ActivationAbout = {
    id: of.id,
    enemyInstanceId: of.enemyInstanceId,
    boosts: of.boosts,
    ...(of.enemyFacedownAs ? { enemyFacedownAs: of.enemyFacedownAs } : {}),
    ...(of.enemyName ? { enemyName: of.enemyName } : {}),
    ...(of.from === undefined ? {} : { from: of.from }),
  };
  return kind === "attack"
    ? { ...about, kind, attackedPlayerId: player, defender: null, resolved: null }
    : { ...about, kind, playerId: player, resolved: null };
}

/** The active counter moving to another villain (`activeVillainChanged`), as a beat of its own. */
export interface ActiveVillainChange {
  readonly from: InstanceId;
  readonly to: InstanceId;
  readonly reason: Extract<GameEvent, { type: "activeVillainChanged" }>["reason"];
  /** The encounter card being revealed when it moved, when one was; null when a stage or the engine moved it. */
  readonly via: InstanceId | null;
}

export interface BeatChange {
  readonly kind: "damage" | "heal" | "threat" | "threatRemoved";
  readonly targetInstanceId: InstanceId;
  readonly amount: number;
}

/** `WalkthroughBeat.change`: only an amount that moved. */
function changeOf(event: GameEvent): BeatChange | undefined {
  const made = (kind: BeatChange["kind"], targetInstanceId: InstanceId, amount: number): BeatChange | undefined =>
    amount > 0 ? { kind, targetInstanceId, amount } : undefined;
  switch (event.type) {
    case "damageDealt":
    case "damagePlaced":
      return made("damage", event.targetInstanceId, event.amount);
    case "damageHealed":
      return made("heal", event.targetInstanceId, event.amount);
    case "threatPlaced":
      return made("threat", event.schemeInstanceId, event.amount);
    case "threatRemoved":
      return made("threatRemoved", event.schemeInstanceId, event.amount);
    default:
      return undefined;
  }
}

/** `WalkthroughBeat.subject`: never a drawn or dealt card, whose face may be another player's to see. A reveal is. */
function subjectOf(event: GameEvent, change: BeatChange | undefined): InstanceId | undefined {
  if (change) return change.targetInstanceId;
  switch (event.type) {
    case "cardPlayed":
    case "abilityResolved":
    case "cardDiscardedFromHand":
    case "cardDiscardedFromPlay":
    case "characterDefeated":
    case "encounterCardRevealed":
      return event.instanceId;
    case "activationBlocked":
      return event.enemyInstanceId;
    default:
      return undefined;
  }
}

export interface WalkthroughBeat {
  /** What floats over the cards from the events up to this beat since the one before; absent when nothing does. */
  readonly floats?: readonly Beat[];
  readonly id: string;
  readonly text: string;
  /** Set when this beat is where auto-advance stopped. */
  readonly pause: Pause | null;
  /** Says nothing that happened (a keyword waiting, `LogEntry.aside`): nothing floats with it, and the recap drops it. */
  readonly aside?: true;
  /** The activation this beat belongs to, as far as events have described it so far; null outside one. */
  readonly activation: ActivationBeat | null;
  /**
   * The encounter card being revealed when this beat was recorded (its reveal beat and every beat until the next
   * reveal), so beats group per card; null/absent outside the reveal step and before the first reveal.
   */
  readonly encounterInstanceId?: InstanceId | null;
  /** The engine event this beat narrates (absent on a pause beat), so a view can tell a response from narration. */
  readonly eventType?: GameEvent["type"];
  /** On an `encounterCardRevealed` beat: a card revealed where it was in play (a villain's next stage), not a draw. */
  readonly inPlay?: true;
  /**
   * Set on the beat that narrates the active counter moving (`activeVillainChanged`): who holds it now, why, and the
   * encounter card being revealed when it moved (Buddy System), so the rail and the recap can give it a beat of its own.
   */
  readonly activeChange?: ActiveVillainChange;
  /** The beat narrates retaliate damage dealt back to an attacker, which the recap lists on the attack's row. */
  readonly retaliate?: true;
  /**
   * The beat narrates what a boost card's own "Boost" ability did, where the event names the card behind it: damage
   * (Concussive Blast's 1 to each character you control), threat, a status, healing, an exhaust, a discard. It is
   * no part of the activation's sum, so the recap lists it on the activation's row (#1712).
   */
  readonly boostEffect?: true;
  /**
   * The card this beat saw leave play (defeated, or discarded), so the recap can list an ally's on the row of the
   * activation it happened in (#1712). Absent for a facedown card, a minion whatever is under it.
   */
  readonly leftPlay?: { readonly instanceId: InstanceId; readonly cardId: CardId };
  /**
   * The beat narrates damage to an identity or an ally that is not the activation's own hit, which its sum already says
   * (Radioactive Man's 1 damage to each character, an overkill spill, each share of a divided attack; #1712).
   */
  readonly friendlyHurt?: true;
  /** The character this beat's damage was put on (`damageDealt`, `damagePlaced`), so a recap knows who was hurt. */
  readonly hurt?: InstanceId;
  /** The beat's damage is the activation's own attack's hit, on whoever it landed. */
  readonly ownHit?: true;
  /** The scheme a `threatPlaced` or `schemeResolved` beat is about, under the name it went by then. */
  readonly schemeName?: string;
  /** The face a main scheme showed as it took this threat: it may have advanced since. */
  readonly schemeFace?: CardFace;
  /** The card's reveal or the new main scheme stage this beat is the doing of, when that is no activation. */
  readonly within?: Within;
  /** A share of an attack's indirect or divided damage. */
  readonly share?: true;
  /** A card dealt facedown in the deal step. */
  readonly deal?: true;
  /** The status card that was discarded in place of this activation: it did nothing. */
  readonly cancelled?: "stunned" | "confused";
  /** What this beat changed on a character or scheme, for a line that says it with a number (the recap's list). */
  readonly change?: BeatChange;
  /** The card this beat is about, where it is a public one: the card played, hurt, healed or discarded. */
  readonly subject?: InstanceId;
  /** The damage this beat says was taken (`damageDealt`). */
  readonly dealt?: number;
  /** On an `attackResolved` beat, what its hit's own damage came to once dealt with; absent where nothing says. */
  readonly took?: number;
  /** With `took`: how many beats the phase had before the command that closed the hit. */
  readonly closedFrom?: number;
  /** The boost card this beat turned faceup (`boostCardFlipped`), so the reveal can stop on one with a Boost ability (#1342). */
  readonly boostInstanceId?: InstanceId;
  /** The seat the event is attributable to (its `playerId` / `controllerId`), or null when none is. */
  readonly seatId?: PlayerId | null;
  /** The card names `text` prints, for the log opened inside the phase to link (`log-card-mentions.ts`, issue #1340). */
  readonly cards?: readonly LogCardMention[];
}

/** The seat an event names itself as belonging to, if it does. */
const seatOfEvent = (event: GameEvent): PlayerId | null => {
  if ("playerId" in event && typeof event.playerId === "string") return event.playerId;
  if ("controllerId" in event && typeof event.controllerId === "string") return event.controllerId;
  return null;
};

/** The card an event names as the one behind it, if it names one. */
const sourceOfEvent = (event: GameEvent): InstanceId | null => {
  if (event.type === "cardDiscardedFromHand") {
    return event.why && "sourceInstanceId" in event.why ? event.why.sourceInstanceId : null;
  }
  if (event.type === "cardDiscardedFromEncounterDeck") return event.by;
  if (event.type === "activationCancelled") return event.byInstanceId;
  return "sourceInstanceId" in event ? (event.sourceInstanceId ?? null) : null;
};

/** The event is the doing of one of the activation's boost cards (`WalkthroughBeat.boostEffect`). */
const isBoostEffect = (event: GameEvent, activation: ActivationBeat): boolean => {
  const source = sourceOfEvent(event);
  return source !== null && activation.boosts.some((boost) => boost.instanceId === source);
};

/** The faceup card an event says left play (`WalkthroughBeat.leftPlay`). */
const leftPlayOf = (event: GameEvent): WalkthroughBeat["leftPlay"] =>
  (event.type === "characterDefeated" || event.type === "cardDiscardedFromPlay") && !event.facedownAs
    ? { instanceId: event.instanceId, cardId: event.cardId }
    : undefined;

type DamageTrigger = Extract<TriggerEvent, { kind: "dealDamage" }>;

/** The damage event is `enemyId`'s own attack's (not a spill, nor sent to a character the attack is not against). */
const isAttackDamage = (event: DamageTrigger, enemyId: InstanceId): boolean =>
  event.fromAttack && event.sourceInstanceId === enemyId && !!event.parentFrameId && event.notAttacked !== true;

/** The `triggerEvent` that says how the damage logged at `at` resolved, and whether it was one share of several. */
function damageResolution(
  events: readonly GameEvent[],
  at: number,
): { readonly damage: DamageTrigger | undefined; readonly divided: boolean } {
  const event = events[at];
  let divided = false;
  let damage: DamageTrigger | undefined;
  if (event?.type !== "damageDealt") return { damage, divided };
  for (let i = at + 1; i < events.length && !damage; i++) {
    const later = events[i]!;
    if (later.type === "damageGroupResolved" && later.frameId === event.frameId) divided = later.members.length > 1;
    if (later.type === "triggerEvent" && later.phase === "resolved" && later.event.kind === "dealDamage") {
      if (later.event.targetInstanceId === event.targetInstanceId) damage = later.event;
    }
  }
  return { damage, divided };
}

/**
 * Whether the damage logged at `at` is `activation`'s own attack landing: from the attacker, on the character the attack
 * resolved against (or the one its damage was sent to). Damage a player's card deals during the attack, an overkill
 * spill and each share of a divided attack are not (`WalkthroughBeat.ownHit`).
 */
function isOwnHit(events: readonly GameEvent[], at: number, activation: ActivationBeat | null): boolean {
  const event = events[at];
  if (event?.type !== "damageDealt" && event?.type !== "damagePlaced") return false;
  if (activation?.kind !== "attack" || !activation.resolved) return false;
  const { damageTo, targetInstanceId } = activation.resolved;
  if (event.targetInstanceId !== (damageTo ?? targetInstanceId)) return false;
  if (event.sourceInstanceId !== activation.enemyInstanceId) return false;
  const { damage, divided } = damageResolution(events, at);
  if (divided) return false;
  // Not logged yet when a choice interrupts the damage as it lands: the attack is then still waiting for this hit.
  if (!damage) return activation.landing === true;
  // Damage sent elsewhere is logged as not being on the attacked character; it is still the attack's.
  return (damageTo ? damage.fromAttack : isAttackDamage(damage, activation.enemyInstanceId)) && !damage.indirect;
}

/** Whether the damage logged at `at` is a share of `activation`'s own attack, dealt as indirect or divided damage. */
function isShare(events: readonly GameEvent[], at: number, activation: ActivationBeat | null): boolean {
  const event = events[at];
  if (event?.type !== "damageDealt" && event?.type !== "damagePlaced") return false;
  if (activation?.kind !== "attack" || event.sourceInstanceId !== activation.enemyInstanceId) return false;
  const { damage, divided } = damageResolution(events, at);
  return divided || damage?.indirect === true;
}

/**
 * Whether the damage logged at `at` hurt one of the players' characters beyond `activation`'s own hit
 * (`WalkthroughBeat.friendlyHurt`). The engine says which it is on the `triggerEvent` it logs as that damage resolves,
 * with what the target was as it took it (a facedown Drone is no ally).
 */
function isFriendlyHurt(
  events: readonly GameEvent[],
  at: number,
  state: GameState,
  activation: ActivationBeat | null,
): boolean {
  const event = events[at];
  if (event?.type !== "damageDealt" && event?.type !== "damagePlaced") return false;
  const target = event.targetInstanceId;
  const was = damageResolution(events, at).damage?.targetAsDamaged?.was;
  const categories = was?.categories ?? (facedownUntilLater(events, at, target) ? [] : categoriesOf(state, target));
  if (!categories.some((category) => category === "identity" || category === "ally")) return false;
  return !isOwnHit(events, at, activation);
}

/** The engine is done with the threat of `enemyId`'s scheme: it landed, or was stopped. */
const settlesScheme = (event: GameEvent, enemyId: InstanceId, schemeId: InstanceId | undefined): boolean =>
  event.type === "triggerEvent" &&
  event.phase !== "initiated" &&
  event.event.kind === "placeThreat" &&
  event.event.sourceInstanceId === enemyId &&
  // A share sent to another scheme lands first and settles nothing.
  event.event.schemeInstanceId === schemeId;

/**
 * What `id` was called at `events[at]`, when it was public: a card that left play and went facedown later in the same
 * command is still named for what it was.
 */
function nameThen(state: GameState, id: InstanceId, events: readonly GameEvent[], at: number): string {
  const role = facedownUntilLater(events, at, id);
  if (role) return facedownRoleName(role);
  const cardId = getInstance(state, id)?.cardId;
  // Printed only once it is gone: a card still in play facedown (an Ultron Drone) is not named for what it hides.
  const gone = !faceVisible(state, id) && !cardsInPlay(state).includes(id);
  const printed = gone && cardId ? shownPrintedName(state, cardId) : undefined;
  return printed ?? nameAsOf(state, id, events, at);
}

/** The face a main scheme showed at `events[at]`; null for any other card. */
function schemeFaceAt(state: GameState, id: InstanceId, events: readonly GameEvent[], at: number): CardFace | null {
  const card = cardOf(state, id);
  if (card?.type !== "main_scheme") return null;
  const now = faceOf(state, id);
  return faceAtLine(state, id, card, now, faceChangesAfter(events, at))?.face ?? now;
}

/** The engine is done with the damage of `enemyId`'s attack: it landed, came to nothing, or the attack is over. */
const settlesAttack = (event: GameEvent, enemyId: InstanceId): boolean =>
  event.type === "triggerEvent" &&
  event.phase !== "initiated" &&
  (event.event.kind === "dealDamage"
    ? isAttackDamage(event.event, enemyId)
    : event.event.kind === "enemyAttack" && event.event.enemyInstanceId === enemyId);

export type StepStatus = "done" | "active" | "pending";

export interface VillainStepView {
  readonly kind: VillainStepKind;
  /** 1–5, matching the design's "step 3 of 5". */
  readonly number: number;
  readonly beats: readonly WalkthroughBeat[];
  readonly status: StepStatus;
}

/** The encounter cards of this villain phase, read off `cardMoved` (to `dealtEncounter`) and `encounterCardRevealed`. */
export interface EncounterTracking {
  /** Every card dealt this phase, in order (including those dealt by surge or other effects while revealing). */
  readonly dealt: readonly {
    readonly instanceId: InstanceId;
    readonly playerId: PlayerId;
    /** Dealt after the reveal step began (surge and similar), not by the deal step. */
    readonly duringReveal: boolean;
    /**
     * How many beats of the phase came before the deal: the screen knows of the card once its cursor is past that many
     * (issue #386: a surge card was counted on the strip while the card that surges was still facedown). Absent in
     * hand-built fixtures, read as known from the start.
     */
    readonly atBeat?: number;
    /** A surge dealt it (`encounterCardDealt` source `surge`, the engine's own word, never read off the order). */
    readonly fromSurge?: boolean;
  }[];
  /** The cards whose surge dealt another card (`surgeTriggered`), in order. Absent in hand-built fixtures. */
  readonly surged?: readonly InstanceId[];
  /**
   * `surged` with the beats that came before each surge, so the strip marks SURGE once the screen has got that far,
   * not as soon as the card's reveal shows (issue #386's pacing; one command can hold the reveal and a later surge).
   * Absent in hand-built fixtures, read as shown with the reveal.
   */
  readonly surgedAt?: readonly { readonly instanceId: InstanceId; readonly atBeat: number }[];
  /**
   * Cards revealed that a surge dealt facedown outside this phase's own deals (the player phase's surge), so the
   * strip can mark them FROM SURGE although `dealt` has no entry for them. Absent in hand-built fixtures.
   */
  readonly surgeRevealed?: readonly InstanceId[];
  /**
   * The cards waiting facedown as the phase opened that were dealt before it by anything but a surge, with what dealt
   * them: the card a player is dealt when their deck runs out at the end of the player phase (RRG 1.8 "Player Deck",
   * p. 33), or a card effect. They are revealed in step 4 ahead of step 3's cards, which deals none of them, so without
   * this the reveal step showed a card more than "1 card each" with nothing to say where it came from (issue #984).
   * Absent in hand-built fixtures.
   */
  readonly dealtBefore?: readonly DealtBefore[];
  /** The cards revealed so far, in order. */
  readonly revealed: readonly {
    readonly instanceId: InstanceId;
    readonly cardId: CardId;
    readonly playerId: PlayerId;
  }[];
  /** The card being revealed right now: the last revealed while the reveal step is active; null otherwise. */
  readonly current: { readonly instanceId: InstanceId; readonly cardId: CardId; readonly playerId: PlayerId } | null;
}

export const emptyEncounterTracking = (): EncounterTracking => ({ dealt: [], revealed: [], current: null });

/** Whether the screen, `shown` beats into the phase, has got as far as dealing this card (issue #386). */
export const dealtByBeat = (card: EncounterTracking["dealt"][number], shown: number): boolean =>
  card.atBeat === undefined || card.atBeat < shown;

/**
 * The table as the engine had it partway through the phase (`CommandResult.states`, issue #386): shown once the reveal
 * cursor is past `atBeat` beats, so the table never runs ahead of the rail (a minion a side scheme puts into play, a
 * status card given to the villain, a surge card dealt facedown).
 */
export interface WalkthroughTable {
  readonly atBeat: number;
  readonly game: GameState;
}

export interface Walkthrough {
  readonly round: number;
  readonly encounter: EncounterTracking;
  readonly steps: readonly VillainStepView[];
  /** The step the walkthrough is showing, 1–5, or null once the phase is done. */
  readonly activeStep: number | null;
  /** Set while the phase is stopped waiting on a decision. */
  readonly pausedAt: Pause | null;
  readonly complete: boolean;
  readonly nextBeatId: number;
  /** Keywords waiting for a reveal to finish, as `LogState.waits` keeps them. */
  readonly waits?: readonly KeywordWait[];
  /**
   * Cards a surge dealt that have not been revealed since, folded in event order over every event this saw, in or
   * out of the villain phase: the log's rule (`LogState.surgeDealt`), so a reveal line reads the same in both.
   */
  readonly surgeDealt?: readonly InstanceId[];
  /**
   * Cards dealt facedown outside the villain phase by anything but a surge, not revealed since (`DealtBefore`), folded
   * in event order like `surgeDealt`, so the reveal step can say where each came from (issue #984).
   */
  readonly dealtBefore?: readonly DealtBefore[];
  /**
   * The activation currently being walked, so it survives across the several
   * `appendWalkthrough` calls one activation can span (a defend choice pauses
   * mid-attack; the boosts and the resolution arrive in a later command).
   */
  readonly activation: ActivationBeat | null;
  readonly nesting?: Nesting;
  /** The attack's hit whose damage is still on its way, across commands (`followHit`). */
  readonly hit?: PendingHit | null;
  /** The table at moments of the phase, oldest first (`WalkthroughTable`); empty when the host sent none. */
  readonly tables: readonly WalkthroughTable[];
}

/** `reveal`: a card, by its place in `EncounterTracking.revealed`. `stage`: a main scheme's, by a number of its own. */
export interface Within {
  readonly kind: "reveal" | "stage";
  readonly at: number;
}

/** What a frame of the engine's stack is the whole of. */
type Held =
  | Within
  | {
      readonly kind: "activation";
      readonly activation: ActivationBeat;
      /**
       * Not the one going on until its own steps begin: it waits for an ability, and any reveal around that, to finish
       * (`activationAwaitsAbility`), or it is an effect's scheme, whose initiation no line tells.
       */
      readonly waits?: true;
    };

/**
 * What the engine's stack says belongs to what, so nothing is guessed from an enemy's name: an event is part of the
 * innermost activation, reveal or new stage whose frame is on the stack.
 */
interface Nesting {
  /** The frames on the stack, innermost last. */
  readonly frames: readonly FrameId[];
  /** Kept once its frame has gone, for one the engine takes off the stack and puts back. */
  readonly held: ReadonlyMap<FrameId, Held>;
  /** The frame of `Walkthrough.activation`; null before it is initiated, and once it is over. */
  readonly inHand: FrameId | null;
  /** How many activations have begun: the next one's id. */
  readonly begun: number;
}

const NOTHING_NESTED: Nesting = { frames: [], held: new Map(), inHand: null, begun: 0 };

/** An attack's own damage between its `attackResolved` and the end of the frame that deals it. */
interface PendingHit {
  readonly beatId: string;
  readonly enemyInstanceId: InstanceId;
  readonly targetInstanceId: InstanceId;
  /** The frame that deals it: the first event frame pushed after `attackResolved`. */
  readonly frameId: FrameId | null;
  readonly dealt: number | null;
  readonly prevented: boolean;
  /** Its own `dealDamage` was announced: one hit on one character, not shares that someone assigns. */
  readonly confirmed: boolean;
}

/**
 * The hit after `event`, and what it came to once its frame closes: the damage that frame dealt, or 0 where it dealt
 * none and damage to the character was prevented. Damage dealt later in the step is another frame's. Indirect or divided
 * damage, or anything not told apart, says nothing, and the hit keeps its own words.
 */
function followHit(
  hit: PendingHit,
  event: GameEvent,
): { readonly hit: PendingHit | null; readonly took: number | null } {
  const still = { hit, took: null };
  if (event.type === "framePushed") {
    if (hit.frameId === null)
      return event.frame === "event" ? { hit: { ...hit, frameId: event.frameId }, took: null } : still;
    // Effects pushed over the attack's first event before any damage of its own: indirect or divided damage, whose
    // shares someone assigns. The hit keeps its own words.
    return !hit.confirmed && event.frame === "effects" ? { hit: null, took: null } : still;
  }
  if (event.type === "triggerEvent") {
    const inner = event.event;
    const own =
      inner.kind === "dealDamage" &&
      inner.fromAttack === true &&
      inner.sourceInstanceId === hit.enemyInstanceId &&
      inner.targetInstanceId === hit.targetInstanceId;
    return own ? { hit: { ...hit, confirmed: true }, took: null } : still;
  }
  if (event.type === "damageDealt" && hit.frameId !== null && event.frameId === hit.frameId)
    return { hit: { ...hit, dealt: (hit.dealt ?? 0) + event.amount }, took: null };
  if (event.type === "damagePrevented" && event.targetInstanceId === hit.targetInstanceId)
    return { hit: { ...hit, prevented: true }, took: null };
  if (event.type === "framePopped" && event.frameId === hit.frameId) {
    const took = hit.confirmed ? (hit.dealt ?? (hit.prevented ? 0 : null)) : null;
    return { hit: null, took };
  }
  return still;
}

/**
 * A walkthrough for a villain phase that opens after the cards a surge dealt earlier (in the player phase, where the
 * engine deals the card facedown until the phase's reveal step): seeded with the log's marks so their reveal beats read
 * "(from surge)" as the log's lines do.
 */
export const walkthroughSeededFrom = (
  round: number,
  surgeDealt: readonly InstanceId[] | undefined,
  dealtBefore?: readonly DealtBefore[],
): Walkthrough => ({
  ...emptyWalkthrough(round),
  ...(surgeDealt && surgeDealt.length > 0 ? { surgeDealt: [...surgeDealt] } : {}),
  ...(dealtBefore && dealtBefore.length > 0 ? { dealtBefore: [...dealtBefore] } : {}),
});

export const emptyWalkthrough = (round: number): Walkthrough => ({
  round,
  encounter: emptyEncounterTracking(),
  tables: [],
  steps: VILLAIN_STEPS.map((kind, index) => ({
    kind,
    number: index + 1,
    beats: [],
    status: "pending",
  })),
  activeStep: null,
  pausedAt: null,
  complete: false,
  nextBeatId: 1,
  activation: null,
});

/**
 * Folds one command's events onto the walkthrough. Events from outside the
 * villain phase are ignored, so the Board scene can hand it every update
 * without first deciding which phase it is in.
 */
export function appendWalkthrough(
  current: Walkthrough,
  events: readonly GameEvent[],
  state: GameState,
  viewer: PlayerId | null,
  deps: EngineDeps,
  /** The state as each of these events left it, where the host recorded one (`CommandResult.states`). */
  states: readonly { readonly at: number; readonly state: GameState }[] = [],
): Walkthrough {
  let working = current;
  let tables = [...working.tables];
  const stateAt = new Map(states.map((entry) => [entry.at, entry.state]));
  let beats = working.steps.map((step) => [...step.beats]);
  let activeIndex = working.activeStep === null ? -1 : working.activeStep - 1;
  let pausedAt = working.pausedAt;
  let nextBeatId = working.nextBeatId;
  let complete = working.complete;
  let activation = working.activation;
  let hit = working.hit ?? null;
  const nesting = working.nesting ?? NOTHING_NESTED;
  let frames = [...nesting.frames];
  const held = new Map(nesting.held);
  let { inHand, begun } = nesting;
  let dealt = [...working.encounter.dealt];
  let revealed = [...working.encounter.revealed];
  let surged = [...(working.encounter.surged ?? [])];
  let surgedAt = [...(working.encounter.surgedAt ?? [])];
  let surgeRevealedIds = [...(working.encounter.surgeRevealed ?? [])];
  let carriedIn = [...(working.encounter.dealtBefore ?? [])];
  let waits = working.waits ?? [];
  const surgeDealt = [...(working.surgeDealt ?? [])];
  const dealtBefore = [...(working.dealtBefore ?? [])];
  const unmark = (id: InstanceId): void => {
    const i = surgeDealt.indexOf(id);
    if (i >= 0) surgeDealt.splice(i, 1);
    const j = dealtBefore.findIndex((card) => card.instanceId === id);
    if (j >= 0) dealtBefore.splice(j, 1);
  };
  /**
   * The round this phase belongs to, frozen when the phase starts.
   *
   * It cannot simply track `roundStarted`, because the engine can hand over a
   * whole villain phase *and* the start of the next round in one command: round
   * 1's villain phase arrives alongside `roundStarted(2)`, and reading the last
   * one seen labels it "Round 2". Nor can it read `state.round`, which is the
   * state *after* the command and has already moved on for the same reason.
   * So: start from the round the command began in (the post-command round, less
   * the rounds this command started), follow `roundStarted` as the events walk
   * past, and freeze at the moment the phase opens.
   */
  let round = working.round;
  let liveRound = state.round - events.reduce((n, event) => n + (event.type === "roundStarted" ? 1 : 0), 0);

  /** What is on the stack now, innermost first, without an activation that waits its turn. */
  const nested = (): readonly { readonly frameId: FrameId; readonly of: Held }[] =>
    [...frames].reverse().flatMap((frameId) => {
      const of = held.get(frameId);
      return of && !(of.kind === "activation" && of.waits) ? [{ frameId, of }] : [];
    });

  /** The activation in hand has been announced but not initiated, so it is in no frame yet. */
  const opening = (): boolean => inHand === null && activation !== null && !activation.over;

  /** Takes up the innermost activation. The last one stays, over, until there is another. */
  const takeUp = (): void => {
    if (opening()) return;
    const next = nested().find(({ of }) => of.kind === "activation");
    if (next?.of.kind === "activation") {
      ({ activation } = next.of);
      inHand = next.frameId;
    } else {
      if (activation && !activation.over) activation = null;
      inHand = null;
    }
  };

  const begin = (kind: ActivationBeat["kind"], enemyInstanceId: InstanceId, player: PlayerId): void => {
    const from = nested().find(({ of }) => of.kind === "reveal")?.of as Within | undefined;
    activation = asBegun(kind, player, {
      id: begun++,
      enemyInstanceId,
      boosts: [],
      ...(from ? { from: from.at } : {}),
    });
    inHand = null;
  };

  /** The activation in hand is `enemyId`'s and has not resolved yet. */
  const ongoing = (enemyId: InstanceId | null): boolean =>
    activation !== null && activation.enemyInstanceId === enemyId && activation.resolved === null && !activation.over;

  /** Inside the five steps: recording beats. Outside them, events are ignored. */
  const inPhase = (): boolean => activeIndex >= 0 && !complete;

  // What floats over the cards for each event, carried by the next beat told: the table's motion shows it at that step.
  const floating = beatsByEvent(events);
  let floats: Beat[] = [];

  /** Attacks that ended because their player was eliminated, which a line of their own says (`activationSkipped`). */
  const eliminated = new Set<number>();

  const beatCount = (): number => beats.reduce((sum, step) => sum + step.length, 0);
  const beatsAtStart = beatCount();

  /**
   * Keeps the state event `at` left, if the host recorded one, against the beats pushed so far: it goes up with the
   * next beat (this event's own, when it has wording). Of several events before one beat, the last one's state wins.
   * The phase's opening is kept apart (`atBeat` -1): it is the table before anything of the phase was shown.
   */
  const noteTable = (at: number, opening = false): void => {
    const game = stateAt.get(at);
    if (!game) return;
    const atBeat = opening ? -1 : beatCount();
    if (tables.at(-1)?.atBeat === atBeat) tables[tables.length - 1] = { atBeat, game };
    else tables.push({ atBeat, game });
  };

  const push = (
    text: string,
    pause: Pause | null,
    event?: GameEvent,
    cards: readonly LogCardMention[] = [],
    friendlyHurt = false,
    read: Pick<WalkthroughBeat, "ownHit" | "schemeName" | "schemeFace" | "deal" | "cancelled" | "share" | "aside"> = {},
  ): void => {
    if (!inPhase()) return;
    const revealing = activeIndex === VILLAIN_STEPS.indexOf("revealEncounterCards") ? revealed.at(-1) : undefined;
    const leftPlay = event && leftPlayOf(event);
    const change = event && changeOf(event);
    const subject = event && subjectOf(event, change);
    const floated = read.aside ? [] : floats;
    if (!read.aside) floats = [];
    const innermost = opening() ? undefined : nested()[0]?.of;
    beats[activeIndex]!.push({
      ...(floated.length > 0 ? { floats: floated } : {}),
      id: `beat-${nextBeatId++}`,
      text,
      pause,
      activation,
      encounterInstanceId: revealing?.instanceId ?? null,
      ...(event ? { eventType: event.type, seatId: seatOfEvent(event) } : {}),
      ...(innermost && innermost.kind !== "activation" ? { within: innermost } : {}),
      ...(event?.type === "damageDealt" && event.retaliate ? { retaliate: true as const } : {}),
      ...(event && activation && isBoostEffect(event, activation) ? { boostEffect: true as const } : {}),
      ...(leftPlay ? { leftPlay } : {}),
      ...(friendlyHurt ? { friendlyHurt: true as const } : {}),
      ...((event?.type === "damageDealt" || event?.type === "damagePlaced") && event.amount > 0
        ? { hurt: event.targetInstanceId }
        : {}),
      ...(change ? { change } : {}),
      ...(subject ? { subject } : {}),
      ...(event?.type === "damageDealt" ? { dealt: event.amount } : {}),
      ...(event?.type === "boostCardFlipped" ? { boostInstanceId: event.instanceId } : {}),
      ...(event?.type === "encounterCardRevealed" && event.inPlay ? { inPlay: true as const } : {}),
      ...(event?.type === "activeVillainChanged"
        ? { activeChange: { from: event.from, to: event.to, reason: event.reason, via: revealing?.instanceId ?? null } }
        : {}),
      ...(cards.length > 0 ? { cards } : {}),
      ...read,
    });
  };

  for (const [at, event] of events.entries()) {
    waits = keywordWaitsAfter(waits, event);
    // The log's event-order rule, before any phase check: a card a surge dealt outside the villain phase waits
    // facedown until its reveal, and that reveal line says so here as it does in the log.
    if (event.type === "encounterCardDealt") {
      unmark(event.instanceId);
      if (event.source === "surge") surgeDealt.push(event.instanceId);
      else if (keepsDealtBefore(event.source))
        dealtBefore.push({ instanceId: event.instanceId, playerId: event.playerId, source: event.source });
    }
    // The log's rule for a surge-dealt card that leaves unrevealed (`appendEvents`).
    if (event.type === "cardMoved" && (event.to.kind === "encounterDiscard" || event.to.kind === "encounterDeck")) {
      unmark(event.instanceId);
      // A card carried in from before the phase that leaves unrevealed is no longer waiting on the strip or the recap.
      const left = event.instanceId;
      carriedIn = carriedIn.filter((card) => card.instanceId !== left);
    }
    const surgeRevealed = event.type === "encounterCardRevealed" && surgeDealt.includes(event.instanceId);
    if (event.type === "encounterCardRevealed") unmark(event.instanceId);
    if (event.type === "roundStarted") {
      liveRound = event.round;
      continue;
    }

    if (event.type === "stepChanged") {
      if (event.to.phase !== "villain") {
        // Left the phase entirely: the next player phase, or game over.
        if (inPhase()) complete = true;
        continue;
      }
      const stepIndex = VILLAIN_STEPS.indexOf(event.to.kind as VillainStepKind);
      if (stepIndex < 0) {
        // A villain step outside the walkthrough's five (`endOfRound`).
        if (inPhase()) complete = true;
        continue;
      }
      const opens = !inPhase();
      if (opens) {
        // A fresh villain phase: the screen shows one phase at a time, so the
        // previous round's beats are cleared rather than accumulated. Beat ids
        // keep counting up, so nothing reuses a key across the session.
        round = liveRound;
        working = { ...emptyWalkthrough(round), nextBeatId };
        beats = working.steps.map(() => []);
        complete = false;
        pausedAt = null;
        activation = null;
        frames = [];
        held.clear();
        hit = null;
        dealt = [];
        revealed = [];
        surged = [];
        surgedAt = [];
        surgeRevealedIds = [];
        carriedIn = [...dealtBefore];
        tables = [];
      }
      activeIndex = stepIndex;
      noteTable(at, opens);
      // The enemies' activations are over once their step is: a later step's beats carry only an activation one of
      // its own cards starts (a treachery's "Rhino schemes", #370), never the last attack of step 2.
      if (stepIndex !== VILLAIN_STEPS.indexOf("enemyActivations")) {
        activation = null;
        inHand = null;
      }
      continue;
    }

    if (!inPhase()) continue;
    if (hit) {
      const followed = followHit(hit, event);
      const { beatId } = hit;
      hit = followed.hit;
      const { took } = followed;
      // None of this command's beats was drawn while the hit was open.
      if (took !== null)
        beats = beats.map((step) => step.map((b) => (b.id === beatId ? { ...b, took, closedFrom: beatsAtStart } : b)));
    }
    // Everything but a decision reuses the log's wording, so the walkthrough and the log never describe the same beat two
    // different ways.
    const described =
      event.type === "choiceRequested" || event.type === "choiceResolved"
        ? null
        : logLine(event, state, viewer, deps, false, undefined, {
            events,
            at,
            surgeDealt: surgeRevealed && event.type === "encounterCardRevealed" ? [event.instanceId] : surgeDealt,
          });
    if (described) {
      // The log's line for a keyword still waiting goes in front of the rail's next beat too (#1827): before this event
      // is taken in, so its table, floats, activation and card all wait for its own beat.
      const told = waitLinesBefore(waits, state, events, at);
      waits = told.waits;
      for (const { words, context } of told.lines) {
        const waiting = renderWords(words, wordingNow()).text;
        push(waiting, null, undefined, cardMentionsOf(waiting, state, context, 0), false, { aside: true });
      }
    }
    noteTable(at);
    floats.push(...(floating.get(at) ?? []));

    if (event.type === "choiceRequested") {
      const pause = pauseFor(event.choice, state, viewer, activation, deps);
      pausedAt = pause;
      push(pause.label, pause);
      continue;
    }
    if (event.type === "choiceResolved") {
      pausedAt = null;
      continue;
    }
    // The activation accumulator: built up one event at a time so "happening
    // now" can show a boost card the moment it flips, well before the
    // activation itself resolves. Stamped onto every beat pushed after it
    // changes (`push` reads the closed-over `activation`), so a beat always
    // carries the activation exactly as it stood when that beat was recorded.
    switch (event.type) {
      case "framePushed": {
        // Of several events or reveals put on together the first told is on top. Any other frame goes on the one before.
        const above = events[at - 1];
        const together = (event.frame === "event" || event.frame === "reveal") && above?.type === "framePushed";
        const under = together && above.frame === event.frame ? frames.indexOf(above.frameId) : frames.length;
        frames.splice(under, 0, event.frameId);
        const back = held.get(event.frameId);
        if (back?.kind === "activation") {
          const { over: _over, ...going } = back.activation;
          held.set(event.frameId, { ...back, activation: going });
        }
        const begins = stepsOfWaiting(event, held, frames.at(-2));
        if (begins) {
          held.set(begins.frameId, { kind: "activation", activation: begins.activation });
          frames = [
            ...frames.filter((id) => id !== begins.frameId && id !== event.frameId),
            begins.frameId,
            event.frameId,
          ];
        }
        takeUp();
        break;
      }
      case "framePopped": {
        frames = frames.filter((id) => id !== event.frameId);
        const gone = held.get(event.frameId);
        if (gone?.kind === "activation") {
          const activationOver = { ...gone.activation, over: true as const };
          held.set(event.frameId, { ...gone, activation: activationOver });
          if (inHand === event.frameId) activation = activationOver;
        }
        takeUp();
        break;
      }
      // An activation is initiated in a frame of its own, before anyone defends, and this says whom it is against. An
      // effect's has no `enemyActivated`, so it begins here.
      case "triggerEvent": {
        const started = event.event;
        const frame = frames.at(-1) ?? null;
        if (event.phase === "cancelled" && frame !== null) {
          // Where a card can answer the enemy activating, its attack or scheme is a frame right on that one.
          const outer = started.kind === "enemyAttack" || started.kind === "enemyScheme" ? frames.at(-2) : undefined;
          const ended = held.get(frame) ?? (outer === undefined ? undefined : held.get(outer));
          if (ended?.kind === "activation" && !ended.activation.resolved && !eliminated.has(ended.activation.id)) {
            const { id } = ended.activation;
            beats = beats.map((step) =>
              step.map((b) => (b.activation?.id === id ? { ...b, activation: { ...b.activation, stopped: true } } : b)),
            );
          }
        }
        if (event.phase !== "initiated") break;
        if (started.kind === "enemyActivating" && opening() && ongoing(started.enemyInstanceId)) inHand = frame;
        if (started.kind !== "enemyScheme" && (started.kind !== "enemyAttack" || started.againstEnemy)) break;
        const kind = started.kind === "enemyAttack" ? "attack" : "scheme";
        const player = started.kind === "enemyAttack" ? started.attackedPlayerId : started.playerId;
        if (activation && ongoing(started.enemyInstanceId) && (!activation.announced || activation.kind !== kind)) {
          // The one `enemyActivated` opened, or a scheme that takes an attack's place, or the other way round.
          activation = { ...asBegun(kind, player, activation), announced: true };
          inHand ??= frame;
          break;
        }
        const before = { activation, inHand };
        begin(kind, started.enemyInstanceId, player);
        activation = { ...activation!, announced: true };
        inHand = frame;
        if (kind === "scheme" && frame !== null) {
          held.set(frame, { kind: "activation", activation, waits: true });
          ({ activation, inHand } = before);
        }
        break;
      }
      case "activationSkipped":
        if (event.reason === "playerEliminated" && activation?.enemyInstanceId === event.enemyInstanceId)
          eliminated.add(activation.id);
        break;
      case "activationAwaitsAbility": {
        const { activationFrameId } = event;
        const waiting = held.get(activationFrameId);
        if (waiting?.kind === "activation")
          held.set(activationFrameId, { ...waiting, activation: { ...waiting.activation, waited: true }, waits: true });
        // Somewhere beneath what goes on now: the engine does not say where, or when it moves, so it is put back on top
        // as its steps begin.
        frames = frames.filter((id) => id !== activationFrameId);
        takeUp();
        break;
      }
      // Everything the new stage does is inside the frame of what completed the old one.
      case "mainSchemeCompleted":
      case "mainSchemeAdvanced": {
        const frame = frames.at(-1);
        const going = nested()[0]?.of.kind === "stage" && event.type === "mainSchemeAdvanced";
        if (frame && !going) held.set(frame, { kind: "stage", at: nextBeatId });
        break;
      }
      case "cardMoved":
        if (event.to.kind === "dealtEncounter") {
          dealt.push({
            instanceId: event.instanceId,
            playerId: event.to.playerId,
            duringReveal: activeIndex >= VILLAIN_STEPS.indexOf("revealEncounterCards"),
            atBeat: beatCount(),
          });
        }
        break;
      case "encounterCardDealt":
        if (event.source === "surge") {
          let at = dealt.length - 1;
          while (at >= 0 && dealt[at]!.instanceId !== event.instanceId) at--;
          if (at >= 0) dealt[at] = { ...dealt[at]!, fromSurge: true };
        }
        break;
      case "surgeTriggered":
        surged.push(event.instanceId);
        surgedAt.push({ instanceId: event.instanceId, atBeat: beatCount() });
        break;
      case "encounterCardRevealed":
        revealed.push({ instanceId: event.instanceId, cardId: event.cardId, playerId: event.playerId });
        if (surgeRevealed) surgeRevealedIds.push(event.instanceId);
        // Only in the reveal step: a card a step-2 effect reveals (a stage's "reveal a card") stays with the activation
        // it follows, as the recap groups it.
        if (activeIndex === VILLAIN_STEPS.indexOf("revealEncounterCards")) {
          const frame = frames.at(-1);
          if (frame) held.set(frame, { kind: "reveal", at: revealed.length - 1 });
          // Each card starts clean: a finished activation from before it is not this card's. One still resolving keeps
          // going (an attack whose effect reveals a card mid-activation).
          if (activation?.resolved || activation?.over) {
            if (inHand !== null) held.delete(inHand);
            activation = null;
            inHand = null;
          }
        }
        break;
      case "enemyActivated":
        begin(event.activation, event.enemyInstanceId, event.playerId);
        break;
      case "boostCardFlipped":
        if (ongoing(event.enemyInstanceId)) {
          const boost = { instanceId: event.instanceId, boostIcons: event.boostIcons, cancelled: null };
          activation = { ...activation!, boosts: [...activation!.boosts, boost] };
        }
        break;
      case "boostCancelled":
        if (activation) {
          // A card discarded while still facedown (Defiance, issue #348) was never flipped, so it joins the list here,
          // named: the discard pile is public.
          const listed =
            event.scope !== "discarded" || activation.boosts.some((b) => b.instanceId === event.instanceId);
          activation = {
            ...activation,
            boosts: listed
              ? activation.boosts.map((b) => (b.instanceId === event.instanceId ? { ...b, cancelled: event.scope } : b))
              : [...activation.boosts, { instanceId: event.instanceId, boostIcons: 0, cancelled: event.scope }],
          };
        }
        break;
      // Its Boost moved the card out before the count, so the amplify icons its flip reported add nothing (#1538).
      case "boostAmplifyWithheld":
        if (activation && activation.enemyInstanceId === event.holderInstanceId) {
          activation = {
            ...activation,
            boosts: activation.boosts.map((b) =>
              b.instanceId === event.instanceId ? { ...b, boostIcons: Math.max(0, b.boostIcons - event.icons) } : b,
            ),
          };
        }
        break;
      case "defenderDeclared":
        if (ongoing(event.attackInstanceId) && activation?.kind === "attack") {
          const name = nameThen(state, event.defenderInstanceId, events, at);
          activation = { ...activation, defender: { instanceId: event.defenderInstanceId, declined: false, name } };
        }
        break;
      // A "(defense)"-labeled card played during the attack: the attack's defense even though nobody was declared the
      // defender (the engine's own record is `defenseClaimOf`; the play is what the event stream shows).
      case "cardPlayed":
        if (
          activation?.kind === "attack" &&
          !activation.defender?.instanceId &&
          activeAbilityRefs(state, event.instanceId, deps).some(
            (ref) => deps.abilities[ref.id]?.label?.includes("defense") === true,
          )
        ) {
          activation = { ...activation, defender: { instanceId: event.instanceId, declined: false, labeled: true } };
        }
        break;
      // That "(defense)" card's play abandoned because its cost was left unpaid (#1235): it was not played, so it did
      // not defend. Its `cardPlayed` came first, often in an earlier command.
      case "playCostNotPaid":
        if (
          activation?.kind === "attack" &&
          activation.defender?.labeled &&
          activation.defender.instanceId === event.instanceId
        ) {
          activation = { ...activation, defender: null };
        }
        break;
      case "defenseDeclined":
        if (activation?.kind === "attack" && activation.enemyInstanceId === event.attackInstanceId) {
          activation = { ...activation, defender: { instanceId: null, declined: true } };
        }
        break;
      case "attackResolved": {
        const resolved: AttackBreakdown = {
          targetInstanceId: event.targetInstanceId,
          baseAtk: event.baseAtk,
          boostIcons: event.boostIcons,
          defenseReduction: event.defenseReduction,
          damageDealt: event.damageDealt,
          ...(event.damageTo ? { damageTo: event.damageTo } : {}),
          targetName: nameThen(state, event.damageTo ?? event.targetInstanceId, events, at),
        };
        const landing = event.damageDealt > 0 ? { landing: true as const } : {};
        if (activation?.kind === "attack" && ongoing(event.enemyInstanceId))
          activation = { ...activation, resolved, ...landing };
        break;
      }
      case "schemeResolved": {
        const resolved: SchemeBreakdown = {
          schemeInstanceId: event.schemeInstanceId,
          baseSch: event.baseSch,
          boostIcons: event.boostIcons,
          threatBonus: event.threatBonus,
          threatPlaced: event.threatPlaced,
        };
        const placing = event.threatPlaced > 0 ? { placing: true as const } : {};
        if (activation?.kind === "scheme" && ongoing(event.enemyInstanceId))
          activation = { ...activation, resolved, ...placing };
        break;
      }
      default:
        break;
    }
    if (activation && activation.enemyFacedownAs === undefined) {
      const role = facedownUntilLater(events, at, activation.enemyInstanceId);
      if (role) activation = { ...activation, enemyFacedownAs: role };
    }
    if (activation && activation.enemyName === undefined && faceVisible(state, activation.enemyInstanceId)) {
      activation = { ...activation, enemyName: nameAsOf(state, activation.enemyInstanceId, events, at) };
    }
    if (
      activation?.kind === "scheme" &&
      activation.placing &&
      // The first is the scheme's own: a stage it completes may set threat on the next before the placement settles.
      activation.placed === undefined &&
      event.type === "threatPlaced" &&
      event.schemeInstanceId === activation.resolved?.schemeInstanceId &&
      !isBoostEffect(event, activation)
    ) {
      activation = { ...activation, placed: event.amount };
    }
    if (
      activation?.kind === "scheme" &&
      activation.placing &&
      settlesScheme(event, activation.enemyInstanceId, activation.resolved?.schemeInstanceId)
    ) {
      const { placing: _placing, ...placed } = activation;
      activation = placed;
    }

    if (activation?.kind === "attack" && activation.landing && settlesAttack(event, activation.enemyInstanceId)) {
      const { landing: _landing, ...landed } = activation;
      activation = landed;
    }

    if (activation && inHand !== null) held.set(inHand, { kind: "activation", activation });

    if (described) {
      const text = beatTextWithStatus(described);
      const cards = inPhase() ? cardMentionsOf(text, state, events, at) : [];
      const schemeId = event.type === "threatPlaced" || event.type === "schemeResolved" ? event.schemeInstanceId : null;
      // The status is checked as the activation is announced, and again before it is initiated if the player's form
      // changed since: it then stops the other kind.
      const before = activation && !activation.announced && (opening() || frames.at(-1) === inHand);
      const cancelled = activation && before ? cancelledByStatus(event, activation) : null;
      if (activation && cancelled) {
        const kind = event.type === "statusRemoved" && event.reason === "cancelledAttack" ? "attack" : "scheme";
        if (activation.kind !== kind) activation = asBegun(kind, againstOf(activation), activation);
      }
      push(text, null, event, cards, isFriendlyHurt(events, at, state, activation), {
        ...(isOwnHit(events, at, activation) ? { ownHit: true as const } : {}),
        ...(isShare(events, at, activation) ? { share: true as const } : {}),
        ...(schemeId ? { schemeName: nameAsOf(state, schemeId, events, at) } : {}),
        ...(schemeId && schemeFaceAt(state, schemeId, events, at)
          ? { schemeFace: schemeFaceAt(state, schemeId, events, at)! }
          : {}),
        ...(event.type === "cardMoved" &&
        event.to.kind === "dealtEncounter" &&
        activeIndex === VILLAIN_STEPS.indexOf("dealEncounterCards")
          ? { deal: true as const }
          : {}),
        ...(cancelled ? { cancelled } : {}),
      });
      // The status card took its place before it was initiated.
      if (activation && cancelled) {
        activation = { ...activation, over: true };
        if (inHand !== null) held.set(inHand, { kind: "activation", activation });
        takeUp();
      }
      if (event.type === "attackResolved" && event.damageDealt > 0) {
        hit = {
          beatId: `beat-${nextBeatId - 1}`,
          enemyInstanceId: event.enemyInstanceId,
          targetInstanceId: event.damageTo ?? event.targetInstanceId,
          frameId: null,
          dealt: null,
          prevented: false,
          confirmed: false,
        };
      }
    }
  }

  return {
    round,
    tables,
    encounter: {
      dealt,
      revealed,
      surged,
      surgedAt,
      surgeRevealed: surgeRevealedIds,
      dealtBefore: carriedIn,
      current:
        !complete && activeIndex === VILLAIN_STEPS.indexOf("revealEncounterCards") ? (revealed.at(-1) ?? null) : null,
    },
    steps: working.steps.map((step, index) => ({
      ...step,
      beats: beats[index]!,
      status: statusOf(index, activeIndex, complete),
    })),
    activeStep: activeIndex < 0 ? null : activeIndex + 1,
    pausedAt: complete ? null : pausedAt,
    complete,
    nextBeatId,
    hit,
    surgeDealt: surgeDealt.slice(-40),
    waits,
    dealtBefore: dealtBefore.slice(-40),
    activation,
    nesting: { frames, held, inHand, begun },
  };
}

/**
 * The waiting activation whose steps this frame is, if it is that: the one initiated just before on the frame beneath,
 * else the first of that enemy's to have waited. Only the frame's description says whose steps they are.
 */
function stepsOfWaiting(
  event: Extract<GameEvent, { type: "framePushed" }>,
  held: ReadonlyMap<FrameId, Held>,
  beneath: FrameId | undefined,
): { readonly frameId: FrameId; readonly activation: ActivationBeat } | null {
  if (event.frame !== "enemyAttack" && event.frame !== "enemyScheme") return null;
  const on = beneath === undefined ? undefined : held.get(beneath);
  if (on?.kind === "activation") return on.waits ? { frameId: beneath!, activation: on.activation } : null;
  const kind = event.frame === "enemyAttack" ? "attack" : "scheme";
  for (const [frameId, of] of held) {
    if (of.kind !== "activation" || !of.waits || of.activation.over || of.activation.kind !== kind) continue;
    if (event.description.startsWith(`enemy ${kind} by ${of.activation.enemyInstanceId} `))
      return { frameId, activation: of.activation };
  }
  return null;
}

/** The status card the enemy discarded in place of an activation, if this event is that. */
const cancelledByStatus = (event: GameEvent, activation: ActivationBeat): "stunned" | "confused" | null =>
  event.type === "statusRemoved" &&
  (event.reason === "cancelledAttack" || event.reason === "cancelledSchemeOrThwart") &&
  event.instanceId === activation.enemyInstanceId &&
  (event.status === "stunned" || event.status === "confused")
    ? event.status
    : null;

function statusOf(index: number, activeIndex: number, complete: boolean): StepStatus {
  // Before the phase starts, nothing has run; once it ends, everything has.
  if (activeIndex < 0) return complete ? "done" : "pending";
  if (complete) return "done";
  if (index < activeIndex) return "done";
  return index === activeIndex ? "active" : "pending";
}

/**
 * Whose decision this is, as a standalone sentence — used by the choice overlay,
 * which can be open in any phase. `authority` is the rule that decided *who*
 * answers: Phase 3's whole point is that the encounter side never chooses for
 * itself, so a decision made on its behalf should say which rule put it there.
 */
export function decisionLabel(choice: ChoiceLike, state: GameState, viewer: PlayerId | null): string {
  const yours = choice.playerId === viewer;
  const who = shortSeatName(state, choice.playerId, viewer);
  switch (choice.authority) {
    // RRG "First Player": an encounter card names a target and several are
    // eligible, so the first player selects on the card's behalf.
    // A solo player picks for nobody but themselves, so the rule is not worth naming.
    case "firstPlayerTargets":
      if (state.players.length < 2) return t("decision.yours");
      return yours ? t("decision.firstPlayerTargets.you") : t("decision.firstPlayerTargets.other", { who });
    // RRG "First Player", "Simultaneous Resolution".
    case "firstPlayerOrders":
      return yours ? t("decision.firstPlayerOrders.you") : t("decision.firstPlayerOrders.other", { who });
    // MC56 p. 6 (the grim rule): "the enemy team" is the players, and the first player decides for it.
    case "enemyTeam":
      return yours ? t("decision.enemyTeam.you") : t("decision.enemyTeam.other", { who });
    default:
      if (choice.prompt.kind === "declareDefender") {
        return yours ? t("decision.declareDefender.you") : t("decision.declareDefender.other", { who });
      }
      // Wave 7 QA: the sheet said nothing about why it opened. The limit is the prompt's own (Psylocke's is two).
      if (choice.prompt.kind === "discardRestricted") {
        const limit = languageNow() === "en" ? numberWord(choice.prompt.limit) : String(choice.prompt.limit);
        return yours ? t("decision.overRestricted.you", { limit }) : t("decision.overRestricted.other", { who, limit });
      }
      return yours ? t("decision.yours") : t("decision.theirs", { who });
  }
}

/**
 * The line under an attack's breakdown naming who defended, or null when nobody did. RRG "Defend": an ally's DEF never
 * reduces the attack, so a defending ally says so; a "(defense)" card says that it was the defense. Readable from
 * `defenderDeclared` / the labeled play without waiting for the resolved beat.
 */
export function defenderLineOf(state: GameState, activation: ActivationBeat): string | null {
  if (activation.kind !== "attack" || !activation.defender || activation.defender.declined) return null;
  const id = activation.defender.instanceId;
  if (!id) return null;
  if (activation.defender.labeled) return t("villainPhase.defended", { name: cardName(state, id) });
  return cardOf(state, id)?.type === "ally" ? t("villainPhase.defendedNoDef", { name: cardName(state, id) }) : null;
}

/** RRG "Peril": no table talk, and nobody else may act while it is open. */
const perilNote = (state: GameState, playerId: PlayerId): string =>
  ` · ${t("villain.pause.peril", { name: playerName(state, playerId) })}`;

/**
 * The same decision, worded for the auto-advancing villain-phase screen. Only
 * this screen says "auto-advance paused", because only this screen auto-
 * advances — the overlay uses `decisionLabel` instead.
 */
export function pauseFor(
  choice: ChoiceLike,
  state: GameState,
  viewer: PlayerId | null,
  activation: ActivationBeat | null = null,
  deps?: EngineDeps,
): Pause {
  const yours = choice.playerId === viewer;
  const who = shortSeatName(state, choice.playerId, viewer);
  const timing = windowTimingOf(choice);
  const whose = yours ? t(`villainPhase.timing.yours.${timing}`) : t(`villainPhase.timing.theirs.${timing}`, { who });
  const counted = countedBoostOf(choice, state, activation, deps);
  // What the window is about ("The Break In is about to get 1 threat"), off the prompt's own event: "auto-advance paused
  // for your interrupt" alone left the player deciding on Great Responsibility without the amount or the scheme (#371).
  const about =
    choice.prompt.kind === "chooseTriggers"
      ? triggerChoiceHeadlineOf(state, choice, windowTimingOf(choice), viewer ?? choice.playerId)
      : null;
  const base = counted
    ? // Names the boost card: nothing else on screen does while the interrupt panel is up (issue #172), and two boost
      // cards turned up in one attack open two windows alike in everything else (issue #253).
      `${whose}: ${t(counted.reason === "turnedUp" ? "villainPhase.counted.turnedUp" : "villainPhase.counted.icons", {
        name: counted.name,
      })}${counted.icons === null ? "" : ` (${tPlural("villainPhase.icons", counted.icons)})`}`
    : choice.authority === "player" && choice.prompt.kind !== "declareDefender"
      ? about
        ? yours
          ? about
          : `${about} · ${whose}`
        : // The design canvas's exact phrase for an ordinary interrupt.
          yours
          ? t("villain.pause.yourWindow", { timing: t(`villain.timing.${windowTimingOf(choice)}`) })
          : t("villain.pause.forWho", { who })
      : // Another seat's decision starts with that hero's name, which keeps its capital ("Spider-Man declares a defender").
        t("villain.pause.decision", {
          what: yours ? lowerFirst(decisionLabel(choice, state, viewer)) : decisionLabel(choice, state, viewer),
        });

  return {
    playerId: choice.playerId,
    promptKind: choice.prompt.kind,
    authority: choice.authority,
    timing: windowTimingOf(choice),
    label: choice.soleDecider ? `${base}${perilNote(state, choice.playerId)}` : base,
    soleDecider: choice.soleDecider,
    offer: offerFor(choice, state),
    ...(counted ? { countedBoost: counted } : {}),
  };
}

/**
 * The boost card a window is about, off the window's own event: a "boost icons would be counted" window
 * (`boostIconsCounting.cardInstanceId`), with the icon count its flip reported in this activation's beats, or a
 * "boost card turned faceup" window (`boostCardTurnedFaceup.boostInstanceId`), with the icons that event announces.
 */
export function countedBoostOf(
  choice: ChoiceLike,
  state: GameState,
  activation: ActivationBeat | null,
  deps?: EngineDeps,
): CountedBoost | null {
  if (choice.prompt.kind !== "chooseTriggers") return null;
  const event = choice.prompt.event;
  if (event?.kind === "boostCardTurnedFaceup") {
    const instanceId = event.boostInstanceId;
    return { instanceId, name: cardName(state, instanceId), icons: event.boostIcons, reason: "turnedUp" };
  }
  if (event?.kind !== "boostIconsCounting") return null;
  const instanceId = event.cardInstanceId;
  // Chaos Control replaced the count (issue #1098): the activation counts that card, so the strip shows and inspects it
  // and the icons are its own (with the count's adjustments) where it was public. A card facedown in the deck again
  // (a deck reset shuffled it back) is never drawn or inspected: no strip then (`source: null`).
  const from = activationCountFromOf(state, event);
  if (from && from.id !== instanceId) {
    const name = t("villainPhase.counted.instead", { name: from.name, original: cardName(state, instanceId) });
    const icons =
      from.seen && deps
        ? Math.max(0, boostIconsFor(state, deps, from.id, event.playerId ?? undefined) + from.adjust)
        : null;
    const source = faceVisible(state, from.id) ? from.id : null;
    return { instanceId, source, name, icons, reason: "counting" };
  }
  const beat = activation?.boosts.find((boost) => boost.instanceId === instanceId);
  const icons = beat ? (beat.cancelled === "icons" ? 0 : beat.boostIcons) : null;
  return { instanceId, name: cardName(state, instanceId), icons, reason: "counting" };
}

/**
 * The docked panel's boost line under "happening now": the card a boost-count window is counting, with its icons, while
 * one is open; else the boost cards flipped so far by name; else that one is still facedown.
 */
export function activationBoostLineOf(
  activation: ActivationBeat,
  counted: CountedBoost | null,
  state: GameState,
): string | null {
  if (counted) {
    const icons = counted.icons === null ? "" : ` · ${tPlural("villainPhase.boostIcons", counted.icons)}`;
    const key = counted.reason === "turnedUp" ? "villainPhase.counted.turnedUp" : "villainPhase.counted.counting";
    return `${t(key, { name: counted.name })}${icons}`;
  }
  if (activation.boosts.length > 0) {
    return t("villainPhase.boostNames", {
      names: activation.boosts.map((boost) => cardName(state, boost.instanceId)).join(", "),
    });
  }
  return activation.resolved ? null : t("villainPhase.boostFacedown");
}

/**
 * What a paused decision is offering, in the same terms an answer sheet would
 * show a card by. For a defend it names the attack first (attacker → target),
 * because "declare your defender" alone doesn't say which enemy or who it's
 * hitting; everything else lists the options the engine actually parked
 * (`PendingChoice.options`), capped so a wide "choose target" doesn't run off
 * the panel.
 */
function offerFor(choice: ChoiceLike, state: GameState): string {
  const context =
    choice.prompt.kind === "declareDefender"
      ? `${cardName(state, choice.prompt.attack.enemyInstanceId)} → ${cardName(state, choice.prompt.attack.targetCharacterInstanceId)}. `
      : "";
  const labels = answeredOptionLabelsOf(state, choice);
  if (labels.length === 0) return context.trim();
  const shown = labels.slice(0, 4);
  const rest = labels.length - shown.length;
  const more = rest > 0 ? ` ${t("villainPhase.optionsMore", { count: rest })}` : "";
  return `${context}${t("villainPhase.options", { options: `${shown.join(", ")}${more}` })}`;
}

/** The fields both labelers read off a `PendingChoice`. */
interface ChoiceLike {
  readonly playerId: PlayerId;
  readonly prompt: ChoicePrompt;
  readonly authority: DecisionAuthority;
  readonly soleDecider: boolean;
  readonly options: readonly ChoiceOption[];
  /** The window frame a `chooseTriggers` choice answers for, to read which conditions its options answer. */
  readonly frameId?: FrameId | null | undefined;
  /** Present exactly when `authority` is `enemyTeam`. */
  readonly onBehalfOf?: ChoiceBehalf | undefined;
}

/** The authority tag on a choice sheet's bar: Peril outranks it, since Peril forbids any table talk. */
export function authorityTagOf(choice: Pick<ChoiceLike, "authority" | "soleDecider">): string {
  if (choice.soleDecider) return t("decision.tag.peril");
  return t(choice.authority === "enemyTeam" ? "decision.tag.enemyTeam" : "decision.tag.player");
}

/**
 * What an enemy-team choice shows under its title, from the engine's own strings (never retyped here): who is
 * deciding, whom the team acts against, the instruction, and the grim rule that is the "Why?". Null for every other
 * authority, whose sheets are unchanged.
 */
export interface EnemyTeamNotice {
  readonly tag: string;
  readonly decider: string;
  /** "The enemy team acts against Ana."; null when the effect resolves for no player. */
  readonly against: string | null;
  readonly instruction: string;
  readonly whyTitle: string;
  readonly rule: string;
}

export function enemyTeamNoticeOf(
  choice: ChoiceLike,
  state: GameState,
  viewer: PlayerId | null,
): EnemyTeamNotice | null {
  if (choice.authority !== "enemyTeam") return null;
  const facing = choice.onBehalfOf?.facingPlayerId ?? null;
  return {
    tag: authorityTagOf(choice),
    decider: decisionLabel(choice, state, viewer),
    against:
      facing === null
        ? null
        : facing === viewer
          ? t("decision.enemyTeam.againstYou")
          : t("decision.enemyTeam.against", { who: playerName(state, facing) }),
    instruction: t("decision.enemyTeam.instruction"),
    whyTitle: t("decision.enemyTeam.why"),
    rule: t("decision.enemyTeam.rule"),
  };
}

const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

/** One of the viewer's own cards or in-play abilities, offered by an open `chooseTriggers` window. */
export interface InlineInterruptOption {
  readonly optionId: string;
  readonly instanceId: InstanceId;
  /** The ability on offer, when the option is one (an identity's or an in-play card's own interrupt); null for a bare card. */
  readonly abilityId: AbilityId | null;
}

/**
 * The inline interrupt window (D11/P09/L02): when an optional interrupt or
 * response is open and it is *this* viewer's own decision, the walkthrough can
 * show each of their legal cards right there, with "Let it resolve" beside it,
 * instead of only narrating that a pause happened.
 *
 * Only `chooseTriggers` qualifies — every other prompt kind is either a
 * required decision with no "let it resolve" (a defend, an ordering) or not
 * the viewer's own card to play. Null whenever there is nothing of the
 * viewer's own to interrupt with, so the walkthrough falls back to the plain
 * narration (`pauseFor`) exactly as before. Null too for more options than the window has buttons for: the choice
 * sheet lists them all.
 *
 * `optionId` is submitted through the same `resolveChoice([optionId])` the
 * choice overlay would use for the same option, and an empty selection
 * (`resolveChoice([])`) is "let it resolve" — `chooseTriggers` is always
 * parked with `minSelections: 0` (`resolve/window.ts`) for exactly that
 * reason. Nothing here invents a new answer shape.
 */
export function inlineInterruptFor(
  choice: PendingChoice,
  viewer: PlayerId | null,
): readonly InlineInterruptOption[] | null {
  const options = offeredInterruptsOf(choice, viewer);
  return options.length > 0 && options.length <= INLINE_INTERRUPT_MAX ? options : null;
}

/** The viewer's own cards and abilities an open window offers, however many; empty for any other choice. */
export function offeredInterruptsOf(choice: PendingChoice, viewer: PlayerId | null): readonly InlineInterruptOption[] {
  if (choice.prompt.kind !== "chooseTriggers" || choice.playerId !== viewer) return [];
  return choice.options.flatMap((option) =>
    option.ref.kind === "card" || option.ref.kind === "ability"
      ? [
          {
            optionId: option.optionId,
            instanceId: option.ref.instanceId,
            abilityId: option.ref.kind === "ability" ? option.ref.abilityId : null,
          },
        ]
      : [],
  );
}

/**
 * Where a card offered by a window is played from: a hand, or the top of a deck (Magik's "you may play the top card of
 * your deck as if it was in your hand", the case in issue #253); null for a card in play.
 */
export function offeredFrom(state: GameState, instanceId: InstanceId): "hand" | "deckTop" | null {
  if (state.players.some((player) => player.hand.includes(instanceId))) return "hand";
  if (state.players.some((player) => player.deck[0] === instanceId)) return "deckTop";
  return null;
}

/**
 * What the option's button says. A card in a hand is *played* ("Play Backflip"); an ability on a card already in
 * play — an identity's own, an upgrade's — is *used*, and by its printed name where it has one ("Use Spider-Sense"),
 * since "Play Spider-Man" names something the player cannot do. The verb comes from where the card is, never from
 * the card's type: an ally's in-play response is used, and the same ally in hand would be played. One ability offered
 * once a card (#1655) says which card each button is for.
 */
export function interruptActionLabel(state: GameState, option: InlineInterruptOption): string {
  const verb = offeredFrom(state, option.instanceId) !== null ? "villainPhase.play" : "villainPhase.use";
  return t(verb, { name: interruptName(state, option) });
}

/** What the option's button names, without its verb: the card in a hand, or the ability's printed name. */
export function interruptName(state: GameState, option: InlineInterruptOption): string {
  const name = cardName(state, option.instanceId);
  const printed = option.abilityId
    ? activeAbilityRefs(state, option.instanceId).find((ref) => ref.id === option.abilityId)?.label
    : null;
  const answered = state.pendingChoice
    ? answeredCardNamesOf(state, state.pendingChoice).get(option.optionId)
    : undefined;
  const suffix = answered ? ` · ${answered}` : "";
  return `${offeredFrom(state, option.instanceId) !== null ? name : printed || name}${suffix}`;
}

/**
 * One `chooseTriggers` prompt is ONE multi-select (min 0, max N): every response the player wants from the same
 * condition goes in one answer (RRG 1.8 "Response", p. 36), so a window that offers two or more options cannot answer
 * "just this one" per button without forfeiting the others. With two or more options the buttons become toggles and
 * one control answers; with exactly one option the press stays a one-press answer (`inlineSingle`).
 */
export const inlineSingle = (options: readonly InlineInterruptOption[]): boolean => options.length < 2;

/**
 * How long a newly opened inline window ignores presses. An attack dealt two boost cards opens one window per card, the
 * second drawn the moment the first is answered, with its buttons where the first one's were: a second press on "Let
 * it resolve" (a double press, or a press again because nothing seemed to change) answered the second card's window
 * before the player had seen it (issue #253).
 */
export const INLINE_ARM_MS = 500;

/** The inline window on screen: the decision it was drawn for and when it first appeared. */
export interface InlineShown {
  readonly choiceId: string;
  readonly at: number;
}

/** The window now drawn for `choiceId`: the same window keeps the time it first appeared, a new one starts its own. */
export const inlineShownFor = (shown: InlineShown | null, choiceId: string, now: number): InlineShown =>
  shown?.choiceId === choiceId ? shown : { choiceId, at: now };

/**
 * Whether a press on a window drawn for `drawnFor` answers it: that window is still the open decision (`open`), it is
 * the one on screen, and it has been up for `INLINE_ARM_MS`. A press on a window that has since been answered never
 * answers the next one.
 */
export const inlinePressAnswers = (
  shown: InlineShown | null,
  drawnFor: string,
  open: string | null,
  now: number,
): boolean => shown !== null && shown.choiceId === drawnFor && open === drawnFor && now - shown.at >= INLINE_ARM_MS;

/**
 * Since when Skip has stood where the panel's named button does, which takes a press only `INLINE_ARM_MS` later: null
 * while there is a button to press or a question open anywhere, whose answer's second tap must not land on Skip.
 */
export const footSkipSince = (since: number | null, busy: boolean, now: number): number | null =>
  busy ? null : (since ?? now);

export const footSkipAnswers = (since: number | null, now: number): boolean =>
  since !== null && now - since >= INLINE_ARM_MS;

/** Toggles one option in the picks (kept in pick order, which is the order they resolve in); no more than `max`. */
export function toggleInlinePick(picked: readonly string[], optionId: string, max: number): readonly string[] {
  if (picked.includes(optionId)) return picked.filter((id) => id !== optionId);
  return picked.length >= max ? picked : [...picked, optionId];
}

/** The picks that are still on offer (a rebuilt window may have dropped one). */
export const livePicks = (picked: readonly string[], options: readonly InlineInterruptOption[]): readonly string[] =>
  picked.filter((id) => options.some((option) => option.optionId === id));

/** The one control that answers: "Let it resolve" with none picked, "Use Steel Skin" with one, "Use 2" with more. */
export function inlineConfirmLabel(
  state: GameState,
  options: readonly InlineInterruptOption[],
  picked: readonly string[],
): string {
  if (picked.length === 0) return t("villainPhase.letResolve");
  if (picked.length > 1) return t("villainPhase.useCount", { count: picked.length });
  const option = options.find((candidate) => candidate.optionId === picked[0]);
  return option ? interruptActionLabel(state, option) : t("villainPhase.useCount", { count: 1 });
}

/** An option button's label while the buttons are toggles: its pick number in front once picked ("1 · Use Steel Skin"). */
export function inlinePickLabel(action: string, picked: readonly string[], optionId: string): string {
  const index = picked.indexOf(optionId);
  return index < 0 ? action : `${index + 1} · ${action}`;
}

/**
 * The villain-phase screen's reveal/close pacing (`scenes/villain-phase.ts`'s `#syncTiming`), pulled out as plain
 * functions of the numbers the scene already tracks, so the decision itself is testable without a Phaser scene.
 *
 * `total` can grow between two calls to `advanceReveal` — the engine can hand over the *rest* of a villain phase
 * (a defended attack's damage, the remaining steps, the phase ending) in the very command that resolves the pause
 * the player was looking at, so the screen's reveal cursor can go from "a few beats behind" to "caught up" without
 * any further command ever arriving. That is exactly why `readyToAutoClose` must be re-checked on *every* tick of
 * the reveal timer, not only when a fresh store update lands: a phase that finishes revealing between two store
 * updates — the ordinary case, since nothing else happens on the table until the player's next action — would
 * otherwise sit fully shown and `complete` but never get checked again, and stay open until Skip. Regression: a
 * defended attack that resolved the rest of round 1's villain phase in the same command as the defend choice used
 * to hang exactly this way (found 2026-09-29 against `guide/tutorial-config.ts`'s scripted defend).
 */

/** One more beat shown, capped at `total` — what the reveal timer's own tick advances by. */
export function advanceReveal(revealed: number, total: number): number {
  return Math.min(revealed + 1, total);
}

/** Whether the screen should be starting its close timer: the engine actually left the phase, and every beat it
 * currently knows about has been shown. Depends on nothing but these three numbers — not on whether `revealed`
 * just moved because a store update landed or because the reveal timer ticked — so it must be safe, and correct,
 * to call this again after *either* kind of change. */
export function readyToAutoClose(complete: boolean, revealed: number, total: number): boolean {
  return complete && revealed >= total;
}

/** Where the recap stands against an open decision sheet, and whether the recap takes clicks. */
export interface RecapPlacement {
  /** True when the recap is drawn above the decision sheet (so the sheet is hidden and inert); false when the sheet is above it. */
  readonly recapOnTop: boolean;
  /** True when the recap's own controls (Continue, Skip, the inline answer) take presses. */
  readonly recapTakesInput: boolean;
}

/**
 * The recap against an open decision. While the recap is still narrating a decision that the sheet answers, the sheet
 * is above it and the recap takes no click, so nothing on the recap catches a press meant for the sheet. Once the
 * recap is finished (Continue is showing) it keeps the top and its input whatever decision is open: a response that
 * opens as the player phase begins is already pending behind the last step, and a Continue that did nothing there
 * read as a hung game. Continue closes the recap, and the sheet is then the screen's top. The inline interrupt the
 * recap answers itself also keeps the top.
 */
export function recapPlacementFor(input: {
  readonly pending: boolean;
  readonly inline: boolean;
  readonly finished: boolean;
  /**
   * The docked phase is holding the decision back (the owner's call, 2026-10-14): before the player started the phase,
   * or until they press ANSWER on its notice. The sheet stays hidden under the phase until then.
   */
  readonly held?: boolean;
  /**
   * The decision's sheet is docked in the phase's own panel (#231): the sheet is above the phase but covers only its
   * dock, so the phase's header (EXPAND, HIDE, PEEK AT TABLE) still takes presses beside it.
   */
  readonly docked?: boolean;
}): RecapPlacement {
  if (!input.pending) return { recapOnTop: true, recapTakesInput: true };
  const onTop = input.inline || input.finished || input.held === true;
  return { recapOnTop: onTop, recapTakesInput: onTop || input.docked === true };
}

/**
 * The decision a HIDE press puts away, so the hidden rail does not come straight back for it: the open choice only once
 * the replay has reached it and the player has seen it. Pressed while the engine is parked on a choice the replay has
 * not shown yet, it is none, so that choice brings the rail back when the replay gets there. Remembering it then left
 * the window hidden behind the handle with no prompt and no PLAY NOW tag, read as "my interrupt was never offered".
 */
export function choiceHiddenBy(pendingChoiceId: string | null, decisionDue: boolean): string | null {
  return decisionDue ? pendingChoiceId : null;
}
