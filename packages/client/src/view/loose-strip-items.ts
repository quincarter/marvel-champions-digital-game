/** What a scenario has for the strip of a loose-cards table (`scenario-strip.ts`), in the order it lies. */

import { t } from "../i18n/translate.js";
import type { BoardModel, ScenarioPlayAreaCard } from "./board-model.js";
import type { EncounterPile } from "./loose-piles.js";
import { encounterPilesOf } from "./loose-piles.js";
import type { ReferenceCardView } from "./reference-cards.js";
import type { StripEntry } from "./scenario-strip.js";

export type StripItem =
  | { readonly kind: "pile"; readonly pile: EncounterPile }
  | { readonly kind: "setAside"; readonly count: number; readonly names: readonly string[] }
  | { readonly kind: "evidence"; readonly count: number }
  | { readonly kind: "card" | "scheme"; readonly card: ScenarioPlayAreaCard }
  | { readonly kind: "reference"; readonly reference: ReferenceCardView }
  | { readonly kind: "empty" };

export interface StripItems {
  readonly items: readonly StripItem[];
  readonly entries: readonly StripEntry[];
  readonly headings: ReadonlyMap<number, string>;
  /** Each separate area's short and full name, by group. */
  readonly areas: ReadonlyMap<number, { readonly short: string; readonly full: string }>;
}

/** None of it for most scenarios. */
export function stripItems(
  model: BoardModel,
  extra: { readonly evidence: number | null; readonly referenceCards: readonly ReferenceCardView[] },
): StripItems {
  const items: StripItem[] = [];
  const entries: StripEntry[] = [];
  const headings = new Map<number, string>();
  const add = (item: StripItem, group: number, kind: StripEntry["kind"] = item.kind): void => {
    items.push(item);
    entries.push({ kind, group });
  };
  for (const pile of encounterPilesOf(model, { deck: "", discard: "" })) {
    if (pile.kind !== "encounterDeck" && pile.kind !== "encounterDiscard") add({ kind: "pile", pile }, 0);
  }
  if (model.setAside) add({ kind: "setAside", count: model.setAside.count, names: model.setAside.names }, 0);
  if (extra.evidence !== null) add({ kind: "evidence", count: extra.evidence }, 0);
  const areas = new Map<number, { short: string; full: string }>();
  model.scenarioPlayAreas.forEach((area, index) => {
    const group = index + 1;
    const kind = area.neutral ? "neutral" : "mission";
    // With the mission itself among the schemes, these are only the cards that are there.
    const there = !area.neutral && area.cards.length > 0 && area.cards.every((card) => card.scheme === null);
    areas.set(group, {
      short: t(`board.strip.short.${there ? "atMission" : kind}`),
      full: t(`board.strip.area.${kind}`, { name: area.name }),
    });
    headings.set(group, areas.get(group)!.short);
    if (area.cards.length === 0) add({ kind: "empty" }, group);
    for (const card of area.cards) {
      if (card.scheme) add({ kind: "scheme", card }, group);
      else add({ kind: "card", card }, group, area.neutral ? "card" : "character");
    }
    if (area.neutral) for (const reference of extra.referenceCards) add({ kind: "reference", reference }, group);
  });
  return { items, entries, headings, areas };
}

/** How many chips the strip folds to. */
export const foldedChips = (strip: StripItems): number =>
  strip.items.filter((_item, index) => strip.entries[index]!.group === 0).length + strip.areas.size;
