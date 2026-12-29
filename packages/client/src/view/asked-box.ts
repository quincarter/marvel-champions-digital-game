/**
 * The questions a table of loose cards asks in a yellow box beside the card that asks, rather than on the decision
 * sheet (#659): one of several effects, and an ability to use or pass. Which decisions those are is decided here alone,
 * and so is what the box says. A pick of cards in play is asked on the table itself (`table-question.ts`).
 * Pure; every word and number is the sheet's own.
 */

import { getInstance, type EngineDeps, type GameState, type PendingChoice } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { abilityShortLabelOf } from "./ability-label.js";
import { unavailableOptionReasons } from "./ability-refusal.js";
import { aosOptionLabelOf } from "./board-secret-notes.js";
import { characterPanel } from "./board-model.js";
import { pickCapNoteOf } from "./capped-pick.js";
import { choiceRowsOf } from "./choice-option-rows.js";
import { optionPreventionsOf } from "./choice-prevention.js";
import { choiceSheetNoteOf } from "./choice-sheet-notes.js";
import { choiceHeaderOf, choiceInstructionOf, instructionHeaderName, promptTitleOf } from "./choice-source.js";
import { choiceSourcePanelOf, sourceCardPanelFor, type ChoiceSourcePanel } from "./choice-source-panel.js";
import { optionCounterNotesOf, optionEngagedNamesOf, optionStatusesOf, statusLine } from "./choice-tile-notes.js";
import { isGroupChoice, groupOptionLabel } from "./epic-lobby-model.js";
import { englishOptionLabelOf, optionLabelOf } from "./names.js";
import { cardNameResolverOf, localizedShownLabel } from "./option-label-text.js";
import { isSpendChoice } from "./spend-choice.js";
import { ticTacToeGridOf } from "./tic-tac-toe-grid.js";
import { answeredCardNamesOf } from "./trigger-answered-card.js";
import { triggerCaption, triggerOrdinal } from "./trigger-caption.js";
import { triggerSubjectPanelOf, triggerWindowContextOf } from "./trigger-window-context.js";
import { spendTypeOf } from "./typed-spend.js";
import { reportNumberEntryOf } from "./report-fact-entry.js";
import { decisionLabel } from "./villain-walkthrough.js";

/** One card's ability or one effect, as a button of the box. */
export interface BoxOption {
  readonly kind: "option";
  readonly optionId: string;
  readonly label: string;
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
  /** The line among them that is the asking card's printed words, which a box may cut short. */
  readonly words: string | null;
  readonly rows: readonly BoxRow[];
  /** One press is the whole answer; else answers are picked and then confirmed. */
  readonly direct: boolean;
  /** One ability alone: its button says to use it, beside the way to pass. */
  readonly lone: boolean;
}

/** Whether `choice` is one the box asks: a choice among a card's effects, or among abilities to use. */
export function answersInBox(state: GameState, choice: PendingChoice): boolean {
  const { prompt, options } = choice;
  if (choice.authority === "enemyTeam" || choice.maxSelections === 0 || options.length === 0) return false;
  if (prompt.kind === "chooseOption")
    return (
      options.every((option) => option.ref.kind === "none") &&
      !isSpendChoice(choice) &&
      spendTypeOf(state, choice) === null &&
      ticTacToeGridOf(state, choice) === null &&
      reportNumberEntryOf(choice) === null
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

function effectRows({ state, choice, copies, epic, deps }: BoxAsked): BoxRow[] {
  const unavailable =
    choice.prompt.kind === "chooseOption" && choice.prompt.unavailable
      ? unavailableOptionReasons(state, choice.prompt.unavailable, deps)
      : [];
  return choiceRowsOf(choice, unavailable).map((row): BoxRow => {
    if (row.kind === "unavailable") return { kind: "barred", label: row.label, why: row.why };
    const option = choice.options[row.optionIndex]!;
    const words = localizedShownLabel(
      aosOptionLabelOf(state, groupOptionLabel(epic, englishOptionLabelOf(state, option))),
      undefined,
      cardNameResolverOf(state),
    );
    const [label = "", ...notes] = words.split("\n");
    const times = copies.get(option.optionId);
    return {
      kind: "option",
      optionId: option.optionId,
      label: times ? `${label} ×${times}` : label,
      notes,
      card: null,
    };
  });
}

function abilityRows({ state, choice, copies, viewer, deps }: BoxAsked): BoxOption[] {
  const prevents = optionPreventionsOf(state, choice, deps);
  const counters = optionCounterNotesOf(state, choice, deps);
  const engaged = optionEngagedNamesOf(state, choice);
  const statuses = optionStatusesOf(state, choice);
  const answered = answeredCardNamesOf(state, choice);
  return choice.options.flatMap((option): BoxOption[] => {
    const { ref, optionId } = option;
    if (ref.kind !== "ability") return [];
    const card = sourceCardPanelFor(state, ref.instanceId, viewer, deps, null, ref.abilityId);
    const ordinal = answered.has(optionId)
      ? ` · ${answered.get(optionId)}`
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
    const times = copies.get(optionId);
    const held = statuses.get(optionId);
    const notes = [
      caption ? `${triggerCaption(state, ref.instanceId, short)}${ordinal}` : null,
      shortText(card),
      engaged.get(optionId),
      counters.get(optionId),
      held ? statusLine(held) : null,
      prevents.get(optionId)?.note,
    ].filter((line): line is string => Boolean(line));
    const name = optionLabelOf(state, option);
    return [{ kind: "option", optionId, label: times ? `${name} ×${times}` : name, notes, card }];
  });
}

export function askedBoxOf(asked: BoxAsked): AskedBox {
  const { state, choice, viewer, perspectiveId, epic, deps } = asked;
  const effects = choice.prompt.kind === "chooseOption";
  const rows: BoxRow[] = effects ? effectRows(asked) : abilityRows(asked);
  const answers = rows.filter((row): row is BoxOption => row.kind === "option");
  const lone = !effects && answers.length === 1 && choice.maxSelections === 1;
  const direct = choice.maxSelections === 1 && choice.minSelections <= 1;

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
  const title =
    effects &&
    isGroupChoice(
      epic,
      choice.options.map((option) => option.label),
    )
      ? t("epic.group.title")
      : promptTitleOf(choice.prompt, deps, choice, state);
  const header = choiceHeaderOf(state, choice, deps, title);
  const context = triggerWindowContextOf(state, choice, viewer, deps);
  const whose = decisionLabel(choice, state, perspectiveId);
  const decider =
    state.players.length > 1 ? state.players.find((player) => player.playerId === choice.playerId) : undefined;
  const seat = decider ? characterPanel(state, decider.identity.instanceId, deps) : null;
  const least = choice.minSelections;
  const most = choice.maxSelections;
  const count = direct
    ? null
    : [
        t("choice.selectCount", { range: least === most ? least : `${least}–${most}` }),
        choice.ordered ? t("choice.orderMatters") : null,
      ]
        .filter(Boolean)
        .join(" · ");

  const single = headOnly && answers.length === 1 ? answers[0]! : null;
  const headText = effects ? (asker ? shortText(asker) : null) : null;
  const lines = [
    header.subtitle,
    instruction ? instructionHeaderName(instruction) : null,
    instruction?.text ?? null,
    // The printed words open with the ability's own name, in the player's language.
    headText ? null : (asker?.abilityLine ?? null),
    headText,
    ...(single ? single.notes : []),
    context?.headline ?? null,
    context?.whyNow ?? null,
    // One ability has no Confirm to speak of, and its effect already reads as "Use … to …".
    // Nor does it quote the printed words a second time, as an effect with no words of its own does.
    ...(context?.effects ?? [])
      .filter((effect) => !(lone && single?.notes.some((note) => effect.includes(note.replace(/\.$/, "")))))
      .map((effect) => (lone ? effect : t("whyNow.ifYouConfirm", { effect }))),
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
    title: header.title,
    lines: [...new Set(lines)],
    words: headText,
    // The one card's notes are at the head already, so its row is not repeated under it.
    rows: single ? [{ ...single, notes: [], card: null }] : rows,
    direct,
    lone,
  };
}
