/**
 * What the player has picked so far on the Board, and the plain rules for
 * reading it. No Phaser imports: this is the part of the table's interaction
 * state that can be reasoned about without a canvas.
 */

import { gameDeps } from "../../content/game-deps.js";
import type {
  Command,
  CostSelection,
  DelegableCostPart,
  GameState,
  InstanceId,
  LegalAction,
  PlayerId,
} from "@mc/engine";
import { ink } from "../../tokens.js";
import type { CostChoicePrompt } from "../../view/cost-choice-model.js";
import type { ConsentHelper, CostHelpPrompt } from "../../view/cost-help-model.js";
import type { DiscardChoiceState } from "../../view/discard-choice-model.js";
import type { DividePowerState } from "../../view/divide-power.js";
import type { PowerKind, PowerSource } from "../../view/attacker-choice.js";
import type { FormSource } from "../../view/change-form-choice.js";
import type { InPlayCostChoiceState } from "../../view/in-play-cost-choice.js";
import type { FocusTarget } from "../../view/focus.js";
import type { BasicAction } from "../../view/highlights.js";
import type { EventAbilityOption } from "../../view/event-ability-choice.js";
import type { HandUseOption } from "../../view/hand-use-choice.js";
import { paymentCardState, type PaymentState } from "../../view/payment-model.js";
import { aimedAt, type SearchedPickView } from "../../view/play-aim.js";
import type { PlayDestinationChoice } from "../../view/play-destination.js";
import type { ThwartStatOption } from "../../view/thwart-stat-choice.js";

/** What the player has picked so far, when an action needs a target or a payment. */
export type Selection =
  | { readonly kind: "idle" }
  /** An action-bar button or a hand card is chosen; now pick what it aims at. */
  | {
      readonly kind: "targeting";
      readonly action: LegalAction;
      readonly prompt: string;
      /** A hand play asking which host or cost pick: the seat the card enters under, for the play that follows the pick. */
      readonly playAs?: { readonly controllerId: PlayerId | null };
    }
  /**
   * A card is chosen and aimed; now pick what pays for it. The design makes
   * this a mode over the hand rather than a dialog (`Board - Phone`: a red
   * "PAYING 1 / 3" bar above a hand you tap), so it lives on the Board.
   */
  | { readonly kind: "paying"; readonly payment: PaymentState }
  /**
   * A basic attack or thwart its character may divide among several targets (Wasp's Giant face; issue #322): tap a
   * target to place a point on it, then Confirm (`view/divide-power.ts`).
   */
  | { readonly kind: "dividingPower"; readonly choice: DividePowerState }
  /**
   * A card or ability whose cost is "discard N cards from your hand" (Shield
   * Toss, `03006`) is chosen; now pick which — and for a cost like Shield
   * Toss's with no printed cap, how many. Modeled the same way as `paying`:
   * a mode over the hand, never a dialog (`view/discard-choice-model.ts`).
   */
  | { readonly kind: "choosingDiscard"; readonly choice: DiscardChoiceState }
  /**
   * A "play under any player's control" card is chosen; now pick whose control
   * it enters play under. The engine lists every seat it may legally go to
   * (`LegalAction.controllers`) — a seat already at "max 1 per player" is not
   * one of them.
   */
  | { readonly kind: "choosingController"; readonly action: LegalAction; readonly controllers: readonly PlayerId[] }
  /**
   * The play's cost has a choice among cards in play (any number of allies to exhaust, which upgrade to discard): pick
   * which, with a running count, then Confirm (`view/in-play-cost-choice.ts`). Asked after a host, a seat and a
   * branch are settled and before payment, so what is picked is sent with the payment.
   */
  | {
      readonly kind: "choosingInPlayCost";
      readonly choice: InPlayCostChoiceState;
      readonly target: InstanceId | null;
      readonly controllerId: PlayerId | null;
      readonly costSelection?: CostSelection;
    }
  /**
   * A card that costs nothing was tapped; now say whether to play it. Every other play already passes through a
   * mode the player can back out of — payment, a discard cost, a controller — and a free card had none, so a
   * stray tap on Spiritual Meditation played it, with no way back. Reported from play.
   */
  | {
      readonly kind: "confirmingPlay";
      readonly action: LegalAction;
      readonly controllerId: PlayerId | null;
      /** What "Play it" sends: the play aimed at the pick made before the question (#1050); `action.example` without. */
      readonly command?: Command;
    }
  /**
   * A warning before something goes out ("Exhaust Iron Man?", "End your turn?"), asked in the yellow box of a table of
   * loose cards rather than over the table (`BoardController#askInBox`).
   */
  | {
      readonly kind: "warned";
      readonly warning: BoxWarning;
      /** `performance.now()` as it was asked. */
      readonly askedAt: number;
      /** `SessionStore.seatChanges` as it was asked. */
      readonly seats: number;
    }
  /**
   * Attack (or Thwart) was pressed while more than one character could make it — the hero and an ally, say — so
   * which one goes first is the player's call, not whichever `legalActions` listed first. Each attack is its own
   * action, so the order the player picks them in is the order their effects happen in.
   */
  | {
      readonly kind: "choosingSource";
      readonly power: PowerKind;
      readonly sources: readonly PowerSource[];
      /** What they go at, when that was picked first ("Attack it" in Inspect): who goes is then the last question. */
      readonly target?: InstanceId;
    }
  /**
   * Change Form was pressed while more than one destination form is legal — Spectrum's energy/density/mass forms,
   * Ant-Man/Wasp's Giant form (`view/change-form-choice.ts`) — so which form to become is the player's call, not
   * whichever `legalActions` listed first.
   */
  | { readonly kind: "choosingForm"; readonly sources: readonly FormSource[] }
  /**
   * A basic thwart is aimed at a scheme that lets the player use ATK instead of THW (The Red House, issue #365):
   * which stat is the player's call (`view/thwart-stat-choice.ts`), asked before any cost. Cancel sends nothing.
   */
  | {
      readonly kind: "choosingThwartStat";
      readonly action: LegalAction;
      readonly schemeId: InstanceId;
      readonly options: readonly ThwartStatOption[];
    }
  /**
   * An event with more than one usable Action ability was played (RRG 1.8 "Event", p. 18): which one is the player's
   * call, asked before anything is paid (`view/event-ability-choice.ts`). Cancel puts the card back with nothing spent.
   */
  | { readonly kind: "choosingAbility"; readonly entry: LegalAction; readonly options: readonly EventAbilityOption[] }
  /**
   * A hand card with an Action that works from the hand was tapped (Slingshot, issue #634): playing it or using that
   * Action is the player's call (`view/hand-use-choice.ts`), asked before anything is paid. Cancel sends nothing.
   */
  | {
      readonly kind: "choosingHandUse";
      readonly instanceId: InstanceId;
      readonly options: readonly HandUseOption[];
      /** A card in play dropped here, where more than one of its abilities could go (`view/ability-aim.ts`). */
      readonly target?: InstanceId;
      /** The card was tapped in play (`BoardController#onCharacterTap`): reading it is one of the answers. */
      readonly inPlay?: true;
      /** `SessionStore.seatChanges` when it was asked: another seat shown takes the question away. */
      readonly seats: number;
    }
  /**
   * An ally that may go to the player's own area or to a scenario area (the mission area, MC45 p. 5) was chosen: where
   * it goes is the player's call, asked before its cost is priced since a reduction can read the destination
   * (`view/play-destination.ts`). The play carries on with the pick already made (host, seat), as `#playAs` left it.
   */
  | {
      /**
       * A cost that searches the encounter deck and discard pile for a minion (Hunted) listed more than one, or the ally
       * in a discard pile Make the Call pays for: the cards are not on the board, so they are chosen from a list that
       * names each one's area (`view/play-aim.ts`).
       */
      readonly kind: "choosingSearched";
      readonly entry: LegalAction;
      readonly pick: SearchedPickView;
      /** The option selected so far, for a list that waits for Confirm (Make the Call); null until a tap. */
      readonly chosen: InstanceId | null;
      /** The page of a list longer than the sheet holds (`view/searched-pick-layout.ts`); 0 until Next. */
      readonly page: number;
      readonly controllerId: PlayerId | null;
      readonly confirmFree: boolean;
    }
  | {
      readonly kind: "choosingDestination";
      readonly entry: LegalAction;
      readonly choice: PlayDestinationChoice;
      readonly target: InstanceId | null;
      readonly controllerId: PlayerId | null;
      readonly confirmFree: boolean;
    }
  /**
   * An either/or cost branch, or how many counters an "up to N" cost removes, needs choosing before payment can
   * even be priced — a branch changes what the cost *is* (docs/phase7-wave3.md §3.32, §3.36), so this happens
   * before, not during, the payment mode (`view/cost-choice-model.ts`).
   */
  | {
      readonly kind: "choosingCostSelection";
      readonly action: LegalAction;
      readonly target: InstanceId | null;
      readonly controllerId: PlayerId | null;
      readonly prompt: CostChoicePrompt;
      /** The value a long counter list's stepper rests on (`view/cost-choice-model.ts`), kept here so a redraw keeps it. */
      readonly stepIndex: number;
      /** The answers already given to earlier prompts of the same cost (branch, counter count), kept until all are in. */
      readonly answers: CostSelection;
    }
  /**
   * Which counters a play or an ability use about to be sent takes for its "remove a counter of any type" cost, when its
   * card holds more than one type (`counterTypesPromptFor`; review of #1172). The command is built: the answer only adds
   * `costSelection.counterTypes` to it, and it goes on as it would have (`payment` for the alliance-help step).
   */
  | {
      readonly kind: "choosingCounterTypes";
      readonly command: Command;
      readonly payment: PaymentState | null;
      readonly prompt: CostChoicePrompt;
    }
  /**
   * An ability whose cost any player may help pay (`LegalAction.costHelp`, Coordinated Effort) asks, before anything
   * else, who pays each part another player can take over ("Who takes the damage?"). One prompt at a time, `index` of
   * `prompts`; `answers` grow by one per answer and become `costSelection.paidBy` of the entry's command. `resume` is
   * the step the answer goes back into: the hand play or the ability use that was interrupted.
   */
  | {
      readonly kind: "choosingCostHelp";
      readonly entry: LegalAction;
      readonly prompts: readonly CostHelpPrompt[];
      readonly answers: readonly (readonly [DelegableCostPart, PlayerId])[];
      readonly resume: "ability" | { readonly play: { readonly confirmFree: boolean } };
    }
  /**
   * A command that spends another seat's card or hands that seat a part of the cost (an alliance card's payment, RRG
   * 1.8 "Alliance", p. 6; an ability on a card that any player may help pay, `costsPayableByAnyPlayer`) is first agreed
   * to by each of those players, one at a time, in seat order (docs/phase7-wave4.md §4 Q10, "USER DECISION
   * 2026-09-25"). Hot-seat: this is a same-device, pass-the-controller prompt, not a network request
   * (`view/payment-model.ts`'s `allianceHelpersOf` own doc comment). `approved` grows by one seat per approval; declining
   * drops the whole flow and returns to `paying` with the same `payment` (null when the command had no payment: then
   * the play is simply dropped), so the payer can change what they picked rather than starting the play over.
   */
  | {
      readonly kind: "confirmingAllianceHelp";
      readonly payment: PaymentState | null;
      readonly command: Command;
      readonly helpers: readonly ConsentHelper[];
      readonly approved: readonly PlayerId[];
    };

export type TargetState = "rest" | "selected" | "unavailable";

/** The card whose action is being aimed (a character's attack), or null when nothing is or the action has none. */
export function targetingSourceOf(selection: Selection): InstanceId | null {
  if (selection.kind !== "targeting") return null;
  const { action } = selection.action;
  return "instanceId" in action ? action.instanceId : null;
}

/** How a card on the table reads against whatever decision is open. */
export function targetState(selection: Selection, id: InstanceId): TargetState {
  if (selection.kind === "targeting") {
    return selection.action.targets.includes(id) ? "selected" : "unavailable";
  }
  if (selection.kind === "paying") {
    return paymentCardState(selection.payment, id);
  }
  if (selection.kind === "dividingPower") {
    const { choice } = selection;
    if (choice.shares.some((share) => share.targetInstanceId === id)) return "selected";
    return choice.action.targets.includes(id) ? "rest" : "unavailable";
  }
  if (selection.kind === "choosingDiscard") {
    if (selection.choice.picked.includes(id)) return "selected";
    return selection.choice.candidates.includes(id) ? "rest" : "unavailable";
  }
  if (selection.kind === "choosingInPlayCost") {
    const { choice } = selection;
    const picked = choice.picks[choice.slots[choice.index]!.slot] ?? [];
    if (picked.includes(id)) return "selected";
    return choice.slots[choice.index]!.candidates.includes(id) ? "rest" : "unavailable";
  }
  if (selection.kind === "choosingController") {
    return "rest";
  }
  if (selection.kind === "choosingAbility") {
    const { action } = selection.entry;
    return action.kind === "playCard" && action.instanceId === id ? "selected" : "unavailable";
  }
  if (selection.kind === "choosingHandUse") {
    return selection.instanceId === id ? "selected" : "unavailable";
  }
  if (selection.kind === "choosingDestination" || selection.kind === "choosingSearched") {
    const { action } = selection.entry;
    return action.kind === "playCard" && action.instanceId === id ? "selected" : "unavailable";
  }
  if (selection.kind === "confirmingPlay") {
    // The card being asked about wears the ring; everything else steps back, as in any other open decision.
    const { action } = selection.action;
    return action.kind === "playCard" && action.instanceId === id ? "selected" : "unavailable";
  }
  if (selection.kind === "choosingThwartStat") {
    // The scheme being thwarted wears the ring, as the card does in the other over-the-hand questions.
    return selection.schemeId === id ? "selected" : "unavailable";
  }
  if (selection.kind === "choosingSource") {
    return selection.sources.some((source) => source.instanceId === id) ? "selected" : "unavailable";
  }
  return "rest";
}

/** A yes or no the table asks before it goes on, with its own words. */
export interface BoxWarning {
  readonly title: string;
  readonly sentence: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  readonly onConfirm: () => void;
  /** The player backed out, or (`unanswered`) the game moved on under the question. */
  readonly onCancel?: (unanswered?: boolean) => void;
}

/** `targetState` for a card's edge on the looser tables: gold while it is there to be picked, red once it is. */
export function edgeState(selection: Selection, id: InstanceId): TargetState | "aimed" {
  const state = targetState(selection, id);
  return (selection.kind === "targeting" || selection.kind === "choosingSource") && state === "selected"
    ? "aimed"
    : state;
}

/** The edge of a card drawn by a part every table shares: the looser tables' gold, or the classic table's red. */
export const sharedEdge = (
  ctx: { readonly looseCards?: unknown; readonly controller: { readonly selection: Selection } },
  id: InstanceId,
): TargetState | "aimed" => (ctx.looseCards ? edgeState : targetState)(ctx.controller.selection, id);

/** The questions a press on a card in play answers. The rest are answered on the bar, or by a hero or a hand card. */
const ANSWERED_ON_THE_TABLE: ReadonlySet<Selection["kind"]> = new Set([
  "targeting",
  "paying",
  "dividingPower",
  "choosingDiscard",
  "choosingInPlayCost",
  "choosingSource",
]);

/** Whether pressing card `id` on the table is an answer to the open question. */
export function answersOnTable(selection: Selection, id: InstanceId): boolean {
  return ANSWERED_ON_THE_TABLE.has(selection.kind) && targetState(selection, id) !== "unavailable";
}

/**
 * Which card a tap on `id`, a card drawn over its `host`, answers for: the host, while the open mode can take the host
 * and not the card over it, so a picture never leaves a dead spot on a target. Choosing a player, only a hero answers.
 */
export function tapAnswersFor(selection: Selection, id: InstanceId, host: InstanceId): InstanceId {
  if (selection.kind === "choosingController") return host;
  const open = (card: InstanceId): boolean => targetState(selection, card) !== "unavailable";
  return !open(id) && open(host) ? host : id;
}

/**
 * "Out of scope" opacity while a decision is open (dim, don't hide). During
 * targeting that means "not a legal target"; during payment it means "not
 * something you can spend" — a resource ability in play is, and the villain
 * is not.
 */
export function dimAlpha(selection: Selection, id: InstanceId): number {
  return targetState(selection, id) === "unavailable" ? ink.illegal : 1;
}

/**
 * The strength of a card that every table draws alike: `dimAlpha`, or in full on a table of loose cards. There what can
 * answer or pay is lit, and only a card barred from being the target goes dark (`table-targeting.ts`).
 */
export const cardStrength = (
  ctx: { readonly looseCards?: boolean; readonly controller: { readonly selection: Selection } },
  id: InstanceId,
): number => (ctx.looseCards ? 1 : dimAlpha(ctx.controller.selection, id));

export const BASIC_TO_KIND: Record<BasicAction, string> = {
  attack: "basicAttack",
  thwart: "basicThwart",
  recover: "basicRecover",
  changeForm: "changeForm",
  endTurn: "endTurn",
};

export const basicKindOf = (entry: LegalAction): BasicAction | null => {
  for (const [action, kind] of Object.entries(BASIC_TO_KIND)) {
    if (entry.action.kind === kind) return action as BasicAction;
  }
  return null;
};

/** The identity whose "+N" is among the drawn focus keys, or null (`focusKey`). */
export function identityNotesIn(keys: Iterable<string>): InstanceId | null {
  const prefix = "identityNotes:";
  for (const key of keys) if (key.startsWith(prefix)) return key.slice(prefix.length) as InstanceId;
  return null;
}

/** One string per focusable thing, so a rect can be looked up by what it is. */
export const focusKey = (target: FocusTarget): string =>
  target.kind === "card"
    ? `card:${target.instanceId}`
    : target.kind === "basic"
      ? `basic:${target.action}`
      : target.kind === "teamUp"
        ? `teamUp:${target.pairKey}`
        : target.kind === "confirm"
          ? "confirm"
          : target.kind === "undo"
            ? "undo"
            : target.kind === "xLess"
              ? "xLess"
              : target.kind === "xMore"
                ? "xMore"
                : target.kind === "bar"
                  ? `bar:${target.index}`
                  : target.kind === "prompt"
                    ? `prompt:${target.index}`
                    : target.kind === "story"
                      ? "story"
                      : target.kind === "storyGuide"
                        ? "storyGuide"
                        : target.kind === "missionCard"
                          ? `missionCard:${target.button}`
                          : target.kind === "music"
                            ? "music"
                            : target.kind === "watch"
                              ? "watch"
                              : target.kind === "theme"
                                ? "theme"
                                : target.kind === "discard"
                                  ? "discard"
                                  : target.kind === "victoryDisplay" || target.kind === "encounterDeck"
                                    ? target.kind
                                    : target.kind === "strip"
                                      ? `strip:${target.key}`
                                      : target.kind === "scenarioArea"
                                        ? `scenarioArea:${target.name}`
                                        : target.kind === "playGroup"
                                          ? `playGroup:${target.group}`
                                          : target.kind === "identityNotes"
                                            ? `identityNotes:${target.instanceId}`
                                            : target.kind === "playAreaSort"
                                              ? "playAreaSort"
                                              : target.kind === "handSort"
                                                ? "handSort"
                                                : target.kind;

/**
 * Re-aims the engine's example command at the target the player picked. Only
 * the target field changes: the payment and cost picks the engine found stay
 * exactly as it produced them.
 */
export function retarget(game: GameState, command: Command, target: InstanceId): Command {
  switch (command.type) {
    case "basicAttack":
      return { ...command, targetInstanceId: target };
    case "basicThwart":
      return { ...command, schemeInstanceId: target };
    // A play or an ability carries no target field of its own for a cost pick (an attach host, a chosen card, a card
    // whose printed cost is paid): it goes in the slot the card's own cost declares (`view/play-aim.ts`).
    case "playCard":
    case "useAbility":
      return aimedAt(game, gameDeps(), command, target);
    default:
      return command;
  }
}
