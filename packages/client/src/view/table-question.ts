/**
 * A decision of the engine's put on the table itself on a phone, in the words of the target pick (`table-targeting.ts`):
 * which decisions can be, what each card offered says, and which card a press answers with. The decision sheet
 * (`scenes/choice.ts`) keeps the answer and asks everything this leaves out. Pure; the outcomes are the engine's own.
 */

import { cardsInPlay, preview, type EngineDeps, type GameState, type InstanceId, type PendingChoice } from "@mc/engine";
import { pickCapOf } from "./capped-pick.js";
import { optionPreventionsOf } from "./choice-prevention.js";
import { isInPlayPick } from "./play-sheet.js";
import { PREVIEW_UNAVAILABLE } from "./previews.js";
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

/** A pick among cards in play, one option a card, with nothing about the order or the total to explain. */
export function asksOnTable(state: GameState, choice: PendingChoice): boolean {
  const offered = choice.options.flatMap(({ ref }) => (ref.kind === "card" ? [ref.instanceId] : []));
  return (
    choice.maxSelections > 0 &&
    !choice.ordered &&
    choice.onBehalfOf === undefined &&
    new Set(offered).size === choice.options.length &&
    pickCapOf(choice) === null &&
    choice.authority !== "enemyTeam" &&
    isInPlayPick(choice, new Set(cardsInPlay(state)))
  );
}

export function tableQuestionOf(
  state: GameState,
  choice: PendingChoice,
  selected: readonly string[],
  source: TargetingSource,
  deps: EngineDeps,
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
    const result = choice.minSelections <= 1 ? preview(state, answer, deps) : PREVIEW_UNAVAILABLE;
    const option = targetOptionOf(state, ref.instanceId, result, deps);
    const note = prevented.get(optionId);
    const words = [...(option.outcome ?? []), ...(note ? [note.note] : [])];
    return [{ ...option, lines: [...option.lines, ...(note ? [note.note] : [])], outcome: words }];
  });
  const said = new Set(each.map(({ outcome }) => outcome.join(" ")));
  const same = each.length > 1 && said.size === 1 && each.every(({ warning }) => !warning);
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
  };
  return { panel, optionIds, many, shared };
}

/** The offered card a press on `id`, drawn over `host`, answers with; null when neither is offered. */
export function askedCard(targets: readonly InstanceId[], id: InstanceId, host?: InstanceId): InstanceId | null {
  if (targets.includes(id)) return id;
  return host !== undefined && targets.includes(host) ? host : null;
}
