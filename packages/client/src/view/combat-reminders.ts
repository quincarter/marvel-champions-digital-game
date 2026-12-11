/**
 * Reminders the combat prompts add before a player commits (issue #1424), all presentation:
 *
 * 1. Defense windows on the "You defend" option: the player's own interrupts and responses to their hero defending,
 *    each with the first paragraph of the card's text, so a window is not forgotten.
 * 2. "Backflip in hand" on the "No defense" option: an event in hand whose interrupt prevents the damage of an attack.
 * 3. A Retaliate warning on an ally's attack target (`retaliateWarningOf`): what the enemy's Retaliate does to the
 *    ally.
 * 4. "Being attacked: 3 damage, defeated" on the enemy a "when you attack" interrupt's target pick is about
 *    (`attackedEnemyNotesOf`).
 *
 * Nothing here decides what is offered or legal. Which abilities answer a defense is read from each ability's own
 * trigger pattern (the same `EventPattern` the engine matches, tested with the engine's `matchesQuery`), never a card
 * id; the Retaliate and attacked-enemy numbers are read off the engine's own `preview()` of the command, so tough,
 * prevention, overkill and keyword rules all count as they will.
 */
import {
  activeAbilityRefs,
  cardOf,
  cardsInPlay,
  controllerOf,
  getPlayer,
  keywordTotal,
  limitReached,
  matchesQuery,
  playerAttackInProgress,
  preview,
  remainingHitPoints,
  type AbilityDefinition,
  type EffectContext,
  type EngineDeps,
  type EventPattern,
  type GameEvent,
  type GameState,
  type InstanceId,
  type OutcomePreview,
  type PendingChoice,
  type PlayerId,
} from "@mc/engine";
import { t } from "../i18n/translate.js";
import type { OptionPrevention } from "./choice-prevention.js";
import { sourceCardPanelFor } from "./choice-source-panel.js";
import { cardName } from "./names.js";

/** Whether `visit` returns true for any object node of an ability's effect tree. */
function someNode(node: unknown, visit: (node: Record<string, unknown>) => boolean): boolean {
  if (Array.isArray(node)) return node.some((child) => someNode(child, visit));
  if (typeof node !== "object" || node === null) return false;
  const record = node as Record<string, unknown>;
  return visit(record) || Object.values(record).some((child) => someNode(child, visit));
}

/** The kinds of event a pattern answers. */
const kindsOf = (pattern: EventPattern): readonly string[] =>
  typeof pattern.on === "string" ? [pattern.on] : pattern.on;

/** The pattern's own `targetIs` / `subjectIs`, when it names one, must be the player's identity: "you", not an ally. */
function namesIdentity(
  state: GameState,
  deps: EngineDeps,
  pattern: EventPattern,
  selfId: InstanceId,
  playerId: PlayerId,
): boolean {
  const identityId = getPlayer(state, playerId)?.identity.instanceId;
  if (!identityId) return false;
  const context: EffectContext = { selfInstanceId: selfId, controllerId: playerId, event: null, bindings: {}, deps };
  for (const query of [pattern.targetIs, pattern.subjectIs]) {
    if (query && !matchesQuery(state, identityId, query, context)) return false;
  }
  return true;
}

/** An ability's trigger when it is an interrupt or a response the player may be offered, else null. */
function windowTriggerOf(definition: AbilityDefinition | undefined) {
  const trigger = definition?.trigger;
  return trigger?.kind === "interrupt" || trigger?.kind === "response" ? trigger : null;
}

/**
 * The player's cards that can answer a window: events in hand (their play ability) and everything in play they control.
 */
function answeringCardsOf(state: GameState, playerId: PlayerId): readonly { id: InstanceId; zone: "hand" | "play" }[] {
  const player = getPlayer(state, playerId);
  if (!player) return [];
  const hand = player.hand
    .filter((id) => cardOf(state, id)?.type === "event")
    .map((id) => ({ id, zone: "hand" as const }));
  const play = [player.identity.instanceId, ...cardsInPlay(state)]
    .filter((id, index, all) => all.indexOf(id) === index && controllerOf(state, id) === playerId)
    .map((id) => ({ id, zone: "play" as const }));
  return [...hand, ...play];
}

/** Form-limited abilities ("Hero Interrupt") answer only in that form of the identity. */
const formAllows = (state: GameState, playerId: PlayerId, form: string | undefined): boolean =>
  form === undefined || getPlayer(state, playerId)?.identity.form === form;

/** The first paragraph of the card's text, the ability's own when the card has several, without its reminder text. */
function oneLineOf(state: GameState, deps: EngineDeps, viewerId: PlayerId, id: InstanceId, abilityId: string): string {
  const panel = sourceCardPanelFor(state, id, viewerId, deps, null, abilityId as never);
  const first = panel.rulesText.split(/\n+/)[0] ?? "";
  const plain = first
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > 150 ? `${plain.slice(0, 147).trimEnd()}…` : plain;
}

export interface DefenseReminder {
  readonly instanceId: InstanceId;
  readonly name: string;
  /** "Interrupt" or "Response", as the card prints it. */
  readonly timing: "interrupt" | "response";
  readonly zone: "hand" | "play";
  /** What it does, one line of the card's own text. */
  readonly line: string;
}

/**
 * The player's interrupts and responses to their hero defending ("When/After you defend ..."): an ability whose trigger
 * is on a `defended` event naming their identity. The engine opens those windows as the defense is declared (interrupt)
 * and when the attack ends (response), so this is what the player is about to be asked about, in hand order then play
 * order.
 */
export function defenseRemindersOf(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  viewerId: PlayerId,
): readonly DefenseReminder[] {
  const found: DefenseReminder[] = [];
  for (const { id, zone } of answeringCardsOf(state, playerId)) {
    for (const ref of activeAbilityRefs(state, id, deps)) {
      const definition = deps.abilities[ref.id];
      const trigger = windowTriggerOf(definition);
      if (!trigger || !kindsOf(trigger.on).includes("defended")) continue;
      // A limit already used this period (a once-per-round response) is not an answer the player has left.
      const limit = definition?.limit;
      if (definition && limit && (limit.per === undefined || limit.per === "player")) {
        if (limitReached(state, id, ref.id, definition, null, playerId)) continue;
      }
      if (!formAllows(state, playerId, trigger.form) || !namesIdentity(state, deps, trigger.on, id, playerId)) continue;
      found.push({
        instanceId: id,
        name: cardName(state, id),
        timing: trigger.kind,
        zone,
        line: oneLineOf(state, deps, viewerId, id, ref.id),
      });
    }
  }
  return found;
}

/** "Brazen Defense — Interrupt: When ...": one reminder as a line of the defend option. */
export const defenseReminderLine = (reminder: DefenseReminder): string =>
  reminder.line ? `${reminder.name}: ${reminder.line}` : reminder.name;

/**
 * Whether an ability is an interrupt the player may use to stop an attack's damage to their identity: an optional
 * interrupt on the damage of an attack (or on the attack itself) whose effects prevent damage or set the attack's
 * damage to be prevented (`preventDamage`, `modifyAttack.preventAllDamage` / `preventDamage`).
 */
function preventsAttackDamage(
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  playerId: PlayerId,
  ref: { id: string },
): boolean {
  const definition = deps.abilities[ref.id as never];
  const trigger = definition?.trigger;
  if (trigger?.kind !== "interrupt" || trigger.forced) return false;
  const kinds = kindsOf(trigger.on);
  const hears =
    (kinds.includes("dealDamage") && trigger.on.fromAttack === true) ||
    kinds.includes("enemyAttack") ||
    kinds.includes("enemyAttackDamageStep");
  if (!hears || !formAllows(state, playerId, trigger.form) || !namesIdentity(state, deps, trigger.on, id, playerId))
    return false;
  return someNode(
    definition?.effects,
    (node) =>
      node.kind === "preventDamage" ||
      (node.kind === "modifyAttack" && (node.preventAllDamage === true || node.preventDamage !== undefined)),
  );
}

/** The names of the events in the player's hand that can prevent an attack's damage to them, once each. */
export function attackSaversInHand(state: GameState, deps: EngineDeps, playerId: PlayerId): readonly string[] {
  const names: string[] = [];
  for (const { id, zone } of answeringCardsOf(state, playerId)) {
    if (zone !== "hand") continue;
    if (!activeAbilityRefs(state, id, deps).some((ref) => preventsAttackDamage(state, deps, id, playerId, ref)))
      continue;
    const name = cardName(state, id);
    if (!names.includes(name)) names.push(name);
  }
  return names;
}

/** "Backflip in hand" for the "No defense" option, or null with nothing in hand that stops the damage. */
export function attackSaverTagOf(state: GameState, deps: EngineDeps, playerId: PlayerId): string | null {
  const names = attackSaversInHand(state, deps, playerId);
  return names.length > 0 ? t("combat.inHand", { cards: names.join(", ") }) : null;
}

export interface RetaliateWarning {
  /** The enemy's Retaliate X. */
  readonly retaliate: number;
  /** What the attacker takes from it (before the preview said otherwise, X). */
  readonly damage: number;
  /**
   * The ally is defeated by the attack as the preview ran it: by this damage, with the consequential damage its attack
   * deals it.
   */
  readonly defeated: boolean;
  /** "Retaliate 1: Hawkeye takes 1 damage", with "and is defeated" when it is. */
  readonly text: string;
}

const defeatedIn = (events: readonly GameEvent[], id: InstanceId): boolean =>
  events.some((event) => event.type === "characterDefeated" && event.instanceId === id);

/**
 * What an enemy's Retaliate does to the ally attacking it, read from the engine's preview of that very attack: the
 * retaliate damage the preview dealt to the ally (less what a tough status card or a prevention stopped), and whether
 * it defeats the ally. A preview that stopped before the retaliate (a window or a hidden card ahead) says nothing of
 * it, so the keyword's value is the damage then, while the enemy is not defeated by the attack; ranged and other
 * attacks that ignore it show in the preview where it was run. Null for an attacker that is not an ally, an enemy with
 * no Retaliate, and an attack that takes the enemy out first or lets the ally take nothing.
 */
export function retaliateWarningOf(
  state: GameState,
  deps: EngineDeps,
  attackerId: InstanceId,
  targetId: InstanceId,
  result: OutcomePreview,
): RetaliateWarning | null {
  if (cardOf(state, attackerId)?.type !== "ally") return null;
  const retaliate = keywordTotal(state, targetId, "retaliate", deps);
  if (retaliate <= 0 || defeatedIn(result.events, targetId)) return null;
  const hits = result.events.filter(
    (event) => event.type === "damageDealt" && event.retaliate === true && event.targetInstanceId === attackerId,
  );
  // `damageDealt.amount` is the damage taken, already after tough and every prevention (the engine emits
  // `damagePrevented` beside it as the report of what was stopped): never subtract the prevention a second time.
  let damage = hits.reduce((sum, event) => sum + (event.type === "damageDealt" ? event.amount : 0), 0);
  let defeated = defeatedIn(result.events, attackerId);
  if (hits.length === 0) {
    // The whole attack ran and the enemy did not retaliate (ranged, or it ignores Retaliate): nothing to warn of.
    if (result.stop.kind === "complete" || result.stop.kind === "rejected") return null;
    damage = retaliate;
    const left = remainingHitPoints(state, attackerId, deps);
    defeated = left !== undefined && left <= damage;
  }
  if (damage <= 0) return null;
  const name = cardName(state, attackerId);
  const params = { n: retaliate, name, damage };
  return {
    retaliate,
    damage,
    defeated,
    text: t(defeated ? "combat.retaliateDefeats" : "combat.retaliateHits", params),
  };
}

/**
 * What the pending attack does to the enemy it is against, read from the preview of one pick of the open choice.
 * `damage` is what the enemy takes: `damageDealt.amount` is already after tough and every prevention, so it is used as
 * it is. `prevented` is what `damagePrevented` reports stopped, and `allPrevented` is a hit that landed for nothing.
 */
function attackOutcomeOn(events: readonly GameEvent[], counters: OutcomePreview["counters"], enemyId: InstanceId) {
  let damage = 0;
  let prevented = 0;
  for (const event of events) {
    if (event.type === "damageDealt" && event.targetInstanceId === enemyId && event.retaliate !== true)
      damage += event.amount;
    if (event.type === "damagePrevented" && event.targetInstanceId === enemyId) prevented += event.amount;
  }
  const counter = counters.find((entry) => entry.instanceId === enemyId);
  const hitPoints = counter?.before.remainingHitPoints ?? null;
  const defeated =
    events.some(
      (event) =>
        (event.type === "characterDefeated" && event.instanceId === enemyId) ||
        (event.type === "villainStageAdvanced" && event.instanceId === enemyId),
    ) ||
    (hitPoints !== null && damage > 0 && damage >= hitPoints);
  return {
    damage,
    prevented,
    allPrevented: damage === 0 && prevented > 0,
    defeated,
    touched: damage > 0 || prevented > 0,
  };
}

/**
 * The enemy a pending basic or "(attack)" attack is against, marked on a "when you attack" interrupt's target pick
 * (S.H.I.E.L.D. Sidearm's 1 damage to any enemy): "Being attacked: 3 damage, defeated". The pick may name the attacked
 * enemy, and an interrupt resolves before the attack (RRG 1.8 "Interrupt", p. 25), so the player decides knowing what
 * the attack is about to do to it. The amount is the engine's, from a preview that picks another enemy (so the
 * interrupt's own damage is not counted); with no other enemy to pick, the mark says only that it is being attacked.
 */
export function attackedEnemyNotesOf(
  state: GameState,
  choice: PendingChoice,
  deps: EngineDeps,
): ReadonlyMap<string, OptionPrevention> {
  const notes = new Map<string, OptionPrevention>();
  if (choice.prompt.kind !== "chooseTarget" || state.pendingChoice?.choiceId !== choice.choiceId) return notes;
  const attack = playerAttackInProgress(state.stack);
  const attacked = attack?.event.targetInstanceId ?? null;
  if (!attack || !attacked) return notes;
  const cardOptions = choice.options.filter((option) => option.ref.kind === "card");
  const mine = cardOptions.find((option) => option.ref.kind === "card" && option.ref.instanceId === attacked);
  if (!mine) return notes;
  const other = cardOptions.find((option) => option.ref.kind === "card" && option.ref.instanceId !== attacked);
  if (!other) {
    notes.set(mine.optionId, { level: "warn", note: t("combat.attackedPlain") });
    return notes;
  }
  const result = preview(
    state,
    {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: [other.optionId],
    },
    deps,
  );
  if (result.stop.kind === "rejected") {
    notes.set(mine.optionId, { level: "warn", note: t("combat.attackedPlain") });
    return notes;
  }
  const outcome = attackOutcomeOn(result.events, result.counters, attacked);
  // A preview that stopped (a window, a hidden card) before the attack's damage says nothing of it: the plain mark.
  if (result.stop.kind !== "complete" && !outcome.touched && !outcome.defeated) {
    notes.set(mine.optionId, { level: "warn", note: t("combat.attackedPlain") });
    return notes;
  }
  const key = outcome.defeated
    ? "combat.attackedDefeat"
    : outcome.allPrevented
      ? "combat.attackedPrevented"
      : "combat.attackedDamage";
  // A hit that was all prevented names the damage it would have been ("2 damage, prevented"), not the 0 taken.
  const shown = outcome.allPrevented ? outcome.prevented : outcome.damage;
  notes.set(mine.optionId, { level: "warn", note: t(key, { damage: shown }) });
  return notes;
}
