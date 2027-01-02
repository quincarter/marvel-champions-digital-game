/**
 * The questions a table of loose cards asks in a yellow box beside the card that asks, rather than on the decision
 * sheet (#659): one of several effects, a number, a yes or no, which keyword comes first, and an ability to use or
 * pass. Which decisions those are is decided here alone,
 * and so is what the box says; only which form to change to is asked in pictures (`form-panels.ts`). A pick of cards in
 * play is asked on the table itself (`table-question.ts`).
 * Pure; every word and number is the sheet's own.
 */

import { getInstance, type EngineDeps, type GameState, type PendingChoice } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { abilityShortLabelOf } from "./ability-label.js";
import { unavailableOptionReasons } from "./ability-refusal.js";
import { characterPanel } from "./board-model.js";
import { pickCapNoteOf } from "./capped-pick.js";
import { choiceRowsOf } from "./choice-option-rows.js";
import { choiceSheetNoteOf } from "./choice-sheet-notes.js";
import { choiceHeadOf, choiceOptionName, choiceOptionNotesOf } from "./choice-option-words.js";
import { choiceInstructionOf, instructionHeaderName, promptTitleOf } from "./choice-source.js";
import { choiceSourcePanelOf, sourceCardPanelFor, type ChoiceSourcePanel } from "./choice-source-panel.js";
import type { groupOptionLabel } from "./epic-lobby-model.js";
import { isSpendChoice } from "./spend-choice.js";
import { ticTacToeGridOf } from "./tic-tac-toe-grid.js";
import { triggerCaption, triggerOrdinal } from "./trigger-caption.js";
import { triggerSubjectPanelOf, triggerWindowContextOf } from "./trigger-window-context.js";
import { spendTypeOf } from "./typed-spend.js";
import { isBreakChoice } from "./break-timer.js";
import { keywordOrderTilesOf } from "./keyword-order-choice.js";
import { reportNumberEntryOf, type ReportNumberEntry } from "./report-fact-entry.js";
import { decisionLabel } from "./villain-walkthrough.js";

/** One card's ability or one effect, as a button of the box. */
export interface BoxOption {
  readonly kind: "option";
  readonly optionId: string;
  readonly label: string;
  /** How many identical answers this one stands for, where more than one: said beside the label, never in it. */
  readonly copies?: number;
  /** Smaller lines under the label: the ability and its cost, its printed words, what it prevents. */
  readonly notes: readonly string[];
  /** The card this answer is about, where the answers are not all the asking card's. */
  readonly card: ChoiceSourcePanel | null;
}

/** An effect the card prints that cannot be chosen now, and why. */
export interface BoxBarred {
  readonly kind: "barred";
  readonly label: string;
  readonly why: string;
}

export type BoxRow = BoxOption | BoxBarred;

export interface AskedBox {
  /** The card that asks; null where what asks is not a card, and `lines` say what it is. */
  readonly asker: ChoiceSourcePanel | null;
  readonly title: string;
  /** What the box says under its title, top to bottom. */
  readonly lines: readonly string[];
  /** The answers under the head; none where the head says all there is of the one. */
  readonly rows: readonly BoxRow[];
  /** A number out of more than fit as a button each: − and + and quick numbers stand in for the rows. */
  readonly number: ReportNumberEntry | null;
  /** One press is the whole answer; else answers are picked and then confirmed. */
  readonly direct: boolean;
  /** The one ability there is to use: its button says to use it, beside the way to pass. */
  readonly lone: { readonly optionId: string; readonly label: string } | null;
}

/** The questions answered in words or numbers, none of them a card. */
const WORD_PROMPTS: ReadonlySet<PendingChoice["prompt"]["kind"]> = new Set([
  "chooseOption",
  "chooseNumber",
  "chooseCostCounters",
  "chooseCounters",
  "chooseFromList",
  "reportFact",
]);
/**
 * An order of one card's keywords, or of several minions': the answers are the keywords, in words. Not `orderSpecials`,
 * which can list incite and surge too: its other answers are cards, and those want their pictures on the sheet.
 */
const KEYWORD_PROMPTS: ReadonlySet<PendingChoice["prompt"]["kind"]> = new Set([
  "orderKeywords",
  "orderWhenRevealed",
  "orderLoopKeywords",
]);

/** Whether `choice` is one the box asks: a choice among words or numbers, or among abilities to use. */
export function answersInBox(state: GameState, choice: PendingChoice): boolean {
  const { prompt, options } = choice;
  if (choice.authority === "enemyTeam" || choice.maxSelections === 0) return false;
  // A break has a clock of its own on the sheet. Any other number to report lists no options: the stepper answers it.
  if (isBreakChoice(choice)) return false;
  if (reportNumberEntryOf(choice) !== null) return true;
  if (options.length === 0) return false;
  if (KEYWORD_PROMPTS.has(prompt.kind)) return true;
  if (WORD_PROMPTS.has(prompt.kind))
    return (
      options.every((option) => option.ref.kind === "none") &&
      !isSpendChoice(choice) &&
      spendTypeOf(state, choice) === null &&
      ticTacToeGridOf(state, choice) === null
    );
  if (prompt.kind !== "chooseTriggers" && prompt.kind !== "orderTriggers") return false;
  return options.every((option) => option.ref.kind === "ability");
}

export interface BoxAsked {
  readonly state: GameState;
  /** The choice as drawn: identical options grouped. */
  readonly choice: PendingChoice;
  /** How many identical options each shown one stands for, where more than one. */
  readonly copies: ReadonlyMap<string, number>;
  readonly viewer: PendingChoice["playerId"];
  readonly perspectiveId: PendingChoice["playerId"] | null;
  /** The room's epic state, whose group labels name tables. */
  readonly epic: Parameters<typeof groupOptionLabel>[0];
  readonly deps: EngineDeps;
}

/** The first paragraph of the card's words, the offered ability's (`abilityFirst`). */
const shortText = (panel: ChoiceSourcePanel): string => panel.rulesText.split("\n").find((line) => line.trim()) ?? "";

const copiesOf = ({ copies }: BoxAsked, optionId: string): { copies?: number } => {
  const times = copies.get(optionId);
  return times ? { copies: times } : {};
};

function effectRows(asked: BoxAsked): BoxRow[] {
  const { state, choice, deps } = asked;
  const unavailable =
    choice.prompt.kind === "chooseOption" && choice.prompt.unavailable
      ? unavailableOptionReasons(state, choice.prompt.unavailable, deps)
      : [];
  const said = choiceOptionNotesOf(state, choice, deps);
  return choiceRowsOf(choice, unavailable).map((row): BoxRow => {
    if (row.kind === "unavailable")
      return { kind: "barred", label: row.label, why: t("choice.notAvailable", { why: row.why }) };
    const option = choice.options[row.optionIndex]!;
    const { optionId } = option;
    const [label = "", ...notes] = choiceOptionName(state, option, asked).split("\n");
    const prevents = said.prevents.get(optionId)?.note;
    return {
      kind: "option",
      optionId,
      label,
      ...copiesOf(asked, optionId),
      notes: [...notes, ...said.lines(optionId), ...(prevents ? [prevents] : [])],
      card: null,
    };
  });
}

function keywordRows({ state, choice, viewer, deps }: BoxAsked): BoxOption[] {
  const tiles = keywordOrderTilesOf(choice, state)?.values() ?? [];
  return [...tiles].map(({ optionId, name, subject, line, instanceId }) => ({
    kind: "option",
    optionId,
    label: name,
    notes: [subject, line].filter((words): words is string => Boolean(words)),
    card: instanceId ? sourceCardPanelFor(state, instanceId, viewer, deps) : null,
  }));
}

function abilityRows(asked: BoxAsked): BoxOption[] {
  const { state, choice, viewer, deps } = asked;
  const said = choiceOptionNotesOf(state, choice, deps);
  return choice.options.flatMap((option): BoxOption[] => {
    const { ref, optionId } = option;
    if (ref.kind !== "ability") return [];
    const card = sourceCardPanelFor(state, ref.instanceId, viewer, deps, null, ref.abilityId);
    const ordinal = said.answered.has(optionId)
      ? ` · ${said.answered.get(optionId)}`
      : triggerOrdinal(choice.options, optionId, (a, b) => {
          const [x, y] = [a, b] as readonly PendingChoice["options"][number]["ref"][];
          return (
            x!.kind === "ability" &&
            y!.kind === "ability" &&
            x!.instanceId === y!.instanceId &&
            x!.abilityId === y!.abilityId
          );
        });
    const short = abilityShortLabelOf(state, ref.instanceId, ref.abilityId, deps);
    const caption = short || ordinal || getInstance(state, ref.instanceId)?.attachedTo;
    const prevents = said.prevents.get(optionId)?.note;
    const notes = [
      caption ? `${triggerCaption(state, ref.instanceId, short)}${ordinal}` : null,
      shortText(card),
      ...said.lines(optionId),
      prevents,
    ].filter((line): line is string => Boolean(line));
    const label = choiceOptionName(state, option, asked);
    return [{ kind: "option", optionId, label, ...copiesOf(asked, optionId), notes, card }];
  });
}

export function askedBoxOf(asked: BoxAsked): AskedBox {
  const { state, choice, viewer, perspectiveId, epic, deps } = asked;
  const number = reportNumberEntryOf(choice);
  const keywords = KEYWORD_PROMPTS.has(choice.prompt.kind);
  const effects = keywords || WORD_PROMPTS.has(choice.prompt.kind);
  const rows: BoxRow[] = number ? [] : keywords ? keywordRows(asked) : effects ? effectRows(asked) : abilityRows(asked);
  const answers = rows.filter((row): row is BoxOption => row.kind === "option");
  const lone = !effects && answers.length === 1 && choice.maxSelections === 1;
  const direct = !number && choice.maxSelections === 1 && choice.minSelections <= 1;

  // A boost card being turned up is shown in its place: nowhere else is it on the table.
  const subject = triggerSubjectPanelOf(state, choice, viewer, deps);
  const source = subject ?? choiceSourcePanelOf(state, choice, viewer, deps);
  const cards = new Set(answers.map((row) => row.card?.instanceId ?? null));
  const only = answers.length > 0 && cards.size === 1 ? answers[0]!.card : null;
  // Abilities of one card are that card's question; a single one shows its own words at the head.
  const asker = effects ? source : (subject ?? only);
  const shown = asker && only && asker.instanceId === only.instanceId ? null : asker;
  const headOnly = asker !== null && shown === null;

  const instruction = asker ? null : choiceInstructionOf(state, choice);
  const header = choiceHeadOf(state, choice, deps, epic, null, true);
  const context = triggerWindowContextOf(state, choice, viewer, deps);
  const whose = decisionLabel(choice, state, perspectiveId);
  const decider =
    state.players.length > 1 ? state.players.find((player) => player.playerId === choice.playerId) : undefined;
  const seat = decider ? characterPanel(state, decider.identity.instanceId, deps) : null;
  const least = choice.minSelections;
  const most = choice.maxSelections;
  const count =
    direct || number
      ? null
      : [
          t("choice.selectCount", { range: least === most ? least : `${least}–${most}` }),
          choice.ordered ? t("choice.orderMatters") : null,
        ]
          .filter(Boolean)
          .join(" · ");

  const single = headOnly && answers.length === 1 ? answers[0]! : null;
  // The ability's own printed words open with its name, in the player's language. A choice among a card's effects does
  // not repeat them: its answers say them, and the whole card is a press or a hover away.
  const lines = [
    header.subtitle,
    instruction ? instructionHeaderName(instruction) : null,
    instruction?.text ?? null,
    single ? null : (asker?.abilityLine ?? null),
    ...(single ? single.notes : []),
    context?.headline ?? null,
    // What each ability would do is its own printed words, which its row or the head already says.
    context?.whyNow ?? null,
    context?.warning ?? null,
    context?.later ?? null,
    whose === t("decision.yours") ? null : whose,
    seat ? `${seat.name} · ${seat.subtitle}` : null,
    choice.soleDecider ? t("choice.peril") : null,
    choiceSheetNoteOf(state, choice, deps),
    pickCapNoteOf(choice),
    count,
  ].filter((line): line is string => Boolean(line));

  return {
    asker,
    // Abilities of several cards are no one card's question: each row names its own.
    title:
      !effects && cards.size > 1 && !subject
        ? promptTitleOf(choice.prompt, deps, choice, state)
        : single?.copies
          ? `${header.title} ×${single.copies}`
          : header.title,
    lines: [...new Set(lines)],
    // The one card's words are at the head already, so its row is not repeated under it.
    rows: single ? [] : rows,
    number,
    direct,
    lone: lone ? { optionId: answers[0]!.optionId, label: answers[0]!.label } : null,
  };
}
