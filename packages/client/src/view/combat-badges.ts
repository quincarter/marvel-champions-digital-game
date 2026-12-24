/**
 * The combat facts a character's tile wears beyond its stat numbers (#1424): the Retaliate it has right now, and the
 * consequential damage an ally takes for each of its attack and thwart. Plain words and numbers from the engine's own
 * reading (`CharacterPanel.retaliate`, `.consequential`); nothing is worked out here.
 */
import { t } from "../i18n/translate.js";
import type { CharacterPanel } from "./board-model.js";

/** "R1" for the badge on a card, "Retaliate 1" for a panel with room for the word; null when it has none. */
export function retaliateBadge(panel: Pick<CharacterPanel, "retaliate">, short: boolean): string | null {
  const n = panel.retaliate ?? 0;
  if (n <= 0) return null;
  return t(short ? "combat.retaliateShort" : "combat.retaliate", { n });
}

/** The stat tiles of an ally that carry a consequential damage marker, and the damage: 0 marks a free stat (#1655). */
export function consequentialMarks(
  panel: Pick<CharacterPanel, "consequential">,
): readonly { readonly stat: "ATK" | "THW"; readonly value: number }[] {
  const c = panel.consequential;
  if (!c) return [];
  return [
    ...(c.attack !== undefined ? [{ stat: "ATK" as const, value: c.attack }] : []),
    ...(c.thwart !== undefined ? [{ stat: "THW" as const, value: c.thwart }] : []),
  ];
}
