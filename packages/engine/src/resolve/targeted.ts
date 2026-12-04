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
 * The `TargetRef` fields of an effect that name what it is directed at. Performers (`attacker`, `thwarter`), sources
 * (`via`, `traitsOf`) and fields that are not always a `TargetRef` (`to`, `cards`) are not read.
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

/** The effects nested in an effect's lists: `effects` ("then", the loops), an `if`'s branches, `chooseOne`'s options. */
function nestedEffects(fields: Readonly<Record<string, unknown>>): readonly EffectSpec[] {
  const list = (value: unknown): readonly EffectSpec[] => (Array.isArray(value) ? (value as EffectSpec[]) : []);
  const options = Array.isArray(fields.options) ? (fields.options as readonly { readonly effects?: unknown }[]) : [];
  return [
    ...list(fields.effects),
    ...list(fields.then),
    ...list(fields.otherwise),
    ...options.flatMap((option) => list(option.effects)),
  ];
}

/**
 * Whether `effect`, or one nested in it (a "then", an `if`, a `chooseOne` option, a `forEachPlayer` or inner
 * `forEachCard`), is directed at the card bound to `slot` through a `TARGET_FIELDS` field. A condition naming the
 * slot directs nothing at it.
 */
function directedAtSlot(effect: EffectSpec, slot: string): boolean {
  const fields = effect as unknown as Readonly<Record<string, unknown>>;
  const direct = TARGET_FIELDS.some((field) => {
    const ref = fields[field] as { kind?: unknown; slot?: unknown } | null | undefined;
    return ref !== null && typeof ref === "object" && ref.kind === "slot" && ref.slot === slot;
  });
  return direct || nestedEffects(fields).some((inner) => directedAtSlot(inner, slot));
}

/**
 * A `forEachCard` as it fixes its cards: the characters among them, announced as targeted when its passes direct an
 * effect at the card (`slot`), as a group ref is ("deal 1 damage to each enemy"). Same contract as
 * `announceChooserTargets`: the frame runs again, unchanged, once they are announced.
 */
export function announceEachCardTargets(
  ctx: Ctx,
  frame: Frame<"effects">,
  ids: readonly InstanceId[],
  effects: readonly EffectSpec[],
  slot: string,
): boolean {
  if (ids.length === 0 || !effects.some((effect) => directedAtSlot(effect, slot))) return false;
  return announceChooserTargets(ctx, frame, ids);
}

/**
 * Before `effect` resolves on the generic path: the characters its fixed or group refs name, announced as targeted,
 * once per cursor (`Frame<"effects">.targetsAnnouncedAt`). Returns true when it pushed any; the frame runs again
 * after their windows and resolves the effect then. A slot is not read here: its `chooseTarget` announced it.
 */
export function announceFixedTargets(
  ctx: Ctx,
  frame: Frame<"effects">,
  effect: EffectSpec,
  context: EffectContext,
): boolean {
  if (frame.targetsAnnouncedAt === frame.cursor || frame.abilityId === undefined || !anyoneListens(ctx)) return false;
  const fields = effect as unknown as Readonly<Record<string, unknown>>;
  const ids = TARGET_FIELDS.flatMap((field) => {
    const ref = fields[field];
    if (ref === null || typeof ref !== "object" || Array.isArray(ref) || selfReference(ref as TargetRef)) return [];
    const resolved = resolveRef(ctx.state, ref as TargetRef, context);
    // "Your hero" on the hero's own card is the card referring to itself.
    return "kind" in ref && ref.kind === "identityOf" ? resolved.filter((id) => id !== frame.selfInstanceId) : resolved;
  });
  const events = targetedEvents(ctx, frame, ids);
  if (events.length === 0) return false;
  updateFrame(ctx, frame.frameId, (other) =>
    other.kind === "effects" ? { ...other, targetsAnnouncedAt: frame.cursor } : other,
  );
  pushEvents(ctx, events);
  return true;
}
