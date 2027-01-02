/**
 * The defend prompt's outcome preview: what each option would cost, as a range over the boost cards nobody has turned
 * over yet.
 *
 * `preview()` is no use here — it would truncate at the first `boostCardFlipped`, which is the whole question. So this
 * is its own query, and it is the **one** place the engine does arithmetic in front of facedown cards. That is only
 * allowable because the answer is permutation-invariant over them: it is a bound taken over the *multiset* of cards
 * nobody has seen, never a peek at which card is where.
 *
 * What is public, precisely:
 *  - **The count** of facedown boost cards is exact, not a guess. The procedure deals them in step 1 and only then
 *    moves to step 2 (RRG 1.8 "Attack (Enemy Activation)", p. 9), so by the time the defend prompt is open every boost
 *    card for this attack is already on the enemy — extra ones and any dealt outside an activation (p. 11) included.
 *  - **The icons on each card** are not public until step 3 flips it (p. 9, p. 11), so they only ever appear here as a
 *    bound over the unseen pool.
 *  - **The composition of the unseen pool** is public: the players assembled the encounter deck themselves at setup,
 *    and "Each discard pile is open information, and may be looked at by any player at any time" (p. 16), so *which*
 *    cards remain unseen is legitimately derivable. Only their order is secret (p. 15 "Deck", p. 17 "Encounter Deck").
 *
 * **Flagged, not silently decided:** the RRG never says in so many words that the encounter deck's *contents* are open
 * information. It follows from how the deck is built plus the open discard pile, and every real player counts this
 * way, but it is a rules-adjacent judgement. `scope` exists so the claim can be weakened in one place: `"unseen"`
 * (the default) bounds over the cards nobody has seen; `"wholeSet"` bounds over every card in the assembled deck,
 * seen or not, which is looser but unimpeachable.
 *
 * **Boost abilities are never folded into a number.** A star icon marks a mandatory "Boost" ability (p. 11; p. 40
 * "Star Icon") that can do anything, and p. 11 is explicit that a star is *not* a boost icon and that damage dealt by
 * a boost ability is not damage dealt by the activation. So the bands cover icons only, and the possibility of an
 * ability is reported as counts (`mayTriggerBoostAbility`, `poolWithBoostAbility`) that name no card and compute no
 * probability.
 */

import { DEFAULT_DEPS, type EngineDeps } from "./abilities.js";
import { withActivationStatusToCome } from "./activation-status-change.js";
import type { InstanceId, FrameId, PlayerId } from "./ids.js";
import { attackKeywordsOf, keywordTotal } from "./keywords.js";
import { activationStatCeiling, amplifyIconsInPlay, boostIconsFor, modifiersFor } from "./modifiers.js";
import {
  activationStat,
  activationStatTotal,
  activeVillain,
  baseStat,
  cardOf,
  characterProfile,
  encounterDeckOf,
  getInstance,
  getPlayer,
  homeEncounterDeckId,
  isMinion,
  maxHitPoints,
  mustInstance,
  printsBoostAbility,
} from "./query.js";
import {
  attackAdditionalDamage,
  cannotBeDealtDamage,
  cannotTakeDamage,
  defendsWithoutExhausting,
  statUsedInPlaceOf,
} from "./rules.js";
import { FRIENDLY_DEFENDER_SLOT } from "./resolve/friendly-attack.js";
import { heldBoostCardsOf, villainousFriendlyCharacter } from "./resolve/villainous.js";
import {
  cardsInPlay,
  categoriesOf,
  characterIgnores,
  controllerOf,
  DEFENDER_SLOT,
  gainedBoostAbilities,
} from "./select.js";
import type { ActivationStatParts } from "./events.js";
import type { AttackKeyword } from "./spec.js";
import type { StackFrame, Vars } from "./stack.js";
import type { GameState } from "./state.js";

/** The numbers recorded on an activation's event frame ("gains overkill", "+N ATK", extra boost cards). */
export const activationVarsOf = (state: GameState, eventFrameId: FrameId | null): Vars => {
  const frame = eventFrameId ? state.stack.find((f) => f.frameId === eventFrameId) : undefined;
  return frame?.kind === "event" ? frame.vars : {};
};

export interface PlannedAttack {
  /** The enemy's ATK for this attack, `atkBonus` included — but an unmodifiable 0 if its ATK is printed "—". */
  readonly baseAtk: number;
  /**
   * `baseAtk + boostIcons`, the enemy's total ATK for this attack: "his total ATK for that attack". Not floored at 0
   * (an ATK 1 attack with "-3 ATK" totals -2, as it always has; only `damage` is floored). A "cannot exceed" cap on its
   * ATK only limits it upward, once, on the uncapped ATK with the bonus and icons added, so under a cap this need not
   * exceed `baseAtk` by the icons.
   */
  readonly totalAtk: number;
  /** The defending hero's DEF, or 0. An ally's DEF never reduces. */
  readonly defenseReduction: number;
  /** `max(0, totalAtk − defenseReduction)`. */
  readonly damage: number;
}

/**
 * RRG 1.8 "Attack (Enemy Activation)" step 4 (p. 9): the damage an attack is about to deal.
 *
 * One implementation, two callers — the resolver calls it with the real flipped boost total, the defend preview calls
 * it once per candidate total — so the two cannot drift. The two rules that surround the arithmetic live here too: a
 * dashed ATK is "an unmodifiable 0" (p. 15 "Dash (Value)"), so a "+N ATK for this attack" does not raise it; and
 * `reduction` is the defender's DEF **only** for a hero's basic defense (p. 9 step 4, p. 15) — an ally's DEF never
 * reduces, and all the damage is dealt to the ally (p. 9 step 5).
 */
export function plannedAttackDamage(
  state: GameState,
  deps: EngineDeps,
  frame: Extract<StackFrame, { kind: "enemyAttack" }>,
  override: {
    readonly boostIcons: number;
    readonly defenderInstanceId: InstanceId | null;
    readonly basicDefense: boolean;
    /** Not declared yet: a weakened or empowered card will change its DEF as it defends. */
    readonly undeclared?: boolean;
  },
): PlannedAttack | null {
  const enemy = characterProfile(state, frame.enemyInstanceId, deps);
  if (!enemy) return null;
  const vars = activationVarsOf(state, frame.eventFrameId);
  // `atkBonus` covers both a `modifyAttack` on the attack in progress and an `enemyAttack.atkBonus` the effect that
  // initiated this attack seeded onto it ("attacks with +X ATK"). Boost icons are added even to a dashed ATK
  // (FAQ "Green Goblin (#1B)", p. 59: a flip mid-attack deals 0 plus the icons).
  // A "cannot exceed" cap is applied once, to the uncapped ATK with the bonus and the boost icons added (RRG 1.8
  // "Boost", p. 11, adds the icons to the enemy's ATK value; "Cannot", p. 11). It only limits upward: neither `baseAtk`
  // (the ATK before the icons) nor `totalAtk` is floored, so with no cap both read as they did before the cap existed.
  const raw =
    (activationStat(state, frame.enemyInstanceId, "atk", deps) ?? 0) +
    (enemy.missing.includes("atk") ? 0 : (vars.atkBonus ?? 0));
  const ceiling = activationStatCeiling(state, deps, frame.enemyInstanceId, "atk");
  const baseAtk = Math.min(raw, ceiling);
  const totalAtk = Math.min(raw + override.boostIcons, ceiling);
  // "Use its ATK instead of its DEF for this attack" (The Best Defense…, `modifyAttack.defenseUsesAtk`; §3.22).
  const defenseStat = (vars.defenseUsesAtk ?? 0) > 0 ? "atk" : "def";
  const defender = override.defenderInstanceId;
  const defended =
    override.undeclared && defender !== null
      ? withActivationStatusToCome(state, deps, defender, "defense", defenseStat)
      : state;
  const defenderProfile = defender !== null ? characterProfile(defended, defender, deps) : undefined;
  const defenseReduction =
    override.basicDefense && defenderProfile?.kind === "identity" ? defenderProfile[defenseStat] : 0;
  return { baseAtk, totalAtk, defenseReduction, damage: Math.max(0, totalAtk - defenseReduction) };
}

/**
 * What `id`'s next basic defense would take off an attack: its DEF, with what a weakened or empowered card will make of
 * it as it defends. 0 for a character that is no identity, whose defense reduces nothing.
 */
export function comingDefenseOf(state: GameState, deps: EngineDeps, id: InstanceId): number {
  const profile = characterProfile(withActivationStatusToCome(state, deps, id, "defense", "def"), id, deps);
  return profile?.kind === "identity" ? profile.def : 0;
}

/**
 * What an activation's ATK or SCH (`used`: its modifiers in, no boost icons yet) was made of, or null when there is
 * nothing to tell: no modifier, or a stat that is not its base plus its modifiers (doubled, capped, stopped at 0, or
 * another stat in its place), where a sum would be wrong.
 */
export function activationStatParts(
  state: GameState,
  deps: EngineDeps,
  frame: Extract<StackFrame, { kind: "enemyAttack" | "enemyScheme" }>,
  stat: "atk" | "sch",
  used: number,
): ActivationStatParts | null {
  const enemy = frame.enemyInstanceId;
  // Another stat in its place, or one printed "—": its own modifiers are not what was read.
  if (statUsedInPlaceOf(state, deps, enemy, stat) !== undefined) return null;
  if (characterProfile(state, enemy, deps)?.missing.includes(stat)) return null;
  const base = baseStat(state, enemy, stat, deps);
  const vars = activationVarsOf(state, frame.eventFrameId);
  const bonus = (stat === "atk" ? vars.atkBonus : vars.schBonus) ?? 0;
  const modifiers = [
    ...modifiersFor(state, deps, enemy, stat)
      .filter((modifier) => !modifier.setBase && modifier.amount !== 0)
      .map(({ sourceInstanceId, amount }) => ({ sourceInstanceId, amount })),
    ...(bonus !== 0 ? [{ sourceInstanceId: null, amount: bonus }] : []),
  ];
  if (modifiers.length === 0) return null;
  const total = modifiers.reduce((sum, modifier) => sum + modifier.amount, base);
  return total === used ? { base, modifiers } : null;
}

/**
 * RRG 1.8 "Overkill" (p. 31): where excess damage carries when the character an enemy attack damaged is defeated. A
 * minion's goes to the villain. An ally's goes to its controller's identity when the ally was the attack's target or
 * its defender: "Attacks Against Allies" (p. 10), "If the attack has overkill and defeats an ally (whether that ally
 * was the attacked ally or a defending ally), any excess damage from that attack is dealt to the identity of the
 * player who controlled the defeated ally." An ally that is neither spills nothing here.
 *
 * Shared by the resolver and the defend preview, so "the rest was simply lost" is one answer, not two. `attacked`
 * overrides the stack scan for a defender that has not been declared yet — which is the whole point of a preview.
 */
export function overkillRecipient(state: GameState, targetId: InstanceId, attacked?: boolean): InstanceId | null {
  const card = cardOf(state, targetId);
  if (isMinion(state, targetId)) {
    // "To the villain" is read as the active villain. Open (docs/phase7-wave1.md §4.5): the insert's "'the villain'
    // only refers to the active villain" speaks of card effects, and overkill is a keyword.
    const active = activeVillain(state);
    return active.defeated ? null : active.instanceId;
  }
  if (card?.type !== "ally") return null;
  const inAttack =
    attacked ??
    state.stack.some(
      (frame) =>
        frame.kind === "enemyAttack" && (frame.targetInstanceId === targetId || frame.defenderInstanceId === targetId),
    );
  if (!inAttack) return null;
  const controller = controllerOf(state, targetId);
  return controller ? (getPlayer(state, controller)?.identity.instanceId ?? null) : null;
}

// ---------------------------------------------------------------------------
// The query
// ---------------------------------------------------------------------------

/** How many boost icons the facedown cards could add, bounded over the cards nobody has seen. */
export interface BoostBound {
  /** Exact, and public: every boost card for this attack has already been dealt when the prompt opens. */
  readonly facedownCount: number;
  readonly min: number;
  readonly max: number;
  /** How many cards the bound was taken over. */
  readonly poolSize: number;
  /** At least one card in the pool carries a "Boost" ability (a star icon), which no number can stand in for. */
  readonly mayTriggerBoostAbility: boolean;
  readonly poolWithBoostAbility: number;
  readonly scope: BoostScope;
}

export type BoostScope = "unseen" | "wholeSet";

/** One stretch of the boost range over which the outcome is the same. */
export interface DefendBand {
  readonly boostFrom: number;
  readonly boostTo: number;
  /** After DEF (RRG 1.8 p. 9 step 4). */
  readonly damageDealt: number;
  /** After a tough status (p. 44) and the attack's own "prevent [N|all] damage from this attack" (p. 35). */
  readonly damageTaken: number;
  readonly toughSpent: boolean;
  readonly defeated: boolean;
  /** Where the excess carries, and how much — absent (null/0) is "the rest was lost" (p. 31). */
  readonly overkillToInstanceId: InstanceId | null;
  readonly overkillAmount: number;
  /** Retaliate X back to the attacker: fixed across the range, but 0 where the defender does not survive (p. 38). */
  readonly retaliateToAttacker: number;
}

export interface DefendOptionPreview {
  /** Matches an option of the open `PendingChoice`. */
  readonly optionId: string;
  /** Null for "no defense". */
  readonly defenderInstanceId: InstanceId | null;
  readonly basicDefense: boolean;
  /** The character the attack is against once this option is declared: the defender, or the attack's own target. */
  readonly targetInstanceId: InstanceId;
  /**
   * Who takes the attack's damage: `targetInstanceId`, or the enemy an interrupt sent it to instead ("damage from that
   * attack is dealt to the chosen enemy instead of you", Psychic Misdirection; `modifyAttack.damageTo`). The bands'
   * damage, tough and defeat are this character's; retaliate stays the attacked character's.
   */
  readonly damagedInstanceId: InstanceId;
  readonly targetPlayerId: PlayerId;
  /**
   * What declaring this defender exhausts (p. 9 step 2): the defender, or nothing when a rule has it defend without
   * exhausting (`RuleSpec defendsWithoutExhausting`), in which case the defender may be exhausted already.
   */
  readonly exhausts: readonly InstanceId[];
  readonly baseAtk: number;
  readonly defenseReduction: number;
  readonly boost: BoostBound;
  /**
   * A villainous hero's basic defense (docs/phase7-wave11-scenarios.md §S3.7): the boost card of its own that this
   * defense will be given and turn up, plus any it holds for its basic powers (ruling September 10, 2026 - Ruling 3
   * (A)), their icons added to its DEF (RRG 1.8 "Villainous", p. 47). Bounded over the same unseen pool. With it the
   * bands run over the enemy's icons less these, so a band's `boostFrom`/`boostTo` can go below 0. Absent for any
   * other option.
   */
  readonly ownBoost?: BoostBound;
  readonly bands: readonly DefendBand[];
}

const hasBoostAbility = (state: GameState, deps: EngineDeps, id: InstanceId): boolean => {
  // The printed one from card data, as `select.ts` `hasBoostAbility` reads it (`printsBoostAbility`).
  if (printsBoostAbility(state, id)) return true;
  // A Boost it would gain as a boost card ("Each boost card from the Purple Man encounter set gains …", §S3.6 of
  // docs/phase7-wave11-scenarios.md), read as if it were one: the pool's cards are in a deck or still facedown.
  return gainedBoostAbilities(state, deps, id, { asBoostCard: true }).length > 0;
};

/**
 * The cards a facedown boost card could be.
 *
 * Every instance still in the enemy's own encounter deck, plus every still-unrevealed facedown card that came out of
 * that deck (the boost cards themselves, cards dealt but not yet revealed). They are all equally unknown, and the
 * boost cards were drawn from exactly that multiset — which is why reading their instance ids here is not a peek:
 * only the multiset is used, never which card is which. If the pool is smaller than the number of boost cards, the
 * discard pile is added, since that is what a reshuffle would put back (RRG 1.8 "Encounter Deck", p. 17).
 */
function unseenPool(state: GameState, enemyId: InstanceId, need: number, scope: BoostScope): readonly InstanceId[] {
  const deckId = homeEncounterDeckId(state, enemyId);
  const piles = encounterDeckOf(state, deckId);
  const fromSameDeck = (id: InstanceId): boolean => {
    const home = getInstance(state, id)?.home;
    return home?.kind === "encounterDeck" ? home.deckId === deckId : home?.kind === "activeEncounterDeck";
  };
  const facedown = (Object.keys(state.instances) as InstanceId[]).filter(
    (id) => fromSameDeck(id) && facedownOutOfDeck(state, id),
  );
  if (scope === "wholeSet") return [...piles.deck, ...piles.discard, ...facedown];
  const pool = [...piles.deck, ...facedown];
  return pool.length >= need ? pool : [...pool, ...piles.discard];
}

/** A card that is out of a deck but has never been turned over: a facedown boost card, a dealt encounter card. */
const facedownOutOfDeck = (state: GameState, id: InstanceId): boolean => {
  const instance = getInstance(state, id);
  if (!instance || instance.faceup) return false;
  const piles = Object.values(state.encounterDecks);
  return !piles.some((deck) => deck.deck.includes(id) || deck.discard.includes(id));
};

function boundOf(
  state: GameState,
  deps: EngineDeps,
  enemyId: InstanceId,
  count: number,
  scope: BoostScope,
  perCard: number,
  /** One icon per amplify icon in play, which each card gets only if it is still a boost card at the count. */
  amplify: number,
  /** The defending player: a boost card's own "you" when it is turned up (`boostIconsFor`; RRG 1.8 p. 16). */
  youId: PlayerId,
): BoostBound {
  const pool = unseenPool(state, enemyId, count, scope);
  const cards = pool.map((id) => ({
    base: boostIconsFor(state, deps, id, youId) + perCard,
    ability: hasBoostAbility(state, deps, id),
  }));
  // A card whose own Boost moves it out before the count gets no amplify (ruling December 4, 2026 - Ruling 4; the
  // owner's call of 2026-12-17, #1535): a Ninja card shuffled into the Ninja deck or given to Elektra. Which Boost
  // does that is not known before it resolves, so a card with a Boost counts amplify toward the top of the range only.
  const low = cards.map((c) => c.base + (c.ability ? 0 : amplify)).sort((a, b) => a - b);
  const high = cards.map((c) => c.base + amplify).sort((a, b) => a - b);
  const take = Math.min(count, cards.length);
  const min = low.slice(0, take).reduce((total, value) => total + value, 0);
  const max = high.slice(high.length - take).reduce((total, value) => total + value, 0);
  const withAbility = cards.filter((c) => c.ability).length;
  return {
    facedownCount: count,
    min,
    max,
    poolSize: pool.length,
    mayTriggerBoostAbility: count > 0 && withAbility > 0,
    poolWithBoostAbility: withAbility,
    scope,
  };
}

/**
 * The most boost icons an attack by `enemyId` on `youId` not begun yet could count: its facedown boost cards, and `dealt`
 * more it will be given, bounded over the same unseen pool as the preview (never which card is where).
 */
export function mostBoostIcons(
  state: GameState,
  deps: EngineDeps,
  enemyId: InstanceId,
  dealt: number,
  youId: PlayerId,
): number {
  const held = getInstance(state, enemyId)?.boostCards.filter((id) => !getInstance(state, id)?.faceup).length ?? 0;
  const count = held + dealt;
  return count === 0
    ? 0
    : boundOf(state, deps, enemyId, count, "unseen", 0, amplifyIconsInPlay(state, deps), youId).max;
}

/**
 * The defender's own boost cards: its villainous card and those it holds for its basic powers (`heldBoostCardsOf`,
 * ruling September 10, 2026 - Ruling 3 (A)), `count` cards off the same unseen pool, which already holds the held ones
 * (they are facedown out of the deck). Each gains one icon per amplify icon in play (MC60 p. 4's updated Amplify text
 * over RRG 1.8 p. 7, the owner's decision of 2026-11-14; `resolve/villainous.ts`) but not the enemy activation's "+N
 * boost icons each".
 */
const ownCardBound = (
  state: GameState,
  deps: EngineDeps,
  enemyId: InstanceId,
  count: number,
  scope: BoostScope,
  youId: PlayerId,
): BoostBound => boundOf(state, deps, enemyId, count, scope, 0, amplifyIconsInPlay(state, deps), youId);

interface Outcome {
  readonly damageDealt: number;
  readonly damageTaken: number;
  readonly toughSpent: boolean;
  readonly defeated: boolean;
  readonly overkillToInstanceId: InstanceId | null;
  readonly overkillAmount: number;
  readonly retaliateToAttacker: number;
}

const sameOutcome = (a: Outcome, b: Outcome): boolean =>
  a.damageDealt === b.damageDealt &&
  a.damageTaken === b.damageTaken &&
  a.toughSpent === b.toughSpent &&
  a.defeated === b.defeated &&
  a.overkillToInstanceId === b.overkillToInstanceId &&
  a.overkillAmount === b.overkillAmount &&
  a.retaliateToAttacker === b.retaliateToAttacker;

/**
 * Whether this attack carries overkill, read the way the attack's damage step reads it (`attackKeywordsOf`): the enemy
 * has the keyword, something granted it to this attack in progress ("that attack gains overkill" records `overkill`
 * on the activation's event frame), or a constant rule grants it to the attack ("Each enemy attack gains overkill").
 */
const attackHasOverkill = (
  state: GameState,
  deps: EngineDeps,
  frame: Extract<StackFrame, { kind: "enemyAttack" }>,
): boolean =>
  attackKeywordsOf(state, deps, {
    attackerInstanceId: frame.enemyInstanceId,
    vars: activationVarsOf(state, frame.eventFrameId),
  }).includes("overkill");

/**
 * Reports, for one option, what `boostIcons` more icons would do — including where the outcome *changes kind*, which
 * is what the bands exist to say ("5–7 damage, and at 6 or more the ally is defeated").
 */
function outcomeAt(
  state: GameState,
  deps: EngineDeps,
  frame: Extract<StackFrame, { kind: "enemyAttack" }>,
  option: {
    readonly targetInstanceId: InstanceId;
    readonly defenderInstanceId: InstanceId | null;
    readonly basicDefense: boolean;
    /** Set when the damage goes to this enemy instead of the target (`modifyAttack.damageTo`). */
    readonly damageTo: InstanceId | null;
  },
  boostIcons: number,
  overkill: boolean,
  /** The attack's keywords against this option's attacked character. */
  keywords: readonly AttackKeyword[],
): Outcome {
  const planned = plannedAttackDamage(state, deps, frame, {
    boostIcons,
    defenderInstanceId: option.defenderInstanceId,
    basicDefense: option.basicDefense,
    undeclared: true,
  });
  // Psychic Misdirection: the attack's damage, DEF already taken off it (RRG 1.8 "Attack (Enemy Activation)" step 4,
  // p. 8; "Defend, Defense", p. 15), is dealt to the chosen enemy, which is not attacked: its tough status card absorbs
  // it, but no overkill or "prevent N damage from this attack" applies to it (§4.1 Q18; `dealDamage` `notAttacked`).
  const redirected = option.damageTo !== null;
  const damagedId = option.damageTo ?? option.targetInstanceId;
  // "Cannot be dealt damage" and "cannot take damage" ("While Shadowcat is defending, she cannot take damage"), asked as the
  // damage step asks them (`resolve/event.ts`). "Cannot" is absolute (RRG 1.8 p. 11): the second stops the damage ahead of
  // a tough status card, which stays.
  const attack = { attackerInstanceId: frame.enemyInstanceId, cardInstanceId: null, keywords };
  const sources = [frame.enemyInstanceId];
  const damageDealt = cannotBeDealtDamage(state, deps, damagedId, sources, attack) ? 0 : (planned?.damage ?? 0);
  const blocked = cannotTakeDamage(state, deps, damagedId, sources, attack);
  const target = getInstance(state, damagedId);
  const maxHp = maxHitPoints(state, damagedId, deps) ?? 0;
  const already = target?.damage ?? 0;

  // RRG 1.8 "Tough" (p. 44): the damage is prevented and the status card is discarded — except that a hero making a
  // basic defense reduces by DEF first and *keeps* the tough if the result is 0 (p. 9 step 5), which the resolver
  // gets right by returning before any of this when the amount is 0 or less.
  // The attack's own prevention, in the order `applyDamage` (resolve/event.ts) applies it: "prevent all damage from
  // this attack" comes before tough, so the status card stays; "prevent N damage from this attack" (Magic Barrier,
  // Brazen Defense; `modifyAttack.preventDamage`) comes after it, so a tough card that took the damage leaves the
  // budget unspent. Prevented damage is dealt but not taken (RRG 1.8 "Prevent", p. 35). Piercing discards the attacked
  // character's tough cards before any damage is dealt (RRG 1.8 "Piercing", p. 32), so they absorb none of it.
  const vars = activationVarsOf(state, frame.eventFrameId);
  const preventsAll = (vars.preventAllDamage ?? 0) > 0;
  const preventBudget = redirected ? 0 : Math.max(0, (vars.preventDamage ?? 0) - (vars.preventDamageUsed ?? 0));
  // A chosen enemy that has left play takes nothing: the damage is replaced all the same (`resolve/enemy-activation.ts`).
  const gone = redirected && !cardsInPlay(state).includes(damagedId);
  const pierces = !redirected && keywords.includes("piercing");
  const hasTough = !blocked && !preventsAll && !pierces && (target?.statuses.tough ?? 0) > 0;
  const damageTaken =
    gone || blocked || damageDealt <= 0 || hasTough || preventsAll ? 0 : Math.max(0, damageDealt - preventBudget);
  const toughSpent = !gone && damageDealt > 0 && hasTough;

  const defeated = damageTaken > 0 && already + damageTaken >= maxHp;
  const excess = overkill && !redirected && defeated ? already + damageTaken - maxHp : 0;
  // The defender has not been declared yet, so the preview says who it would be rather than reading the frame: every
  // option's target is the defender or the character the attack is against, and either one spills (p. 10).
  const recipient = excess > 0 ? overkillRecipient(state, damagedId, true) : null;

  // RRG 1.8 "Retaliate X" (p. 38): a forced response after the character is attacked, so the character must still be
  // in play once the attack resolves; and "Ranged" (p. 37) — an attack with ranged ignores retaliate entirely.
  // An attacker that ignores retaliate against this character takes none either (docs/phase7-wave7.md §3.30).
  const ignored = characterIgnores(state, deps, frame.enemyInstanceId, "retaliate", false, option.targetInstanceId);
  const retaliate =
    keywords.includes("ranged") || (defeated && !redirected) || ignored
      ? 0
      : keywordTotal(state, option.targetInstanceId, "retaliate", deps);

  return {
    damageDealt,
    damageTaken,
    toughSpent,
    defeated,
    overkillToInstanceId: recipient,
    overkillAmount: recipient ? excess : 0,
    retaliateToAttacker: retaliate,
  };
}

/**
 * The attack the defend prompt of frame `promptFrameId` asks about, read from the frame that asks: an enemy's procedure, or
 * the event of a friendly character's attack.
 */
export function attackFramesOf(
  state: GameState,
  promptFrameId: FrameId | null | undefined,
): {
  readonly procedure: Extract<StackFrame, { kind: "enemyAttack" }> | null;
  readonly event: Extract<StackFrame, { kind: "event" }> | null;
} {
  const asked = state.stack.find((frame) => frame.frameId === promptFrameId);
  if (asked?.kind === "enemyAttack") {
    const event = state.stack.find((frame) => frame.frameId === asked.eventFrameId);
    return { procedure: asked, event: event?.kind === "event" ? event : null };
  }
  return { procedure: null, event: asked?.kind === "event" && asked.event.kind === "attack" ? asked : null };
}

/**
 * The table once an option of the open defend prompt is taken, as `setDefender` and the declare step leave it: the
 * defender recorded on the attack and exhausted, or the attack recorded as undefended. The defender's controller is then
 * the attack's target player (RRG 1.8 "Attack (Enemy Activation)" step 2, p. 9), the "you" a constant ability reads while
 * the attack resolves ("Defend, Defense", p. 16), and rules about the defending character are live. The preview's numbers
 * and the windows ahead (`defense-windows.ts`) both read it.
 */
export function afterDeclaring(
  state: GameState,
  option: Pick<DefendOptionPreview, "defenderInstanceId" | "basicDefense" | "targetPlayerId" | "exhausts">,
): GameState {
  const { procedure, event } = attackFramesOf(state, state.pendingChoice?.frameId);
  const defender = option.defenderInstanceId;
  // A "(defense)" ability may have made a character the defender already: "No defense" leaves the attack defended.
  const undefended = defender === null && (procedure?.defenderInstanceId ?? null) === null;
  const exhausted = Object.fromEntries(
    option.exhausts.flatMap((id) => {
      const instance = getInstance(state, id);
      return instance ? [[id, { ...instance, exhausted: true }]] : [];
    }),
  );
  return {
    ...state,
    // The prompt has been answered.
    pendingChoice: null,
    instances: { ...state.instances, ...exhausted },
    stack: state.stack.map((frame): StackFrame => {
      if (frame === procedure)
        return defender === null
          ? frame
          : {
              ...procedure,
              defenderInstanceId: defender,
              targetInstanceId: defender,
              targetPlayerId: option.targetPlayerId,
              basicDefense: option.basicDefense,
            };
      if (frame !== event) return frame;
      if (defender === null) return undefended ? { ...event, vars: { ...event.vars, undefended: 1 } } : event;
      return {
        ...event,
        ...(event.event.kind === "enemyAttack"
          ? { event: { ...event.event, targetInstanceId: defender, targetPlayerId: option.targetPlayerId } }
          : {}),
        vars: { ...event.vars, undefended: 0 },
        slots: { ...event.slots, [procedure ? DEFENDER_SLOT : FRIENDLY_DEFENDER_SLOT]: [defender] },
      };
    }),
  };
}

/**
 * The open defend prompt's options, each with what it would cost. Null unless a `declareDefender` choice is open.
 *
 * The attack itself is read off the frame `PendingChoice.frameId` names — the procedure requests the choice with its
 * own frame id, so there is no need for a second record of which attack is being defended.
 */
export function defendPreview(
  state: GameState,
  deps: EngineDeps = DEFAULT_DEPS,
  opts: { readonly scope?: BoostScope } = {},
): readonly DefendOptionPreview[] | null {
  const choice = state.pendingChoice;
  if (!choice || choice.prompt.kind !== "declareDefender") return null;
  const frame = state.stack.find((f) => f.frameId === choice.frameId);
  if (frame?.kind === "event" && frame.event.kind === "attack" && frame.event.attackedPlayerId !== undefined)
    return friendlyDefendPreview(state, deps, choice, frame, opts.scope ?? "unseen");
  if (frame?.kind !== "enemyAttack") return null;

  const scope = opts.scope ?? "unseen";
  const inPlay = cardsInPlay(state);
  const facedownCount = mustInstance(state, frame.enemyInstanceId).boostCards.filter(
    (id) => getInstance(state, id)?.faceup !== true,
  ).length;
  // "Each boost card turned faceup during that activation gets +N boost icons" (§4.1 Q66) is known now, so it is
  // folded into every card of the pool. So is one icon per amplify icon in play (RRG 1.8 "Amplify Icon", p. 7) for a
  // card that is still a boost card at the count (`enemy-activation.ts`, `boundOf`).
  const perCard = activationVarsOf(state, frame.eventFrameId).boostIconsEach ?? 0;
  const amplify = amplifyIconsInPlay(state, deps);
  // A boost card's "you", and a constant's while the attack resolves, is the defending player (RRG 1.8 "Defend,
  // Defense", p. 16), so both are read per option, as they will be once that option's defender is declared.
  const boostBounds = new Map<PlayerId, BoostBound>();
  const boundFor = (youId: PlayerId): BoostBound => {
    const known = boostBounds.get(youId);
    if (known) return known;
    const bound = boundOf(state, deps, frame.enemyInstanceId, facedownCount, scope, perCard, amplify, youId);
    boostBounds.set(youId, bound);
    return bound;
  };
  const overkill = attackHasOverkill(state, deps, frame);
  // Read per option as the attack's damage step reads it, against that option's attacked character: a grant ("it
  // gains ranged"), a loss by the attacker ("his attacks lose ranged", wave 11 §S7 E19) and a loss against the
  // character ("attacks against them lose ranged", wave 10 §3.18) all count.
  const vars = activationVarsOf(state, frame.eventFrameId);
  // "Damage from that attack is dealt to the chosen enemy instead of you", recorded by an interrupt to this attack
  // while it was being initiated; the damage step deals it to nobody if that enemy has left play since.
  const eventFrame = frame.eventFrameId ? state.stack.find((f) => f.frameId === frame.eventFrameId) : undefined;
  const damageTo = (eventFrame?.kind === "event" ? eventFrame.slots.damageTo?.[0] : undefined) ?? null;
  const keywordsAgainst = (targetInstanceId: InstanceId): readonly AttackKeyword[] =>
    attackKeywordsOf(state, deps, { attackerInstanceId: frame.enemyInstanceId, vars, targetInstanceId });

  return choice.options.map((option) => {
    const defenderInstanceId =
      option.ref.kind === "card" && inPlay.includes(option.ref.instanceId) ? option.ref.instanceId : null;
    // Declaring a defender through this prompt is always a basic defense (p. 9 step 2); "no defense" leaves the
    // attack's existing target where it is.
    const basicDefense = defenderInstanceId !== null;
    const targetInstanceId = defenderInstanceId ?? frame.targetInstanceId;
    const targetPlayerId =
      (defenderInstanceId ? controllerOf(state, defenderInstanceId) : null) ?? frame.targetPlayerId;
    const shape = { targetInstanceId, defenderInstanceId, basicDefense, damageTo };
    const boost = boundFor(targetPlayerId);
    // Nothing under "does not exhaust to defend" (`RuleSpec defendsWithoutExhausting`, docs/phase7-wave9.md §3.47).
    const exhausts =
      defenderInstanceId && !defendsWithoutExhausting(state, deps, defenderInstanceId) ? [defenderInstanceId] : [];
    const defended = afterDeclaring(state, { defenderInstanceId, basicDefense, targetPlayerId, exhausts });
    const planned = plannedAttackDamage(defended, deps, frame, {
      boostIcons: 0,
      defenderInstanceId,
      basicDefense,
      undeclared: true,
    });

    const keywords = keywordsAgainst(targetInstanceId);
    // A defending hero's own boost cards, resolved in step 3 with the enemy's (`startDefenderBoost`): the one a
    // villainous hero is given, and those it holds for its basic powers. Their icons add to its DEF, so they come off
    // the enemy's icons here.
    const ownCount =
      defenderInstanceId !== null && categoriesOf(state, defenderInstanceId).includes("hero")
        ? (villainousFriendlyCharacter(state, deps, defenderInstanceId) ? 1 : 0) +
          heldBoostCardsOf(state, defenderInstanceId).length
        : 0;
    const ownBoost =
      ownCount > 0 ? ownCardBound(state, deps, frame.enemyInstanceId, ownCount, scope, targetPlayerId) : null;
    const bands: DefendBand[] = [];
    for (let icons = boost.min - (ownBoost?.max ?? 0); icons <= boost.max - (ownBoost?.min ?? 0); icons++) {
      const outcome = outcomeAt(defended, deps, frame, shape, icons, overkill, keywords);
      const last = bands[bands.length - 1];
      if (last && sameOutcome(last, outcome)) bands[bands.length - 1] = { ...last, boostTo: icons };
      else bands.push({ boostFrom: icons, boostTo: icons, ...outcome });
    }

    return {
      optionId: option.optionId,
      defenderInstanceId,
      basicDefense,
      targetInstanceId,
      damagedInstanceId: damageTo ?? targetInstanceId,
      targetPlayerId,
      exhausts,
      baseAtk: planned?.baseAtk ?? 0,
      defenseReduction: planned?.defenseReduction ?? 0,
      boost,
      ...(ownBoost ? { ownBoost } : {}),
      bands,
    };
  });
}

/**
 * The defend prompt of a friendly character's attack (Old Rivals; `resolve/friendly-attack.ts`), asked as its event
 * frame applies (`frame`): no boost card (one band at 0 icons). The damage is read as `applyPlayerAttack`
 * (`resolve/event.ts`) will deal it: the attacker's ATK with this attack's `atkBonus`, plus its `extraDamage` and the
 * standing extra damage against that option's target (`attackExtraDamageAgainst`), less a defending hero's DEF, dealt
 * to the defender or the attacked identity. A tough status card prevents it. The attacker defending her own attack also
 * takes her consequential damage after it (RRG 1.8 FAQ "Old Rivals (#31)", p. 62: "allies always take consequential
 * damage after they attack"), read off the consequential damage already pushed beneath the attack. Overkill and
 * retaliate are not previewed.
 */
function friendlyDefendPreview(
  state: GameState,
  deps: EngineDeps,
  choice: NonNullable<GameState["pendingChoice"]>,
  frame: Extract<StackFrame, { kind: "event" }>,
  scope: BoostScope,
): readonly DefendOptionPreview[] | null {
  if (choice.prompt.kind !== "declareDefender") return null;
  const { enemyInstanceId: attackerId, targetPlayerId, targetCharacterInstanceId } = choice.prompt.attack;
  const attacker = characterProfile(state, attackerId, deps);
  if (!attacker) return null;
  const inPlay = cardsInPlay(state);
  const boost: BoostBound = {
    facedownCount: 0,
    min: 0,
    max: 0,
    poolSize: 0,
    mayTriggerBoostAbility: false,
    poolWithBoostAbility: 0,
    scope,
  };
  // An ATK modifier, so not counted for an attacker using another stat in place of its ATK (as `applyPlayerAttack`).
  const atkBonus = statUsedInPlaceOf(state, deps, attackerId, "atk") === undefined ? (frame.vars.atkBonus ?? 0) : 0;
  const atk = activationStatTotal(state, deps, attackerId, "atk", atkBonus) ?? 0;
  // The attacker's consequential damage, pushed beneath its attack (`pushConsequentialDamage`), if it takes any.
  const consequential = state.stack.reduce(
    (total, f) =>
      f.kind === "event" &&
      f.event.kind === "dealDamage" &&
      f.event.consequential === true &&
      f.event.targetInstanceId === attackerId
        ? total + f.event.amount
        : total,
    0,
  );
  return choice.options.map((option) => {
    const defenderInstanceId =
      option.ref.kind === "card" && inPlay.includes(option.ref.instanceId) ? option.ref.instanceId : null;
    const targetInstanceId = defenderInstanceId ?? targetCharacterInstanceId;
    const defenseReduction = defenderInstanceId ? comingDefenseOf(state, deps, defenderInstanceId) : 0;
    const extra = attackAdditionalDamage(state, deps, attackerId, targetInstanceId, frame.vars);
    const defendingPlayerId = (defenderInstanceId ? controllerOf(state, defenderInstanceId) : null) ?? targetPlayerId;
    const exhausts =
      defenderInstanceId && !defendsWithoutExhausting(state, deps, defenderInstanceId) ? [defenderInstanceId] : [];
    const declared = afterDeclaring(state, {
      defenderInstanceId,
      basicDefense: defenderInstanceId !== null,
      targetPlayerId: defendingPlayerId,
      exhausts,
    });
    const keywords = attackKeywordsOf(state, deps, {
      attackerInstanceId: attackerId,
      targetInstanceId,
      vars: frame.vars,
      ...(frame.event.kind === "attack"
        ? { basic: frame.event.basic === true, keywords: frame.event.keywords ?? [] }
        : {}),
    });
    const attack = { attackerInstanceId: attackerId, cardInstanceId: null, keywords };
    const damageDealt = cannotBeDealtDamage(declared, deps, targetInstanceId, [attackerId], attack)
      ? 0
      : Math.max(0, atk + extra - defenseReduction);
    const blocked = cannotTakeDamage(declared, deps, targetInstanceId, [attackerId], attack);
    const target = getInstance(state, targetInstanceId);
    // Piercing discards them before the attack deals its damage (RRG 1.8 "Piercing", p. 32).
    const pierced = damageDealt > 0 && keywords.includes("piercing");
    const hasTough = !pierced && (target?.statuses.tough ?? 0) > 0;
    const attackUsesTough = !blocked && damageDealt > 0 && hasTough;
    // Her consequential damage, when she is the one damaged: a tough card the attack did not use stops it instead.
    const ownConsequential = targetInstanceId === attackerId ? consequential : 0;
    const consequentialUsesTough = ownConsequential > 0 && hasTough && !attackUsesTough;
    const damageTaken =
      (blocked || attackUsesTough ? 0 : damageDealt) + (consequentialUsesTough ? 0 : ownConsequential);
    const maxHp = maxHitPoints(state, targetInstanceId, deps);
    const defeated = damageTaken > 0 && maxHp !== undefined && (target?.damage ?? 0) + damageTaken >= maxHp;
    return {
      optionId: option.optionId,
      defenderInstanceId,
      basicDefense: defenderInstanceId !== null,
      targetInstanceId,
      damagedInstanceId: targetInstanceId,
      targetPlayerId: defendingPlayerId,
      exhausts,
      baseAtk: atk,
      defenseReduction,
      boost,
      bands: [
        {
          boostFrom: 0,
          boostTo: 0,
          damageDealt,
          damageTaken,
          toughSpent: attackUsesTough || consequentialUsesTough,
          defeated,
          overkillToInstanceId: null,
          overkillAmount: 0,
          retaliateToAttacker: 0,
        },
      ],
    };
  });
}
