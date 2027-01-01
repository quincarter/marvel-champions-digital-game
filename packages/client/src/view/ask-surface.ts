/**
 * Where a decision is asked (#659): in the yellow box beside the asking card, on the table among the cards in play, by
 * the hand, or on the decision sheet. Decided here alone; a table that turns out to have no room for its question still
 * falls back to the sheet. Pure.
 */

import type { EngineDeps, GameState, InstanceId, PendingChoice } from "@mc/engine";
import { answersInBox } from "./asked-box.js";
import { choiceInstructionOf, choiceSourceOf } from "./choice-source.js";
import { asksForCards } from "./found-cards.js";
import { asksWhichForm } from "./form-panels.js";
import type { Rect } from "./layout.js";
import { isSpendChoice, shownSpendChoice } from "./spend-choice.js";
import { spendQuestionOf } from "./spend-question.js";

export type AskSurface = "box" | "table" | "hand" | "sheet";

/** The yellow box as the table under it has to know it: its decision, the card that asks and where the box lies. */
export interface BoxAsk {
  readonly key: string;
  readonly source: InstanceId | null;
  readonly rect: Rect;
  /** It shows a hero's forms, taller than a box of words: the table's sides lift what they say clear of it. */
  readonly forms?: true;
}

export interface AskFacts {
  readonly state: GameState;
  readonly choice: PendingChoice;
  /** A table of loose cards is drawn: none in the classic layout. */
  readonly looseTable: boolean;
  readonly replay: boolean;
  /** The sheet can step aside to show the table: not docked, and not over a villain phase that has no way to it. */
  readonly canPeek: boolean;
  /** A docked villain phase runs the sheet. */
  readonly host: boolean;
  /** A guide or a lesson points at the sheet. */
  readonly guided: boolean;
  /** A setup instruction with no card asks. */
  readonly instruction: boolean;
  /** Cards turned up for one player alone, behind a tap to show them. */
  readonly lookAtGate: boolean;
  /** Cards found in a pile, which lie facedown over the table until the player who may look turns them over. */
  readonly found: boolean;
  /** The log lies over the whole table. */
  readonly logCovers: boolean;
  /** The Board's own question (a cost of a play under way), not a decision of the engine's. */
  readonly local: boolean;
  /** The hand can ask it: cards of the hand, a payment out of it, or cards found in a pile and held as one. */
  readonly hand: boolean;
  /** Every answer is a card in play, asked for by a card. */
  readonly inPlay: boolean;
  /** A small screen's table has a box for a question. */
  readonly smallRoom: boolean;
  /** A wide table's own prompt box takes a pick among cards in play, or a payment. */
  readonly wideRoom: boolean;
  /** It is paid for with cards, of the hand and in play. */
  readonly payment: boolean;
}

/**
 * Whether a table of loose cards has a way of its own to ask `choice`, on its cards or with the cards that pay for it: a
 * villain phase steps off the table for it (`askSurfaceOf` then says where it goes). What this leaves out is asked on
 * the sheet, docked beside that phase.
 */
export function tableCanAsk(state: GameState, choice: PendingChoice, deps: EngineDeps): boolean {
  if (choiceSourceOf(state, choice) === null && choiceInstructionOf(state, choice) !== null) return false;
  return isSpendChoice(choice)
    ? spendQuestionOf(state, choice, shownSpendChoice(choice), [], "", deps) !== null
    : asksForCards(state, choice);
}

export function askSurfaceOf(facts: AskFacts): AskSurface {
  const { state, choice, looseTable, replay, canPeek, host, guided, instruction, lookAtGate } = facts;
  // The table is not there to be asked on: something else holds the sheet, or what it asks about is not the table's.
  if (!canPeek || host || guided || (lookAtGate && !facts.found)) return "sheet";
  if (
    looseTable &&
    !replay &&
    !facts.logCovers &&
    !facts.local &&
    (answersInBox(state, choice) || asksWhichForm(state, choice))
  )
    return "box";
  if (instruction) return "sheet";
  if (facts.hand && (facts.smallRoom || (facts.payment && facts.wideRoom))) return "hand";
  if (facts.inPlay && (facts.smallRoom || facts.wideRoom)) return "table";
  return "sheet";
}
