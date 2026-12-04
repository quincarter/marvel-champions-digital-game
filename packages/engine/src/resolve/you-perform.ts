/**
 * Whether an encounter card's effect has "you" perform its game function (RRG 1.8 "You, Your", p. 49). A card ability
 * that exhausts or heals "you", or performs a game function "against a non-identity card 'you' control" ("discard an
 * upgrade you control"), is performed by the player resolving it, so it is "you" exhausting, healing or discarding for
 * "after you …" (`on.exhausted` / `on.healed` `byYou`, `discardedByYou`; issues #1165, #1166, #1176). An effect that
 * acts on its own ("exhaust each ally", "heal attached identity", "discard <named card>") is no player's.
 *
 * Read from how the effect names its target: "you" / "your hero" (`identityOf` the controller), a group or a choice
 * limited to cards "you control" (`controller: "you"`, for a choice read from the `chooseTarget` that bound the slot).
 */
import type { Ctx } from "../ctx.js";
import type { CardSelector, TargetRef } from "../spec.js";
import type { Frame } from "./frames.js";

/** The `chooseTarget`s anywhere in `effects` (nested branches included) that bind `slot`. */
function choicesBinding(effects: unknown, slot: string): readonly Readonly<Record<string, unknown>>[] {
  if (Array.isArray(effects)) return effects.flatMap((effect) => choicesBinding(effect, slot));
  if (effects === null || typeof effects !== "object") return [];
  const record = effects as Readonly<Record<string, unknown>>;
  const own = record.kind === "chooseTarget" && record.slot === slot ? [record] : [];
  return [...own, ...Object.values(record).flatMap((value) => choicesBinding(value, slot))];
}

const youControl = (query: unknown): boolean =>
  query !== null && typeof query === "object" && (query as { controller?: unknown }).controller === "you";

/** Whether `ref`, in an encounter card's effect on `frame`, is directed at "you" or a card "you" control. */
export function namesYou(ctx: Ctx, frame: Frame<"effects">, ref: TargetRef | CardSelector): boolean {
  if (!("kind" in ref)) return false;
  if (ref.kind === "ref") return namesYou(ctx, frame, ref.ref);
  if (ref.kind === "identityOf") return ref.player.kind === "controller";
  if (ref.kind === "slot") {
    const definition = frame.abilityId !== undefined ? ctx.deps.abilities[frame.abilityId] : undefined;
    const choices = choicesBinding([frame.effects, definition?.effects ?? []], ref.slot);
    return choices.length > 0 && choices.every((choice) => youControl(choice.query));
  }
  return "query" in ref && youControl(ref.query);
}
