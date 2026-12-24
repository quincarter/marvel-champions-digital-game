/**
 * Which card each option of a trigger window answers, for abilities the window offers more than once (issue #1655).
 * One ability can answer several conditions of the same moment: three cards spent together give Flexibility three
 * options, all of them the same card with the same ability. The engine says which condition each one answers
 * (`eventAnsweredBy`), and the condition says which card it is about, so the options read "Slippery" and
 * "Big Reach" instead of "1 of 3" and "2 of 3". No card is named here.
 */
import type { ChoiceOption, ChoicePrompt, FrameId, GameState, InstanceId, TriggerEvent } from "@mc/engine";
import { eventAnsweredBy } from "@mc/engine";
import { cardName, optionLabelOf } from "./names.js";

interface TriggerChoiceLike {
  readonly prompt: ChoicePrompt;
  readonly options: readonly ChoiceOption[];
  readonly frameId?: FrameId | null | undefined;
}

/** The card a condition is about, when it is about one. */
function subjectOf(event: TriggerEvent): InstanceId | null {
  if ("instanceId" in event && typeof event.instanceId === "string") return event.instanceId as InstanceId;
  // Damage names the character that takes it (Shake it Off, for each guardian one attack damaged).
  return event.kind === "dealDamage" ? event.targetInstanceId : null;
}

/**
 * The name of the card each repeated option answers, by option id. Only for options that share their card and ability
 * with another, and only when the cards they answer are not all the same one: an option that stands alone is already
 * told apart by its card, and copies of one name still need their count.
 */
export function answeredCardNamesOf(state: GameState, choice: TriggerChoiceLike): ReadonlyMap<string, string> {
  const names = new Map<string, string>();
  if (choice.prompt.kind !== "chooseTriggers" && choice.prompt.kind !== "orderTriggers") return names;
  const groups = new Map<string, ChoiceOption[]>();
  for (const option of choice.options) {
    if (option.ref.kind !== "ability") continue;
    const key = `${option.ref.instanceId}:${option.ref.abilityId}`;
    groups.set(key, [...(groups.get(key) ?? []), option]);
  }
  for (const options of groups.values()) {
    if (options.length < 2) continue;
    const subjects = options.map((option) => {
      const event = eventAnsweredBy(state, choice.frameId ?? null, option.optionId);
      return event ? subjectOf(event) : null;
    });
    if (subjects.includes(null) || new Set(subjects).size < 2) continue;
    const found = subjects.map((id) => cardName(state, id!));
    options.forEach((option, i) => {
      const twins = found.filter((name) => name === found[i]).length;
      const nth = found.slice(0, i + 1).filter((name) => name === found[i]).length;
      names.set(option.optionId, twins > 1 ? `${found[i]} (${nth})` : found[i]!);
    });
  }
  return names;
}

/** Every option's label in a plain list, with the card a repeated one answers: "Mister Fantastic · Slippery". */
export function answeredOptionLabelsOf(state: GameState, choice: TriggerChoiceLike): readonly string[] {
  const answered = answeredCardNamesOf(state, choice);
  return choice.options.map((option) => {
    const card = answered.get(option.optionId);
    return card ? `${optionLabelOf(state, option)} · ${card}` : optionLabelOf(state, option);
  });
}
