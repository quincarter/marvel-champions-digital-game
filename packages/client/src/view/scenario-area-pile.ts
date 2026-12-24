/**
 * A scenario's own out-of-play area (The Collection, `GameState.scenarioAreas`) read as a pile, and the line that says
 * what a card pick from or into one does (issue #1655). Nothing here names a card, and an area only to translate it:
 * the area comes from the state, and what happens to a picked card from the effects the engine is about to run. Pure.
 */
import type { EffectSpec, GameState, InstanceId, PendingChoice } from "@mc/engine";
import { getInstance } from "@mc/engine";
import { t, tPlural } from "../i18n/translate.js";
import { playerName } from "./names.js";
import { COLLECTION_AREA } from "./table-changes.js";

/** What the player reads for the area the engine calls `areaName`: its printed name, translated where it has one. */
export const scenarioAreaLabel = (areaName: string): string =>
  areaName === COLLECTION_AREA ? t("area.theCollection") : areaName;

export interface ScenarioAreaPile {
  readonly name: string;
  /** The area's cards, the one added last first. */
  readonly ids: readonly InstanceId[];
  /** The highlighted mark: the card added last. */
  readonly tags: Readonly<Record<string, string>>;
  /** Whose each other card is, drawn without the highlight. */
  readonly labels: Readonly<Record<string, string>>;
}

/** Whose card this is: its owner's identity, or "Encounter". Null for a facedown card, which names nothing. */
function ownerWordOf(state: GameState, id: InstanceId): string | null {
  const instance = getInstance(state, id);
  if (!instance || instance.faceup === false) return null;
  return instance.ownerId === null ? t("pile.area.encounter") : playerName(state, instance.ownerId);
}

export function scenarioAreaPile(state: GameState, areaName: string): ScenarioAreaPile {
  // The engine appends to the area, so its order is the order the cards entered it.
  const ids = [...(state.scenarioAreas?.[areaName] ?? [])].reverse();
  const tags: Record<string, string> = {};
  const labels: Record<string, string> = {};
  ids.forEach((id, index) => {
    const owner = ownerWordOf(state, id);
    if (index === 0) {
      tags[id as string] = owner === null ? t("pile.area.newest") : t("pile.area.newestOf", { owner });
    } else if (owner !== null) labels[id as string] = owner;
  });
  return { name: scenarioAreaLabel(areaName), ids, tags, labels };
}

/** Where the effects after a pick send the picked cards, if they move them. */
function destinationOf(effects: readonly EffectSpec[], slot: string): "discard" | { readonly area: string } | null {
  for (const effect of effects) {
    if (effect.kind !== "moveCards" || effect.cards.kind !== "ref") continue;
    const { ref } = effect.cards;
    if (ref.kind !== "slot" || ref.slot !== slot) continue;
    if (effect.to === "discard") return "discard";
    if (typeof effect.to === "object" && "scenarioArea" in effect.to) return { area: effect.to.scenarioArea };
    return null;
  }
  return null;
}

/**
 * The line a pick's sheet says when the picked card leaves a scenario area for its discard pile, or goes into one. Null
 * for every other choice.
 */
export function scenarioAreaPickNote(state: GameState, choice: PendingChoice): string | null {
  // Cards in play are asked for as targets (Inconspicuous Box, 16076), any others as cards.
  const { prompt } = choice;
  if ((prompt.kind !== "chooseCards" && prompt.kind !== "chooseTarget") || choice.frameId === null) return null;
  const frame = state.stack.find((each) => each.frameId === choice.frameId);
  if (frame?.kind !== "effects") return null;
  const to = destinationOf(frame.effects.slice(frame.cursor + 1), prompt.slot);
  if (to === null) return null;
  const count = choice.maxSelections;
  if (to !== "discard") return tPlural("choice.note.intoArea", count, { area: scenarioAreaLabel(to.area) });
  const from = Object.entries(state.scenarioAreas ?? {}).find(([, ids]) =>
    choice.options.every((option) => ids.includes(option.optionId as InstanceId)),
  );
  return from && choice.options.length > 0
    ? tPlural("choice.note.discardFromArea", count, { area: scenarioAreaLabel(from[0]) })
    : null;
}
