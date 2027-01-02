/**
 * "Which one?" for a hand card with an Action that works from the hand (`activeIn: "hand"`): Slingshot (50013),
 * "Spend a [energy] resource → put Slingshot into play from your hand", is also an ally to play for 3 (issue #634).
 * A tap on the card used to play it, so the action was only ever reachable through Inspect, and a Slingshot the
 * player could not afford to play read as dimmed and did nothing at all. This words each way to use the card: playing
 * it when the engine lists the play, then each usable ability in the engine's order. A card in play on a table of loose
 * cards is asked about the same way (`cardUseOptions`), with reading it last, so using one does not cover the table.
 */
import type { AbilityId } from "@mc/content";
import { activeAbilityRefs, cardOf, type EngineDeps, type GameState, type InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { abilityShortLabelOf } from "./ability-label.js";
import { abilityParagraphAmong, type ChoiceSourcePanel } from "./choice-source-panel.js";
import type { UsableAbilityAction } from "./highlights.js";

export type HandUseOption =
  | { readonly kind: "play"; readonly label: string }
  | { readonly kind: "ability"; readonly abilityId: AbilityId; readonly label: string }
  | { readonly kind: "read"; readonly label: string };

/** "Play it · costs 3", then "Action · spend 1 energy" for each usable ability; the play only when it is listed. */
export function handUseOptions(
  state: GameState,
  instanceId: InstanceId,
  playable: boolean,
  abilities: readonly UsableAbilityAction[],
  deps: EngineDeps,
): readonly HandUseOption[] {
  const card = cardOf(state, instanceId);
  const cost =
    card && "cost" in card && typeof card.cost === "number" ? ` · ${t("handUse.costs", { cost: card.cost })}` : "";
  const play: readonly HandUseOption[] = playable ? [{ kind: "play", label: `${t("board.bar.playIt")}${cost}` }] : [];
  return [
    ...play,
    ...abilities.map((entry): HandUseOption => {
      const { abilityId } = entry.action;
      const short = abilityShortLabelOf(state, instanceId, abilityId, deps);
      return { kind: "ability", abilityId, label: short ? `${t("handUse.action")} · ${short}` : t("handUse.action") };
    }),
  ];
}

/**
 * The card's own words for each answer that uses it (`uses`, null for an answer that does not), with the answer's number
 * before them where there are several. One whose words the card's text does not single out is left to its label.
 */
export function useWordsOf(
  state: GameState,
  card: ChoiceSourcePanel,
  uses: readonly (AbilityId | null)[],
  deps: EngineDeps,
): readonly string[] {
  const triggers = activeAbilityRefs(state, card.instanceId).flatMap(({ id }) => deps.abilities[id]?.trigger ?? []);
  const several = uses.filter((id) => id !== null).length > 1;
  return uses.flatMap((id, index) => {
    const trigger = id === null ? undefined : deps.abilities[id]?.trigger;
    const words = trigger ? abilityParagraphAmong(card.rulesText, trigger, triggers) : null;
    return words === null ? [] : [several && index < 3 ? `${index + 1}: ${words}` : words];
  });
}

/** Each ability the card in play has to use now, then reading the whole card. */
export function cardUseOptions(
  state: GameState,
  instanceId: InstanceId,
  abilities: readonly UsableAbilityAction[],
  deps: EngineDeps,
): readonly HandUseOption[] {
  return [...handUseOptions(state, instanceId, false, abilities, deps), { kind: "read", label: t("handUse.read") }];
}
