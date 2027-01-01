import type { AbilityId } from "@mc/content";
import type { AbilityDefinition, AbilityTriggerSpec, EngineDeps } from "./abilities.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { cardOf, identityFace, isMinion, mainSchemeStageMatches, mainSchemeStateOf } from "./query.js";
import { grantedIcons, iconLossTest, printedAmplifyOn, statUsedInPlaceOf } from "./rules.js";
import {
  activeRules,
  AFFECTED_SLOT,
  cardsInPlay,
  constantAbilityRefs,
  constantLeftOutOfRanking,
  constantYouOf,
  constantSources,
  evaluate,
  lastingContext,
  lastingReaches,
  matchesQuery,
  resolveValue,
  type EffectContext,
  reachOf,
  ruleKindMayApply,
} from "./select.js";
import type { SchemeValueName, StatName, ValueSpec } from "./spec.js";
import { useIsInnermost } from "./stack.js";
import type { GameState } from "./state.js";
import { stateMemo } from "./state-memo.js";

/**
 * `consequentialAttack` / `consequentialThwart`: "takes +1 consequential damage after it attacks" (Enraged), the
 * small number printed under an ally's ATK/THW (RRG 1.8 "Consequential Damage").
 */
export type ModifiedStat =
  | StatName
  | "hp"
  | "handSize"
  | SchemeValueName
  | "boostIcons"
  | "consequentialAttack"
  | "consequentialThwart";

const isSchemeValue = (stat: ModifiedStat): stat is SchemeValueName =>
  stat === "acceleration" || stat === "targetThreat" || stat === "startingThreat";

export interface ActiveModifier {
  /** The card whose printed stat box, constant ability, or lasting effect produced this. */
  readonly sourceInstanceId: InstanceId | null;
  readonly stat: ModifiedStat;
  readonly amount: number;
  readonly origin: "attachment" | "constant" | "lasting" | "rule";
  /** Replaces the printed base value instead of adding to it ("has a base ATK of 1"). */
  readonly setBase?: boolean;
  /**
   * View only, never read by the engine: the constant ability that produced this modifier, so a client can say where
   * a stat comes from. Set for `origin: "constant"`; absent otherwise (a lasting effect does not record the ability
   * that created it, and an attachment's stat box or a rule has none of its own here).
   */
  readonly abilityId?: AbilityId;
  /**
   * View only, never read by the engine: the amount as the ability defines it, before it was resolved into `amount`
   * (`ifElse(hasTrait AERIAL, 2, 1)` on Captain Marvel's Helmet), so a client can explain the number ("+1 DEF from
   * Aerial"). Set when the amount is an expression: a constant modifier whose amount is not a plain number, or a
   * lasting effect whose amount is not a `const` (a `const` there may be a value already resolved when the effect was
   * made, such as a boost card's icon count, so no spec is claimed for it). Absent for attachments and rules.
   */
  readonly amountSpec?: ValueSpec;
}

/**
 * An identity's printed stat box for a stat its showing face does not have: an alter-ego has no ATK, THW or DEF, a
 * hero no REC, and neither has SCH. RRG v1.8 "Attachment" (p. 8): "If an attachment modifies a value the attached
 * character does not have, that modifier is ignored" (an alter-ego given "+1 ATK" does not get 1 ATK), and a
 * "SCH/THW" box modifies THW only on a hero or ally. The attachment stays on through a flip ("Form", p. 20), and its
 * boxes count again on the hero side. Agrees: FFG ruling April 8, 2025 (Warrior of the Great Web).
 */
function identityFormLacks(state: GameState, targetId: InstanceId, stat: string): boolean {
  const player = state.players.find((p) => p.identity.instanceId === targetId);
  if (!player) return false;
  const has = identityFace(state, player).form === "hero" ? ["atk", "thw", "def", "hp"] : ["rec", "hp"];
  return !has.includes(stat);
}
/**
 * A combined "SCH/THW" box (the card data emits it as both `sch` and `thw`: Power Stone, Motorcycle) "modifies the
 * attached character's SCH if that character is a villain or minion, and modifies the attached character's THW if
 * that character is a hero or ally" (RRG v1.8 "Attachment", p. 8). The half that does not fit the host is dropped
 * here, so an ally treated as a minion whose SCH is read from its THW (Malice, docs/phase7-wave7.md §3.44) gets the
 * box once, as SCH, not once through its THW and again as SCH.
 */
function combinedBoxMisses(
  state: GameState,
  targetId: InstanceId,
  stat: string,
  box: { readonly sch?: number; readonly thw?: number },
): boolean {
  if ((stat !== "sch" && stat !== "thw") || box.sch === undefined || box.thw === undefined) return false;
  // `isMinion` counts a facedown Drone made from any card and a character treated as a minion (RRG 1.8 "Facedown").
  const enemy =
    isMinion(state, targetId) ||
    (state.instances[targetId]?.treatedAs?.kind !== "ally" && cardOf(state, targetId)?.type === "villain");
  return stat === (enemy ? "thw" : "sch");
}

/**
 * Constant abilities and lasting effects are never "applied" to state — they
 * are recomputed on every read (RRG "Modifiers": the game recalculates a
 * modified quantity from the base value and all active modifiers each time it
 * is checked). Passing `stat` evaluates only that stat's modifiers, which also
 * keeps a value like "ATK = remaining hit points" from recursing into itself.
 */
export function modifiersFor(
  state: GameState,
  deps: EngineDeps,
  targetId: InstanceId,
  stat?: ModifiedStat,
): readonly ActiveModifier[] {
  return MODIFIERS_FOR.read(state, deps, stat === undefined ? targetId : `${targetId}|${stat}`, () =>
    readModifiersFor(state, deps, targetId, stat),
  );
}

/** Per state and registry, by card and stat: `modifiersFor` (`state-memo.ts`). */
const MODIFIERS_FOR = stateMemo<string, readonly ActiveModifier[]>();

function readModifiersFor(
  state: GameState,
  deps: EngineDeps,
  targetId: InstanceId,
  stat: ModifiedStat | undefined,
): readonly ActiveModifier[] {
  const found: ActiveModifier[] = [];
  const wanted = (s: ModifiedStat) => stat === undefined || stat === s;

  // `RuleSpec mainSchemeValue`, first because it is the oldest: a `setBase` later in this list wins (`baseOverride`).
  const scheme = stat === undefined || isSchemeValue(stat) ? mainSchemeStateOf(state, targetId) : undefined;
  if (scheme) {
    for (const { rule, context } of activeRules(state, deps, "mainSchemeValue")) {
      if (!wanted(rule.field) || !mainSchemeStageMatches(state, scheme, rule.stage)) continue;
      const reading = { ...context, bindings: { ...context.bindings, [AFFECTED_SLOT]: [targetId] } };
      found.push({
        sourceInstanceId: context.selfInstanceId,
        stat: rule.field,
        amount: typeof rule.amount === "number" ? rule.amount : resolveValue(state, rule.amount, reading, deps),
        origin: "rule",
        ...(rule.setBase ? { setBase: true } : {}),
      });
    }
  }

  // Printed stat boxes on an attachment modify its host while attached (Charge +3 ATK). A flipped double-sided
  // attachment's are its showing face's (Dense +1 ATK / Intangible +1 SCH, `synthezoid` 57046a/b): RRG 1.8 "Flip"
  // (p. 20), "Printed" (p. 35). A face with no `statModifiers` of its own prints the front's.
  for (const attachmentId of state.instances[targetId]?.attachments ?? []) {
    const card = cardOf(state, attachmentId);
    if (card?.type !== "attachment") continue;
    const showing =
      (state.instances[attachmentId]?.flipped === true ? card.flipSide?.statModifiers : undefined) ??
      card.statModifiers;
    if (!showing) continue;
    for (const [s, amount] of Object.entries(showing)) {
      if (identityFormLacks(state, targetId, s) || combinedBoxMisses(state, targetId, s, showing)) continue;
      if (typeof amount === "number" && amount !== 0 && wanted(s as ModifiedStat)) {
        found.push({ sourceInstanceId: attachmentId, stat: s as ModifiedStat, amount, origin: "attachment" });
      }
    }
  }

  for (const { sourceId, abilityId, definition, modifiers, context } of constantModifierSources(state, deps)) {
    // A `TargetQuery.rankedBy` of this card's own is ranking: its stats are read without this card's ranked
    // constants (the others still count).
    if (constantLeftOutOfRanking(sourceId, definition)) continue;
    for (const modifier of modifiers) {
      if (!wanted(modifier.stat)) continue;
      if (!matchesQuery(state, targetId, modifier.target, context)) continue;
      // The card being read is bound (`AFFECTED_SLOT`), as a lasting modifier binds it below: "each [X-Men]
      // character gets +1 THW while making a basic thwart against this scheme" holds for the one making it.
      const reading =
        modifier.while || typeof modifier.amount !== "number"
          ? { ...context, bindings: { ...context.bindings, [AFFECTED_SLOT]: [targetId] } }
          : context;
      if (modifier.while && !evaluate(state, modifier.while, reading)) continue;
      const amount =
        typeof modifier.amount === "number" ? modifier.amount : resolveValue(state, modifier.amount, reading, deps);
      found.push({
        sourceInstanceId: sourceId,
        stat: modifier.stat,
        amount,
        origin: "constant",
        ...(modifier.setBase ? { setBase: true } : {}),
        abilityId,
        ...(typeof modifier.amount === "number" ? {} : { amountSpec: modifier.amount }),
      });
    }
  }

  for (const effect of state.lastingEffects) {
    if (effect.kind !== "statModifier" || !wanted(effect.stat)) continue;
    if (!lastingReaches(state, effect, targetId, deps)) continue;
    // "For this use": not for another activation nested in it.
    if (
      effect.thisUseOnly &&
      effect.duration.kind === "endOfEvent" &&
      !useIsInnermost(state.stack, effect.duration.frameId, deps.abilities)
    )
      continue;
    // The card being read is bound (`AFFECTED_SLOT`): "they get +2 ATK" read per character (docs/phase7-wave6.md §3.43).
    const context = lastingContext(effect.scope, deps);
    const reading = { ...context, bindings: { ...context.bindings, [AFFECTED_SLOT]: [targetId] } };
    const amount = resolveValue(state, effect.amount, reading, deps);
    found.push({
      sourceInstanceId: effect.scope.selfInstanceId,
      stat: effect.stat,
      amount,
      origin: "lasting",
      ...(effect.amount.kind === "const" ? {} : { amountSpec: effect.amount }),
    });
  }
  return Object.freeze(found);
}

/** A live constant ability that prints stat modifiers, and the context they are read in. */
interface ConstantModifierSource {
  readonly sourceId: InstanceId;
  readonly abilityId: AbilityId;
  readonly definition: AbilityDefinition;
  readonly modifiers: NonNullable<Extract<AbilityTriggerSpec, { kind: "constant" }>["modifiers"]>;
  readonly context: EffectContext;
}

/** Per state and registry: `constantModifierSources` (`state-memo.ts`). */
const CONSTANT_MODIFIER_SOURCES = stateMemo<null, readonly ConstantModifierSource[]>();

/**
 * Every live constant ability that prints stat modifiers (`modifiersFor`), in the order the constant scan reads them:
 * the same for every card whose stats are read in one state, so it is worked out once per state.
 */
function constantModifierSources(state: GameState, deps: EngineDeps): readonly ConstantModifierSource[] {
  return CONSTANT_MODIFIER_SOURCES.read(state, deps, null, () => {
    const found: ConstantModifierSource[] = [];
    for (const sourceId of constantSources(state, deps)) {
      for (const ref of constantAbilityRefs(state, sourceId, deps)) {
        const definition = deps.abilities[ref.id];
        if (!definition || definition.trigger.kind !== "constant") continue;
        const modifiers = definition.trigger.modifiers;
        if (!modifiers || modifiers.length === 0) continue;
        // "You" is the card's speaker (`constantYouOf`): "Your hero gets -1 THW" on an obligation speaks for the
        // player whose play area holds it (RRG 1.8 "Obligation", p. 30), an engaged minion's "you" is its engaged
        // player.
        const context: EffectContext = Object.freeze({
          selfInstanceId: sourceId,
          controllerId: constantYouOf(state, sourceId),
          event: null,
          bindings: {},
          deps,
          ...reachOf(definition),
        });
        found.push({ sourceId, abilityId: ref.id, definition, modifiers, context });
      }
    }
    return Object.freeze(found);
  });
}

export function statBonus(state: GameState, deps: EngineDeps, targetId: InstanceId, stat: ModifiedStat): number {
  return modifiersFor(state, deps, targetId, stat)
    .filter((modifier) => !modifier.setBase)
    .reduce((sum, modifier) => sum + modifier.amount, 0);
}

/**
 * A boost card's icons as they count now (RRG 1.8 "Boost", p. 11): printed, plus "This card gets +1 boost icon if …"
 * constant modifiers on the card itself (read although it is not in play: it is resolving as a boost card), plus
 * `boostIcons` modifiers from cards in play (docs/phase7-wave1.md §3.9).
 *
 * `youId`: who "you" is in the card's own text, which no card state says for a card out of play: the same player its
 * "Boost" ability resolves as ("…if at least one Goblin minion is engaged with you"), the defending player of the
 * attack it was turned up in (RRG 1.8 "Defend, Defense", p. 16), who is the attacked player when nobody else's
 * character defends, or the player the scheme it was turned up in is against. Null outside an activation (icons
 * counted on a discarded card), where its own "you" names no one.
 */
export function boostIconsFor(
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  youId: PlayerId | null = null,
): number {
  const card = cardOf(state, id);
  const printed = card && "boostIcons" in card ? card.boostIcons : 0;
  let own = 0;
  if (card && "abilities" in card && !cardsInPlay(state).includes(id)) {
    const context: EffectContext = { selfInstanceId: id, controllerId: youId, event: null, bindings: {}, deps };
    for (const ref of card.abilities) {
      const definition = deps.abilities[ref.id];
      if (definition?.trigger.kind !== "constant") continue;
      for (const modifier of definition.trigger.modifiers ?? []) {
        if (modifier.stat !== "boostIcons" || !matchesQuery(state, id, modifier.target, context)) continue;
        if (modifier.while && !evaluate(state, modifier.while, context)) continue;
        own +=
          typeof modifier.amount === "number" ? modifier.amount : resolveValue(state, modifier.amount, context, deps);
      }
    }
  }
  return Math.max(0, printed + own + statBonus(state, deps, id, "boostIcons"));
}

/**
 * Every amplify icon printed on a face-up card in play (RRG 1.8 "Amplify Icon", p. 7: "add one additional boost icon to
 * that card for each amplify icon in play"; docs/phase7-wave3.md §3.6). A flipped card counts its other face's icons
 * (The Galaxy's Most Wanted's expert Campaign Challenge faces print one, the standard faces none), and a card in play
 * facedown as something else prints nothing, nor does a blanked one. Every game area's icons count: the rule says "in
 * play", and no printed card puts amplify in a separate game area yet (docs/phase7-wave3.md §4).
 */
export function amplifyIconsInPlay(state: GameState, deps: EngineDeps): number {
  // A blanked card has no icons (`rules.ts` `iconsBlankedOn`: FFG email relayed on Reddit, confirmed by the user
  // 2026-09-28). A card that loses the icon shows none, and a gained one counts (`RuleSpec gainsIcon`,
  // docs/phase7-wave6.md §3.38).
  const loses = iconLossTest(state, deps, "amplify");
  let total = 0;
  for (const id of cardsInPlay(state)) total += printedAmplifyOn(state, deps, id, loses);
  return total + grantedIcons(state, deps, "amplify");
}

/**
 * "Increase the amount of damage that event deals by 2" (Embiggen!) / "…threat that event removes…" (Shrink): the
 * bonus one resolving card carries, added to every instance that card's own effects produce (RRG 1.8 "Event", p. 19).
 * A lasting bonus over every card of a kind ("each ATTACK event deals 1 additional damage", `cardEffectBonusFor`) is
 * part of it while the resolving card matches.
 *
 * Per instance means per instance (owner ruling Q53, docs/phase7-wave8.md §4.1; RRG 1.8 "Attack (Player Ability
 * Type)", p. 10; "For Each", p. 20): the caller adds this to each damage instruction of the card, and leaves it off
 * an instruction that is itself additional damage of an earlier instance (`EffectSpec dealDamage.additional`; RRG 1.8
 * "Alteration Effect", p. 7: "Additional").
 */
export function cardEffectBonus(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId | null,
  field: "damage" | "threatRemoved",
): number {
  if (!sourceId) return 0;
  let total = 0;
  for (const effect of state.lastingEffects) {
    if (effect.kind === "cardEffectBonus") {
      if (effect.sourceInstanceId === sourceId) total += effect[field];
    } else if (effect.kind === "cardEffectBonusFor" && effect[field] !== 0) {
      const context: EffectContext = { ...effect.scope, event: null, deps, reaches: "all" };
      if (matchesQuery(state, sourceId, effect.cards, context)) total += effect[field];
    }
  }
  return total;
}

/**
 * The product of every `multiplyStat` factor on this character's `stat` ("Double the THW value of your identity"), 1
 * when none applies. RRG 1.8 "Modifiers" (p. 29): applied after the base and every additive modifier
 * (`withMultipliers`).
 */
export function statMultiplier(
  state: GameState,
  deps: EngineDeps,
  targetId: InstanceId,
  stat: "atk" | "thw" | "def" | "rec" | "sch" | "hp",
): number {
  if (!ruleKindMayApply(state, deps, "multiplyStat")) return 1;
  let factor = 1;
  // Filtered by stat before any `while` is read, so a doubling of ATK "while" some THW condition never re-enters THW.
  for (const { rule, context } of activeRules(state, deps, "multiplyStat", (r) => r.stat === stat)) {
    const reading = { ...context, bindings: { ...context.bindings, [AFFECTED_SLOT]: [targetId] } };
    if (matchesQuery(state, targetId, rule.target, reading)) factor *= rule.factor;
  }
  return factor;
}

/**
 * A stat's base plus its additive modifiers (`summed`), with its doubling/halving applied after them, rounded up and
 * floored at 0: RRG 1.8 "Modifiers" (p. 29), "all additive and subtractive modifiers are calculated before doubling
 * and/or halving modifiers", "fractional values are rounded up after all modifiers have been applied", and a value
 * below zero is treated as zero. The sum is floored at 0 first, so a doubled negative stays 0.
 *
 * Then held under any "cannot exceed" cap (`statCeiling`), unless `capped` is false: an attack or scheme reads the
 * stat uncapped, adds its own bonus and boost icons, and caps the total once (`activationStatTotal` in query.ts).
 */
export function withMultipliers(
  state: GameState,
  deps: EngineDeps,
  targetId: InstanceId,
  stat: "atk" | "thw" | "def" | "rec" | "sch" | "hp",
  summed: number,
  capped = true,
): number {
  const floored = Math.max(0, summed);
  const factor = statMultiplier(state, deps, targetId, stat);
  const value = factor === 1 ? floored : Math.max(0, Math.ceil(floored * factor));
  return capped ? Math.min(value, statCeiling(state, deps, targetId, stat)) : value;
}

/**
 * The lowest "cannot exceed" cap on this character's `stat` (`RuleSpec statCannotExceed`, #1229), Infinity when none
 * applies. Applied by `withMultipliers` after every other step of the read: "cannot" is absolute (RRG 1.8 "Cannot", p.
 * 11), so no modifier, doubling or "set" value lifts the stat past it, and of two caps the lower one holds.
 */
export function statCeiling(
  state: GameState,
  deps: EngineDeps,
  targetId: InstanceId,
  stat: "atk" | "thw" | "def" | "rec" | "sch" | "hp",
): number {
  if (!ruleKindMayApply(state, deps, "statCannotExceed")) return Number.POSITIVE_INFINITY;
  let ceiling = Number.POSITIVE_INFINITY;
  // Filtered by stat before any `while` is read, as for `statMultiplier`.
  for (const { rule, context } of activeRules(state, deps, "statCannotExceed", (r) => r.stat === stat)) {
    if (rule.max >= ceiling) continue;
    const reading = { ...context, bindings: { ...context.bindings, [AFFECTED_SLOT]: [targetId] } };
    if (matchesQuery(state, targetId, rule.target, reading)) ceiling = rule.max;
  }
  return ceiling;
}

/**
 * The cap on `stat` for one attack or scheme: the cap on the stat actually read, so a character using its DEF in place
 * of its ATK (`RuleSpec statInPlaceOf`) is held by a DEF cap, not an ATK cap, as `characterProfile` reads it.
 */
export function activationStatCeiling(
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  stat: "atk" | "thw" | "def" | "rec" | "sch",
): number {
  return statCeiling(state, deps, id, statUsedInPlaceOf(state, deps, id, stat) ?? stat);
}

/** The base value set by a "has a base X of N" ability, if any (the last one in play order wins). */
export function baseOverride(
  state: GameState,
  deps: EngineDeps,
  targetId: InstanceId,
  stat: ModifiedStat,
): number | undefined {
  const bases = modifiersFor(state, deps, targetId, stat).filter((modifier) => modifier.setBase);
  return bases.length > 0 ? bases[bases.length - 1]?.amount : undefined;
}
