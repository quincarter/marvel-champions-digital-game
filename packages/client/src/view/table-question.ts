/**
 * A decision put on the table itself on a phone, in the words of the target pick (`table-targeting.ts`), or on the
 * player's own hand: which decisions can be, what each card offered says, and which card a press answers with. The
 * decision is the engine's or the Board's own (a cost paid with cards in play). The decision sheet (`scenes/choice.ts`)
 * keeps the answer and asks everything this leaves out. Pure; the outcomes are the engine's own.
 */

import { cardsInPlay, type EngineDeps, type GameState, type InstanceId, type PendingChoice } from "@mc/engine";
import { pickCapOf } from "./capped-pick.js";
import { choiceRefusalsOf } from "./choice-tile-notes.js";
import { heldKindOf } from "./held-pick.js";
import { optionPreventionsOf } from "./choice-prevention.js";
import { isInPlayPick } from "./play-sheet.js";
import { askPreview, PREVIEW_UNAVAILABLE } from "./previews.js";
import { artOf, targetOptionOf, type TargetingPanel, type TargetingSource } from "./targeting-panel.js";

/** What a picked card wears. */
export const PICKED = "✓";

export interface TableQuestion {
  readonly panel: TargetingPanel;
  readonly optionIds: ReadonlyMap<InstanceId, string>;
  /** Several cards may be picked, so a press picks or unpicks and a button sends them. */
  readonly many: boolean;
  /** What picking any of them does, when that is the same for all: said once, not on every card. */
  readonly shared: string | null;
}

/** A decision about the cards in the player's own hand, which the hand itself asks. */
export interface HandQuestion {
  /** Each offered card, with the option it stands for. */
  readonly optionIds: ReadonlyMap<InstanceId, string>;
  readonly picked: ReadonlySet<InstanceId>;
}

const HAND_PROMPTS: ReadonlySet<PendingChoice["prompt"]["kind"]> = new Set([
  "discardDownToHandSize",
  "mulligan",
  "chooseCards",
  "chooseCostCards",
]);

/** One option a card, with nothing about the order or the total to explain; `capped` lets a cap on the picks be. */
const onePerCard = (choice: PendingChoice, capped = false): boolean => {
  const offered = choice.options.flatMap(({ ref }) => (ref.kind === "card" ? [ref.instanceId] : []));
  return (
    choice.maxSelections > 0 &&
    !choice.ordered &&
    choice.onBehalfOf === undefined &&
    new Set(offered).size === choice.options.length &&
    (capped || pickCapOf(choice) === null) &&
    choice.authority !== "enemyTeam"
  );
};

/**
 * The question as the hand asks it, or null for one it cannot: a card elsewhere, or a card that says more. A total or
 * a cap on the picks is explained only by a hand held large (`large`, `held-pick.ts`).
 */
export function handQuestionOf(
  state: GameState,
  choice: PendingChoice,
  selected: readonly string[],
  deps: EngineDeps,
  large = false,
): HandQuestion | null {
  const { prompt } = choice;
  const hand = state.players.find((player) => player.playerId === choice.playerId)?.hand ?? [];
  const limits = large && heldKindOf(prompt) !== null;
  // A discard an effect asks as a choice of targets is asked by the hand only when it is held large.
  const known = HAND_PROMPTS.has(prompt.kind) || (prompt.kind === "chooseTarget" && limits);
  if (!known || (prompt.kind === "chooseCards" && prompt.maxTotal && !limits)) return null;
  if (choice.options.length === 0 || !onePerCard(choice, limits)) return null;
  const optionIds = new Map<InstanceId, string>();
  for (const { optionId, ref, picksMany } of choice.options) {
    if (ref.kind !== "card" || picksMany || !hand.includes(ref.instanceId)) return null;
    optionIds.set(ref.instanceId, optionId);
  }
  if (optionPreventionsOf(state, choice, deps).size > 0) return null;
  return {
    optionIds,
    picked: new Set([...optionIds].flatMap(([id, option]) => (selected.includes(option) ? [id] : []))),
  };
}

/** A pick among cards in play, one option a card, with nothing about the order or the total to explain. */
export function asksOnTable(state: GameState, choice: PendingChoice): boolean {
  return onePerCard(choice) && isInPlayPick(choice, new Set(cardsInPlay(state)));
}

export function tableQuestionOf(
  state: GameState,
  choice: PendingChoice,
  selected: readonly string[],
  source: TargetingSource,
  deps: EngineDeps,
  /** What each card would come to, for the Board's own question: the engine asks nothing, so it cannot say. */
  outcomeOf: ((optionId: string) => string | null) | null = null,
): TableQuestion | null {
  if (!asksOnTable(state, choice)) return null;
  const many = choice.maxSelections > 1;
  const prevented = optionPreventionsOf(state, choice, deps);
  const optionIds = new Map<InstanceId, string>();
  const each = choice.options.flatMap(({ optionId, ref }) => {
    if (ref.kind !== "card") return [];
    optionIds.set(ref.instanceId, optionId);
    const answer = {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: [optionId],
    } as const;
    // One card of several that must be picked together is no answer to preview.
    const result = choice.minSelections <= 1 && !outcomeOf ? askPreview(state, answer, deps) : PREVIEW_UNAVAILABLE;
    const option = targetOptionOf(state, ref.instanceId, result, deps);
    const note = prevented.get(optionId);
    const said = [note?.note, many ? null : outcomeOf?.(optionId)].filter((line) => typeof line === "string");
    return [{ ...option, lines: [...option.lines, ...said], outcome: [...(option.outcome ?? []), ...said] }];
  });
  const said = new Set(each.map(({ outcome }) => outcome.join(" ")));
  // While one is still being worked out, no two can be told alike: the placeholder is not a shared outcome.
  const settled = each.every(({ pendingLines }) => pendingLines === undefined);
  const same = settled && each.length > 1 && said.size === 1 && each.every(({ warning }) => !warning);
  const shared = same ? [...said][0]! || null : null;
  const options = each.map((option) => {
    // Its outcome was on the card until it was picked.
    if (selected.includes(optionIds.get(option.instanceId)!) && many)
      return { ...option, lines: [PICKED], outcome: [PICKED] };
    if (!same) return option;
    // What else is true of it (who it is engaged with) is still its own.
    return { ...option, lines: option.lines.filter((line) => !option.outcome.includes(line)), outcome: [] };
  });
  const panel = {
    title: source.label,
    source: { ...source, art: artOf(state, source.instanceId) },
    options,
    excluded: [],
    refusals: choiceRefusalsOf(state, choice, deps),
  };
  return { panel, optionIds, many, shared };
}

/** The offered card a press on `id`, drawn over `host`, answers with; null when neither is offered. */
export function askedCard(targets: readonly InstanceId[], id: InstanceId, host?: InstanceId): InstanceId | null {
  if (targets.includes(id)) return id;
  return host !== undefined && targets.includes(host) ? host : null;
}
