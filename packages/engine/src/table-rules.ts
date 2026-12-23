/**
 * The options a table chose for its game (`TableRules`, `state.ts`), read from wherever they were chosen: the player's
 * settings, an online room's house rules, a saved game's setup.
 */
import type { TableRules } from "./state.js";

/** Every table rule there is. Typed by `TableRules`, so a new option that is not listed here does not compile. */
const TABLE_RULES: Readonly<Record<keyof TableRules, true>> = {
  sameNameHeroAllyConflict: true,
  damageCostBeforeEncounterCard: true,
};

export const TABLE_RULE_KEYS = Object.keys(TABLE_RULES) as readonly (keyof TableRules)[];

/** The table rules that are on in `chosen`, anything else in it left out; undefined when none is on. */
export function tableRulesOn(
  chosen: Readonly<Partial<Record<keyof TableRules, unknown>>> | undefined,
): TableRules | undefined {
  const on = TABLE_RULE_KEYS.filter((key) => chosen?.[key] === true);
  return on.length > 0 ? Object.fromEntries(on.map((key) => [key, true])) : undefined;
}
