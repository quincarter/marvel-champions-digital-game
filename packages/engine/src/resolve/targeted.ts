/**
 * "When [character] is targeted by …" (issue #1177; Namor, Arrogance, community pack `namor-ody`: "When Namor is
 * targeted by another friendly character's Action, …"). RRG 1.8 "Target" (p. 42): a game element an ability "is
 * directed toward" is its target, so a character is targeted when an ability's effect picks it (`chooseTarget`) or
 * names it by a fixed or group ref ("each hero", "a friendly character", "the attacking enemy", "your hero"). A card
 * referring to itself (`self`, `actingCharacter`, or "your hero" on the hero's own card) targets nothing; RRG 1.8 p. 42
 * and "You, Your" (p. 49, "you" is the identity where it can be) make "your hero" on another card a target (rules
 * expert, 2026-12-04). Each targeted character is a `targetChosen` event, pushed above the ability's frame before the
 * effect resolves, so "when … is targeted" is an interrupt to it. A character is targeted once per resolution of the
 * ability, however many of its effects are directed at it ("for the duration of that ability's resolution", RRG 1.8
 * p. 42; ruling Oct 5, 2023, Psionic Illusion): the ability's root frame records who was announced.
 *
 * Read only for an ability's effects (a frame with an `abilityId`): the effects the generic path resolves
 * (`executeEffectsFrame`), `chooseTarget`, and the choosers that put an effect's shares on characters (`divide`,
 * `assignDamage`, a `forEachCard` whose passes act on the card: `announceChooserTargets`, `announceEachCardTargets`).
 * Whatever was announced is what the effect then resolves on: a chooser keeps its split, a `forEachCard` its set, and
 * a fixed or group ref its cards (`heldTargets`), so the interrupt windows can drop a target but never add one.
 * `chooseCards` picks cards outside play, never a character. Not raised for a basic power (a game function, not an
 * ability), nor for an ability's cost (`payingCost`): RRG 1.8 "Target" (p. 42) makes a target what the ability's
 * effect is directed at, and "Cost" (p. 13) keeps the cost apart from the effect. Nothing is pushed, and nothing is
 * even resolved, while no ability in the registry or lasting effect listens for it.
 */
import { type Ctx, findFrame, updateFrame } from "../ctx.js";
import type { FrameId, InstanceId } from "../ids.js";
import { actingCharacterOf, cardsInPlay, categoriesOf, resolveRef, type EffectContext } from "../select.js";
import type { EffectSpec, TargetRef } from "../spec.js";
import type { TriggerEvent } from "../trigger-events.js";
import { type Frame, pushEvents } from "./frames.js";
import { abilityRootFrameId } from "./thwart-session.js";
import { heard } from "./triggers.js";

/**
 * The `TargetRef` fields of an effect that name what it is directed at. An enemy an ability makes attack, scheme or
 * activate is a target of that ability: RRG v1.8 'Target' p. 42 ('would cause the target to perform a game function'),
 * 'Activation' p. 5 (abilities that make enemies attack or scheme are activations); FFG ruling Sept 12, 2025 (Pursued
 * by the Past: the activated nemesis minion is the ability's target). A character named only as the source or measure
 * of another effect (`attacker`, `thwarter`, `via`, `traitsOf`) is not. Fields that are not always a `TargetRef` (`to`,
 * `cards`) are not read.
 */
const TARGET_FIELDS = [
  "target",
  "targets",
  "character",
  "card",
  "enemies",
  "damageTo",
  "moveDamageFrom",
  "targetCharacter",
  "attachTo",
] as const;

type Targeted = Extract<TriggerEvent, { kind: "targetChosen" }>;

const listening = new WeakMap<object, boolean>();

/** Whether anything could hear a `targetChosen`: a registry ability or a lasting "each time" effect naming it. */
function anyoneListens(ctx: Ctx): boolean {
  const abilities = ctx.deps.abilities;
  let found = listening.get(abilities);
  if (found === undefined) {
    // Triggers only, never `effects` (read as "resolving" by `@mc/cards`' ability trace); a lasting "each time" effect an
    // ability's effects create is read from the state below.
    found = Object.values(abilities).some((definition) =>
      JSON.stringify(definition.trigger).includes('"targetChosen"'),
    );
    listening.set(abilities, found);
  }
  return (
    found ||
    ctx.state.lastingEffects.some(
      (effect) => effect.kind === "eachTime" && JSON.stringify(effect.on).includes('"targetChosen"'),
    )
  );
}

/**
 * The heard `targetChosen` events for these targets of `frame`'s ability, leaving out any its resolution already
 * announced and recording the pushed ones on its root frame (with `updateFrame`, so a caller writing back its
 * own copy of `frame` must have done so first); empty outside an ability.
 */
function targetedEvents(ctx: Ctx, frame: Frame<"effects">, ids: readonly InstanceId[]): readonly Targeted[] {
  const definition = frame.abilityId !== undefined ? ctx.deps.abilities[frame.abilityId] : undefined;
  if (!definition) return [];
  const rootId = abilityRootFrameId(ctx.state, frame);
  if (payingCost(ctx, rootId)) return [];
  const inPlay = new Set(cardsInPlay(ctx.state));
  const root = findFrame(ctx.state, rootId);
  const announced = new Set(root?.kind === "effects" ? (root.targetsAnnounced ?? []) : []);
  const fresh = [...new Set(ids)].filter(
    (id) => !announced.has(id) && inPlay.has(id) && categoriesOf(ctx.state, id).includes("character"),
  );
  const source = frame.selfInstanceId;
  const performerInstanceId = source !== null ? actingCharacterOf(ctx.state, source) : null;
  const events = fresh
    .map((targetId): Targeted => ({
      kind: "targetChosen",
      targetId,
      sourceInstanceId: source,
      abilityTiming: definition.trigger.kind,
      performerInstanceId,
      performer: performerInstanceId === null ? "none" : performerInstanceId === targetId ? "target" : "other",
      controllerId: frame.controllerId,
    }))
    .filter((event) => heard(ctx.state, ctx.deps, event));
  // Recorded only when pushed: with none, the caller writes back its own copy of `frame`, which may be the root.
  if (events.length > 0)
    updateFrame(ctx, rootId, (other) =>
      other.kind === "effects"
        ? { ...other, targetsAnnounced: [...announced, ...events.map((event) => event.targetId)] }
        : other,
    );
  return events;
}

/**
 * Whether the ability resolution rooted at `rootId` is still paying its printed cost written as leading effects
 * (`AbilityDefinition.costEffects`): its root frame keeps the mark (`costEffectsPending` for a labeled ability,
 * `costEffectsUnpaid` for any other) until it runs with the cursor at its effect, so every frame a cost effect pushed
 * (a "then", a pass) reads as paying too, and choices or a divide's removals inserted while paying move nothing. A
 * keyword's resolution is never marked (`resolveAbility` reads it with no cost effects).
 */
function payingCost(ctx: Ctx, rootId: FrameId): boolean {
  const root = findFrame(ctx.state, rootId);
  return root?.kind === "effects" && (root.costEffectsPending !== undefined || root.costEffectsUnpaid !== undefined);
}

/**
 * A ref that names the ability's own card rather than a character it is directed at (or a slot, which its
 * `chooseTarget` announced). "Your hero" (`identityOf` the controller) is not one: on another card it targets that
 * identity (RRG 1.8 "Target", p. 42; "You, Your", p. 49); on the identity's own card `announceFixedTargets` drops it.
 */
function selfReference(ref: TargetRef): boolean {
  if (!("kind" in ref)) return false;
  return ref.kind === "self" || ref.kind === "slot" || ref.kind === "actingCharacter";
}

/**
 * The characters a `chooseTarget` just picked (its slot bound on `frame`, the cursor past it), announced as targeted.
 * Returns true when it pushed any (the frame resumes beneath them).
 */
export function announceChosenTargets(ctx: Ctx, frame: Frame<"effects">, chosen: readonly InstanceId[]): boolean {
  if (chosen.length === 0 || !anyoneListens(ctx)) return false;
  const events = targetedEvents(ctx, frame, chosen);
  if (events.length > 0) pushEvents(ctx, events);
  return events.length > 0;
}

/**
 * The characters a chooser just gave shares of its effect (`divide`, `assignDamage`), announced as targeted before
 * the effect resolves. Call it with `frame` as it stands in the state, the cursor not moved: when it returns true the
 * caller returns, and the frame runs again after the interrupt windows, when those characters are already announced
 * (the root frame's `targetsAnnounced`) and the effect resolves. `keep` writes onto the frame, only when something is
 * pushed, what that second run needs to resolve the same split (the shares as its answer). The cursor is marked
 * (`targetsAnnouncedAt`) so the caller can tell that second run. Nothing is pushed or written when nobody hears it,
 * so the stack is as it was without listeners.
 */
export function announceChooserTargets(
  ctx: Ctx,
  frame: Frame<"effects">,
  ids: readonly InstanceId[],
  keep?: (frame: Frame<"effects">) => Frame<"effects">,
): boolean {
  if (ids.length === 0 || frame.abilityId === undefined || !anyoneListens(ctx)) return false;
  const events = targetedEvents(ctx, frame, ids);
  if (events.length === 0) return false;
  updateFrame(ctx, frame.frameId, (other) =>
    other.kind === "effects" ? { ...(keep ? keep(other) : other), targetsAnnouncedAt: frame.cursor } : other,
  );
  pushEvents(ctx, events);
  return true;
}

/**
 * The binding a fixed or group target is held under while its interrupt windows resolve: the effect at `cursor` (of
 * `kind`, so an effect moved in front of it there is not read as it), its `field`.
 */
const HELD_PREFIX = "#targeted.";
const heldPrefix = (cursor: number, kind: string): string => `${HELD_PREFIX}${cursor}.${kind}.`;

/** Whether `effect` itself (not an effect nested in it) names the card bound to `slot` in a `TARGET_FIELDS` field. */
function directedAtSlot(effect: EffectSpec, slot: string): boolean {
  const fields = effect as unknown as Readonly<Record<string, unknown>>;
  return TARGET_FIELDS.some((field) => {
    const ref = fields[field] as { kind?: unknown; slot?: unknown } | null | undefined;
    return ref !== null && typeof ref === "object" && ref.kind === "slot" && ref.slot === slot;
  });
}

/**
 * Whether `slot` is the card of a `forEachCard` pass of `frame`'s ability: an effects frame of the same resolution
 * beneath it (or `frame` itself) is waiting on a `forEachCardPass` binding that slot. Such a card is targeted when an
 * effect is directed at it, which the pass announces as that effect resolves (`announceFixedTargets`); a slot a
 * `chooseTarget` bound was announced as it was chosen.
 */
function loopSlot(ctx: Ctx, frame: Frame<"effects">, slot: string): boolean {
  const stack = ctx.state.stack;
  const start = stack.findIndex((other) => other.frameId === frame.frameId);
  for (let index = start; start >= 0 && index < stack.length; index++) {
    const below = stack[index];
    if (below?.kind !== "effects") return false;
    if (below.abilityId !== frame.abilityId || below.selfInstanceId !== frame.selfInstanceId) return false;
    const waiting = below.effects[below.cursor];
    if (index !== start && waiting?.kind === "forEachCardPass" && waiting.slot === slot) return true;
  }
  return false;
}

/**
 * A `forEachCard` as it fixes its cards: the characters among them, announced as targeted when every pass directs an
 * effect at the card (`slot`) unconditionally, as a group ref is ("deal 1 damage to each enemy"). An effect nested in
 * an `if`, a `chooseOne` option, a "then" or an inner loop is announced only when it resolves (`announceFixedTargets`
 * reads the loop's slot), so a branch not taken targets nothing. Same contract as `announceChooserTargets`: `keep`
 * fixes the set on the frame, which runs again once they are announced.
 */
export function announceEachCardTargets(
  ctx: Ctx,
  frame: Frame<"effects">,
  ids: readonly InstanceId[],
  effects: readonly EffectSpec[],
  slot: string,
  keep?: (frame: Frame<"effects">) => Frame<"effects">,
): boolean {
  if (ids.length === 0 || !effects.some((effect) => directedAtSlot(effect, slot))) return false;
  return announceChooserTargets(ctx, frame, ids, keep);
}

/**
 * Before `effect` resolves on the generic path: the characters its fixed or group refs name, announced as targeted,
 * once per cursor (`Frame<"effects">.targetsAnnouncedAt`). Returns true when it pushed any; the frame runs again
 * after their windows and resolves the effect then, on the targets held here (`heldTargets`). A slot a `chooseTarget`
 * bound is not read here (it was announced as it was chosen); a `forEachCard` pass's card is, as the effect directed
 * at it resolves.
 */
export function announceFixedTargets(
  ctx: Ctx,
  frame: Frame<"effects">,
  effect: EffectSpec,
  context: EffectContext,
): boolean {
  if (frame.targetsAnnouncedAt === frame.cursor || frame.abilityId === undefined || !anyoneListens(ctx)) return false;
  const fields = effect as unknown as Readonly<Record<string, unknown>>;
  const prefix = heldPrefix(frame.cursor, effect.kind);
  const held: Record<string, readonly InstanceId[]> = {};
  const ids = TARGET_FIELDS.flatMap((field) => {
    const value = fields[field];
    if (value === null || typeof value !== "object" || Array.isArray(value)) return [];
    const ref = value as TargetRef;
    if ("kind" in ref && ref.kind === "slot" && loopSlot(ctx, frame, ref.slot))
      return resolveRef(ctx.state, ref, context);
    if (selfReference(ref)) return [];
    const resolved = resolveRef(ctx.state, ref, context);
    held[`${prefix}${field}`] = resolved;
    // "Your hero" on the hero's own card is the card referring to itself.
    return "kind" in ref && ref.kind === "identityOf" ? resolved.filter((id) => id !== frame.selfInstanceId) : resolved;
  });
  const events = targetedEvents(ctx, frame, ids);
  if (events.length === 0) return false;
  updateFrame(ctx, frame.frameId, (other) =>
    other.kind === "effects"
      ? { ...other, targetsAnnouncedAt: frame.cursor, bindings: { ...other.bindings, ...held } }
      : other,
  );
  pushEvents(ctx, events);
  return true;
}

/**
 * The run after `announceFixedTargets` pushed its targets' interrupt windows: the effect resolves on the targets held
 * then. Targets are fixed when the ability is directed at them (RRG v1.8 "Target" p. 42). A held target stays a target
 * while any part of the ability can affect it (p. 42 "valid target"); it is dropped only when it is no longer valid
 * (left play, cannot take damage, ...), not when it stops matching the group's qualifier (cf. FFG ruling Oct 9, 2026,
 * Rogue; Jan 25, 2024 #143, Iron Fist). New members are never added. Here a held card is dropped when it left play;
 * whether the effect can still apply to it is the effect's own check, as for any group.
 *
 * Returns `frame`, to write back: this effect's hold is used now and a hold from an earlier cursor is over, so both are
 * gone; another effect's hold at this cursor (one moved in front of it) waits for that effect. `applyFrame`, `effect`
 * and `context` are what `applyEffect` resolves with: no hold is in the frame's bindings, so none reaches a child frame
 * or a lasting effect's scope; the original effect when the ref still names exactly the held cards, else the effect
 * with each such field read from a slot (`heldRefKind` names what it was) bound, in `context` only, to the held cards.
 */
export function heldTargets(
  ctx: Ctx,
  frame: Frame<"effects">,
  effect: EffectSpec,
  context: EffectContext,
): {
  readonly frame: Frame<"effects">;
  readonly applyFrame: Frame<"effects">;
  readonly effect: EffectSpec;
  readonly context: EffectContext;
} {
  const keys = Object.keys(frame.bindings).filter((key) => key.startsWith(HELD_PREFIX));
  if (keys.length === 0) return { frame, applyFrame: frame, effect, context };
  const prefix = heldPrefix(frame.cursor, effect.kind);
  const atCursor = `${HELD_PREFIX}${frame.cursor}.`;
  const without = (drop: (key: string) => boolean): Frame<"effects">["bindings"] =>
    Object.fromEntries(
      Object.entries(frame.bindings).filter(([key]) => !(key.startsWith(HELD_PREFIX) && drop(key))),
    ) as Frame<"effects">["bindings"];
  const written: Frame<"effects"> = {
    ...frame,
    bindings: without((key) => key.startsWith(prefix) || !key.startsWith(atCursor)),
  };
  const bindings = withoutHeldTargets(frame.bindings);
  const applyFrame: Frame<"effects"> = { ...frame, bindings };
  const fields = effect as unknown as Readonly<Record<string, unknown>>;
  const reread: Record<string, unknown> = {};
  const kept: Record<string, readonly InstanceId[]> = {};
  if (frame.targetsAnnouncedAt === frame.cursor) {
    for (const key of keys) {
      if (!key.startsWith(prefix)) continue;
      const field = key.slice(prefix.length);
      const ref = fields[field];
      if (ref === null || typeof ref !== "object" || Array.isArray(ref) || !("kind" in ref)) continue;
      const now = resolveRef(ctx.state, ref as TargetRef, { ...context, bindings });
      const inPlay = new Set(cardsInPlay(ctx.state));
      // A card out of play when held (a ref may name one) stays held while the ref still names it.
      const left = (frame.bindings[key] ?? []).filter((id) => inPlay.has(id) || now.includes(id));
      if (left.length === now.length && left.every((id) => now.includes(id))) continue;
      const slot = `${key}${HELD_KIND_MARK}${(ref as TargetRef).kind}`;
      reread[field] = { kind: "slot", slot } satisfies TargetRef;
      kept[slot] = left;
    }
  }
  if (Object.keys(kept).length === 0) return { frame: written, applyFrame, effect, context: { ...context, bindings } };
  return {
    frame: written,
    applyFrame,
    effect: { ...effect, ...reread } as EffectSpec,
    context: { ...context, bindings: { ...bindings, ...kept } },
  };
}

/** `bindings` without the targets `announceFixedTargets` held (`heldTargets`), for a frame that resolves its effect. */
export function withoutHeldTargets(bindings: Frame<"effects">["bindings"]): Frame<"effects">["bindings"] {
  return Object.fromEntries(Object.entries(bindings).filter(([key]) => !key.startsWith(HELD_PREFIX)));
}

/** Separates a held slot's name from the kind of the ref it stands for (`heldRefKind`). */
const HELD_KIND_MARK = ":";

/**
 * The kind of the ref a held slot stands for (`heldTargets`): an effect whose rule reads how its target was written
 * ("each X attacks you" resolves vacuously with no X) reads it from here once the ref was held. Undefined for any
 * other ref.
 */
export function heldRefKind(ref: TargetRef): TargetRef["kind"] | undefined {
  if (ref.kind !== "slot" || !ref.slot.startsWith(HELD_PREFIX)) return undefined;
  const mark = ref.slot.lastIndexOf(HELD_KIND_MARK);
  return mark < 0 ? undefined : (ref.slot.slice(mark + 1) as TargetRef["kind"]);
}
