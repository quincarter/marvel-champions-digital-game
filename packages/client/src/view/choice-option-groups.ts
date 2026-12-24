/**
 * Identical options in one question (#1135): two Backflips in hand, two Enhanced Spider-Senses, offered by the same
 * trigger window, are one tile with a "×2", not two tiles that read the same. Picking the tile picks one copy, and which
 * does not matter: the window opens again once the card is played (RRG 1.8 "Response", p. 36), and the second copy is
 * still on offer then.
 *
 * Only a hand card in a `chooseTriggers` window is grouped. Two copies in play can hold different counters or sit under
 * different attachments, and a target pick is never the same pick twice, so those keep a tile each. Two hand cards
 * group only when they are the same card offering the same ability and, in a damage window, would prevent the same
 * damage: options that differ in effect stay apart. So do options that answer different cards (issue #1655).
 */
import type { EngineDeps, GameState, PendingChoice } from "@mc/engine";
import { answeredCardNamesOf } from "./trigger-answered-card.js";
import { preventionAmountOf } from "./interrupt-prevention.js";

export interface GroupedChoice {
  /** The prompt as drawn: one option per group (its first copy), the selection counts kept within what is left. */
  readonly choice: PendingChoice;
  /** The size of each group of two or more, by the shown option's id. */
  readonly counts: ReadonlyMap<string, number>;
}

/** The identity of what an option offers, or null when it is never grouped. */
function groupKeyOf(
  state: GameState,
  option: PendingChoice["options"][number],
  answered: string | undefined,
  deps: EngineDeps,
) {
  if (option.ref.kind !== "card" && option.ref.kind !== "ability") return null;
  const instanceId = option.ref.instanceId;
  if (!state.players.some((player) => player.hand.includes(instanceId))) return null;
  const abilityId = option.ref.kind === "ability" ? option.ref.abilityId : null;
  const prevented = preventionAmountOf(state, deps, { instanceId, abilityId });
  return [
    state.instances[instanceId]?.cardId ?? "",
    abilityId ?? "",
    prevented ? `${prevented.prevented}/${prevented.incoming}` : "",
    option.label,
    option.zone ?? "",
    answered ?? "",
  ].join("|");
}

export function groupIdenticalOptions(state: GameState, choice: PendingChoice, deps: EngineDeps): GroupedChoice {
  const ungrouped: GroupedChoice = { choice, counts: new Map() };
  if (choice.prompt.kind !== "chooseTriggers") return ungrouped;
  const firstOf = new Map<string, string>();
  const sizes = new Map<string, number>();
  const shown: PendingChoice["options"][number][] = [];
  const answered = answeredCardNamesOf(state, choice);
  for (const option of choice.options) {
    const key = groupKeyOf(state, option, answered.get(option.optionId), deps);
    const first = key === null ? undefined : firstOf.get(key);
    if (key !== null && first !== undefined) {
      sizes.set(first, (sizes.get(first) ?? 1) + 1);
      continue;
    }
    if (key !== null) firstOf.set(key, option.optionId);
    shown.push(option);
  }
  if (shown.length === choice.options.length) return ungrouped;
  return {
    choice: {
      ...choice,
      options: shown,
      minSelections: Math.min(choice.minSelections, shown.length),
      maxSelections: Math.min(choice.maxSelections, shown.length),
    },
    counts: sizes,
  };
}
