/**
 * Whether an encounter card's effect has "you" perform its game function (RRG 1.8 "You, Your", p. 49). A card ability
 * that exhausts or heals "you", or performs a game function "against a non-identity card 'you' control" ("discard an
 * upgrade you control"), is performed by the player resolving it, so it is "you" exhausting, healing or discarding for
 * "after you …" (`on.exhausted` / `on.healed` `byYou`, `discardedByYou`; issues #1165, #1166, #1176). An effect that
 * acts on its own ("exhaust each ally", "heal attached identity", "discard <named card>", "discard each upgrade") is no
 * player's.
 *
 * Read from how the effect names its target: "you" / "your hero" (`identityOf` the controller), a group limited to
 * cards "you control" (`controller: "you"` or `controlledBy` the controller), or a slot every binding of which is
 * such a group: a `chooseTarget` over one, a `chooseCards` / `selectCards` from one, a `bindTargets` of one, a
 * `forEachCard` over one, a `superlative` among one, or a choice `inSlot` of a slot bound that way. A slot any other
 * effect also binds (a `bind`, an unrecognised binder) is not "yours", so one "yours" binding never vouches for it.
 *
 * A query whose `anyOf` branches each name cards "you" control is such a group too ("an upgrade or a support you
 * control"). Known false "no", left as no one's until a card needs it (RRG 1.8 p. 49 arguably makes that player the
 * performer): a `forEachPlayer` over a `controlledBy` the scoped player ("each player discards an upgrade they
 * control").
 */
import type { Ctx } from "../ctx.js";
import type { CardSelector, TargetQuery, TargetRef } from "../spec.js";
import type { Frame } from "./frames.js";

type Binding =
  | { readonly kind: "query"; readonly query: unknown }
  | { readonly kind: "selector"; readonly selector: unknown }
  | { readonly kind: "ref"; readonly ref: unknown }
  | { readonly kind: "notYours" };

const NOT_YOURS: Binding = { kind: "notYours" };

/** What a record whose `slot` is the slot binds it from: the binders this module reads, else not "yours". */
function slotBinding(record: Readonly<Record<string, unknown>>): Binding | null {
  switch (record.kind) {
    case "chooseTarget":
      return { kind: "query", query: record.query };
    case "chooseCards":
      return { kind: "selector", selector: record.from };
    case "selectCards":
      return { kind: "selector", selector: record.cards };
    case "bindTargets":
      return { kind: "ref", ref: record.target };
    case "forEachCard":
      return { kind: "ref", ref: record.cards };
    // The engine's own form of a `forEachCard` under way: the `forEachCard` it replaced, in the ability's definition,
    // is the binding read.
    case "forEachCardPass":
      return null;
    default:
      return NOT_YOURS;
  }
}

/**
 * What each effect anywhere in `effects` (nested branches included) that binds `slot` picks from. A ref that only reads
 * a slot (`{ kind: "slot" }`, a `superlative`'s candidate `slot`, which its `measure` reads) binds nothing.
 */
function bindingsOf(effects: unknown, slot: string): readonly Binding[] {
  if (Array.isArray(effects)) return effects.flatMap((effect) => bindingsOf(effect, slot));
  if (effects === null || typeof effects !== "object") return [];
  const record = effects as Readonly<Record<string, unknown>>;
  const own: Binding[] = [];
  if (record.kind !== "slot" && record.kind !== "superlative") {
    if (record.slot === slot) {
      const binding = slotBinding(record);
      if (binding) own.push(binding);
    }
    if (record.bind === slot && record.kind !== "forEachCardPass") own.push(NOT_YOURS);
  }
  return [...own, ...Object.values(record).flatMap((value) => bindingsOf(value, slot))];
}

/** Reads one encounter effect's refs, following slots to the effects that bound them. */
class YouScope {
  private readonly read = new Map<string, boolean>();

  private readonly effects: unknown;

  constructor(effects: unknown) {
    this.effects = effects;
  }

  slot(slot: string): boolean {
    const known = this.read.get(slot);
    if (known !== undefined) return known;
    // While it is being read, a slot bound (directly or not) from itself names nothing more.
    this.read.set(slot, false);
    const bindings = bindingsOf(this.effects, slot);
    const yours = bindings.length > 0 && bindings.every((binding) => this.binding(binding));
    this.read.set(slot, yours);
    return yours;
  }

  private binding(binding: Binding): boolean {
    if (binding.kind === "query") return this.query(binding.query);
    if (binding.kind === "selector") return this.selector(binding.selector);
    if (binding.kind === "ref") return this.ref(binding.ref);
    return false;
  }

  query(query: unknown): boolean {
    if (query === null || typeof query !== "object") return false;
    const q = query as TargetQuery;
    if (q.controller === "you" || q.controlledBy?.kind === "controller") return true;
    if (q.inSlot !== undefined && this.slot(q.inSlot)) return true;
    // "Discard an upgrade or a support you control": every card the union matches is one "you" control when each of
    // its branches is limited so (the query's other fields only narrow it further). An empty list matches nothing.
    return q.anyOf !== undefined && q.anyOf.length > 0 && q.anyOf.every((branch) => this.query(branch));
  }

  selector(selector: unknown): boolean {
    if (selector === null || typeof selector !== "object") return false;
    const s = selector as CardSelector;
    if (s.kind !== "ref") return false;
    return this.ref(s.ref) || (s.filter !== undefined && this.query(s.filter));
  }

  ref(ref: unknown): boolean {
    if (ref === null || typeof ref !== "object" || !("kind" in ref)) return false;
    const r = ref as TargetRef;
    switch (r.kind) {
      case "identityOf":
        return r.player.kind === "controller";
      case "slot":
        return this.slot(r.slot);
      case "each":
      case "find":
        return this.query(r.query);
      case "superlative":
        return this.ref(r.among);
      default:
        return false;
    }
  }
}

/** Whether `ref`, in an encounter card's effect on `frame`, is directed at "you" or a card "you" control. */
export function namesYou(ctx: Ctx, frame: Frame<"effects">, ref: TargetRef | CardSelector): boolean {
  // "When you discard X" also hears an encounter effect that discards a card you control, however that card was picked
  // (player choice, superlative or fixed): the player resolving the effect performs the discard (RRG v1.8 You, Your
  // p.49: "performs a game function against a non-identity card 'you' control (such as … discarding …), the player
  // resolving that … card ability performs that game function").
  const definition = frame.abilityId !== undefined ? ctx.deps.abilities[frame.abilityId] : undefined;
  const scope = new YouScope([frame.effects, definition?.effects ?? []]);
  return ref.kind === "ref" ? scope.selector(ref) : scope.ref(ref);
}
