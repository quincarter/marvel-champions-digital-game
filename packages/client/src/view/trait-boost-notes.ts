/**
 * "+1 DEF from Aerial": the part of a stat bonus that a trait adds (issue #1135, Captain Marvel's Helmet,
 * "+1 DEF (+2 DEF instead if you have the Aerial trait)").
 *
 * Read from structure, never from card text. The engine's `ActiveModifier.amountSpec` is the amount as the ability
 * defines it; when that is a `conditional` on a `hasTrait` predicate whose two branches are plain numbers, the
 * difference between the branches is what the trait adds, and the trait is the predicate's own. Which branch was taken
 * is read from the resolved `amount` (the predicate's `of` need not be the card that gets the bonus: an ally can be
 * boosted by "if you have the Aerial trait" about the hero), so no trait check is made on the target. A card that
 * merely grants the trait and gives a flat bonus (Rocket Boots, Mjolnir) has no such spec, and a lasting effect whose
 * amount was already resolved has none either, so neither gets a note.
 */
import { modifiersFor, type EngineDeps, type GameState, type InstanceId, type ModifiedStat } from "@mc/engine";
import { t, type MessageKey } from "../i18n/translate.js";
import { traitWord } from "./ability-refusal.js";

const STATS: readonly ModifiedStat[] = ["atk", "thw", "def", "rec", "hp", "handSize"];

const signed = (n: number): string => (n >= 0 ? `+${n}` : `${n}`);
const constant = (spec: { readonly kind: string }): number | null =>
  spec.kind === "const" ? (spec as unknown as { value: number }).value : null;

/** One note per stat bonus on `targetId` that a trait adds right now, deduplicated. */
export function traitBoostNotes(state: GameState, deps: EngineDeps, targetId: InstanceId): readonly string[] {
  const notes: string[] = [];
  for (const stat of STATS) {
    for (const modifier of modifiersFor(state, deps, targetId, stat)) {
      const spec = modifier.amountSpec;
      if (!spec || spec.kind !== "conditional" || spec.if.kind !== "hasTrait" || modifier.setBase) continue;
      const then = constant(spec.then);
      const otherwise = constant(spec.else);
      // The branch taken is the one the engine resolved to; only the "then" branch is the trait's bonus.
      if (then === null || otherwise === null || then === otherwise || modifier.amount !== then) continue;
      const note = t("trait.boost", {
        amount: signed(then - otherwise),
        stat: t(`trait.stat.${stat}` as MessageKey),
        trait: traitWord(String(spec.if.trait)),
      });
      if (!notes.includes(note)) notes.push(note);
    }
  }
  return notes;
}
