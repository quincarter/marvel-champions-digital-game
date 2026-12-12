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
  attackKeywordsOf,
  cardOf,
  cardsInPlay,
  controllerOf,
  defenseBarFor,
  getPlayer,
  keywordTotal,
  limitReached,
  matchesQuery,
  playCostOf,
  playerAttackInProgress,
  preview,
  showingResources,
  type AbilityDefinition,
  type EffectContext,
  type EngineDeps,
  type EventPattern,
  type FrameId,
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

/**
 * Whether the pattern answers this attack on `characterId`: its own `targetIs` / `subjectIs`, when it names one, must
 * match that character ("you" matches the player's identity and no ally; "a friendly character" matches either), and its
 * `sourceIs` the attacker (Under Control answers only the attack of the minion it is attached to). `characterId` is the
 * character the card would act for: the defending hero for a defense window, the one taking the damage for a damage
 * interrupt.
 */
function answersAttack(
  state: GameState,
  deps: EngineDeps,
  pattern: EventPattern,
  selfId: InstanceId,
  playerId: PlayerId,
  attackerId: InstanceId,
  characterId: InstanceId,
): boolean {
  const context: EffectContext = { selfInstanceId: selfId, controllerId: playerId, event: null, bindings: {}, deps };
  for (const query of [pattern.targetIs, pattern.subjectIs]) {
    if (query && !matchesQuery(state, characterId, query, context)) return false;
  }
  return !pattern.sourceIs || matchesQuery(state, attackerId, pattern.sourceIs, context);
}

/**
 * An ability's trigger when it is an interrupt or a response the player may be offered, else null. A forced one is not
 * offered: it resolves by itself (Shadowcat's Phased), so it is no window to remember and no answer to count.
 */
function windowTriggerOf(definition: AbilityDefinition | undefined) {
  const trigger = definition?.trigger;
  return (trigger?.kind === "interrupt" || trigger?.kind === "response") && !trigger.forced ? trigger : null;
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

/**
 * Whether the ability certainly cannot be used, from what the state tells for certain; false whenever unsure, because a
 * card that might be played is never hidden (the wording says "may"). The engine exports no "can this be used in the
 * window that is coming" check, so only two things are judged here:
 * - a card in play whose cost is "Exhaust this" and which is already exhausted;
 * - an event in hand costing more than twice the icons on the other cards in hand, in a one-player game with
 *   nothing in play that generates resources (a teammate may pay a cost in some games, a generator adds resources).
 * Conditions on the ability or its targets are not judged: the engine reads them when the window opens.
 */
function certainlyUnusable(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  id: InstanceId,
  zone: "hand" | "play",
  definition: AbilityDefinition | undefined,
): boolean {
  if (zone === "play") return definition?.cost?.exhaustSelf === true && state.instances[id]?.exhausted === true;
  if (state.players.length !== 1) return false;
  const cost = playCostOf(state, playerId, id, deps)?.current ?? 0;
  if (cost <= 0) return false;
  const player = getPlayer(state, playerId);
  if (!player) return false;
  const inPlay = [player.identity.instanceId, ...cardsInPlay(state)].filter(
    (other) => controllerOf(state, other) === playerId,
  );
  const generates = inPlay.some((other) =>
    activeAbilityRefs(state, other, deps).some((ref) => deps.abilities[ref.id]?.trigger?.kind === "resource"),
  );
  if (generates) return false;
  const most = player.hand
    .filter((other) => other !== id)
    .reduce((sum, other) => {
      const icons = showingResources(state, other);
      // Twice its icons: some resource cards generate double for the right card ("The Power of Protection").
      return sum + 2 * (icons.physical + icons.mental + icons.energy + icons.wild);
    }, 0);
  return cost > most;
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
 * order. One that names another enemy than `attackerId` is left out.
 */
export function defenseRemindersOf(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  viewerId: PlayerId,
  attackerId: InstanceId,
): readonly DefenseReminder[] {
  // The window is the defending hero's own: "you defend" names their identity, never an ally.
  const identityId = getPlayer(state, playerId)?.identity.instanceId;
  if (!identityId) return [];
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
      if (!formAllows(state, playerId, trigger.form)) continue;
      if (!answersAttack(state, deps, trigger.on, id, playerId, attackerId, identityId)) continue;
      if (certainlyUnusable(state, deps, playerId, id, zone, definition)) continue;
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
 * damage to be prevented (`preventDamage`, `modifyAttack.preventAllDamage` / `preventDamage`). A pattern that does not say
 * `fromAttack` hears any damage, an attack's too ("When you would take any amount of damage", Wiggle Room).
 */
function preventsAttackDamage(
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  playerId: PlayerId,
  attackerId: InstanceId,
  damagedId: InstanceId,
  ref: { id: string },
): boolean {
  const definition = deps.abilities[ref.id as never];
  const trigger = definition?.trigger;
  if (trigger?.kind !== "interrupt" || trigger.forced) return false;
  const kinds = kindsOf(trigger.on);
  // Not `enemyAttack`: that "when ... attacks" window closes before the defender is declared (the engine opens it as the
  // attack begins, `resolve/eliminated-attack.ts`), so at the defend prompt a card waiting on it can no longer be played
  // and the tag would promise it. The damage windows are still ahead.
  const hears =
    (kinds.includes("dealDamage") && trigger.on.fromAttack !== false) || kinds.includes("enemyAttackDamageStep");
  if (!hears || !formAllows(state, playerId, trigger.form)) return false;
  if (!answersAttack(state, deps, trigger.on, id, playerId, attackerId, damagedId)) return false;
  // Another player's defense has closed this attack to defense cards (RRG 1.8 "Defend, Defense", pp. 14-15): the
  // engine's own bar, the one the summary reads, so a "(defense)" card held now cannot be played against it.
  if (definition?.label?.includes("defense") === true && defenseBarFor(state, playerId) !== null) return false;
  if (certainlyUnusable(state, deps, playerId, id, "hand", definition)) return false;
  return someNode(
    definition?.effects,
    (node) =>
      node.kind === "preventDamage" ||
      (node.kind === "modifyAttack" && (node.preventAllDamage === true || node.preventDamage !== undefined)),
  );
}

/**
 * The names of the events in the player's hand that can prevent an attack's damage to `damagedId`, once each: the
 * character that takes it, the player's own hero unless the attack is on an ally or its damage was sent elsewhere. A card
 * that names "you" does not answer damage to an ally; one that protects any friendly character does.
 */
export function attackSaversInHand(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  attackerId: InstanceId,
  damagedId: InstanceId | undefined = getPlayer(state, playerId)?.identity.instanceId,
): readonly string[] {
  const names: string[] = [];
  if (!damagedId) return names;
  for (const { id, zone } of answeringCardsOf(state, playerId)) {
    if (zone !== "hand") continue;
    if (
      !activeAbilityRefs(state, id, deps).some((ref) =>
        preventsAttackDamage(state, deps, id, playerId, attackerId, damagedId, ref),
      )
    )
      continue;
    const name = cardName(state, id);
    if (!names.includes(name)) names.push(name);
  }
  return names;
}

/**
 * "Backflip in hand" for the "No defense" option, or null with nothing in hand that stops the damage to `damagedId` (the
 * character that takes it; the player's hero when not given).
 */
export function attackSaverTagOf(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  attackerId: InstanceId,
  damagedId?: InstanceId,
): string | null {
  const names = attackSaversInHand(state, deps, playerId, attackerId, damagedId);
  return names.length > 0 ? t("combat.inHand", { cards: names.join(", ") }) : null;
}

export interface RetaliateWarning {
  /** The enemy's Retaliate X. */
  readonly retaliate: number;
  /**
   * What the attacker takes from it: the preview's own damage event when it ran that far, else X as the most it can be
   * (the line is then conditional, `certain` false).
   */
  readonly damage: number;
  /**
   * The ally is defeated by the attack as the preview ran it: by this damage, with the consequential damage its attack
   * deals it. Always false for a conditional line.
   */
  readonly defeated: boolean;
  /**
   * Whether the preview reached this attack's Retaliate damage ("takes 1 damage"), or stopped before it and only knows
   * the keyword is there ("may take damage").
   */
  readonly certain: boolean;
  /** "Retaliate 1: Hawkeye takes 1 damage", with "and is defeated" when it is; "Retaliate 1: Hawkeye may take damage". */
  readonly text: string;
}

const defeatedIn = (events: readonly GameEvent[], id: InstanceId): boolean =>
  events.some((event) => event.type === "characterDefeated" && event.instanceId === id);

/**
 * Whether this basic attack is known to have ranged, from the engine: `attackKeywordsOf` (the attacker's own keyword, a
 * card's standing rule such as Sidearm's "its attacks gain ranged", less what its attacks lose) with the keywords the
 * attack's own event carries ("this attack gains ranged"), or the preview ran the attack's damage step and reported that
 * the enemy's retaliate was ignored (`retaliateIgnoredByRanged`). RRG 1.8 "Ranged" (p. 36).
 */
function rangedKnown(
  state: GameState,
  deps: EngineDeps,
  attackerId: InstanceId,
  targetId: InstanceId,
  events: readonly GameEvent[],
): boolean {
  const keywords = events.flatMap((event) =>
    event.type === "triggerEvent" && event.event.kind === "attack" && event.event.attackerInstanceId === attackerId
      ? (event.event.keywords ?? [])
      : [],
  );
  const attack = { attackerInstanceId: attackerId, targetInstanceId: targetId, basic: true, keywords };
  if (attackKeywordsOf(state, deps, attack).includes("ranged")) return true;
  return events.some(
    (event) =>
      event.type === "retaliateIgnoredByRanged" &&
      event.attackerInstanceId === attackerId &&
      event.targetInstanceId === targetId,
  );
}

/**
 * What an enemy's Retaliate does to the ally attacking it, read from the engine's preview of that very attack. When the
 * preview ran the attack's Retaliate damage, the line is definite: the damage the ally took (less what a tough status
 * card or a prevention stopped) and whether it defeats the ally. A preview that stopped before it (an attack interrupt,
 * a hidden card or a choice ahead) cannot say what will be taken: Ranged ignores Retaliate (RRG 1.8 "Ranged", p. 36;
 * "Retaliate X", p. 38), a tough status card may absorb it, and the attack may take the enemy out or its Retaliate away
 * first. So that line is conditional ("may take damage", never an amount or a defeat), and absent when the attack is
 * known to have ranged. Null for an attacker that is not an ally, an enemy with no Retaliate, and an attack that takes
 * the enemy out first or lets the ally take nothing.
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
  if (retaliate <= 0) return null;
  const hits = result.events.filter(
    (event) => event.type === "damageDealt" && event.retaliate === true && event.targetInstanceId === attackerId,
  );
  const name = cardName(state, attackerId);
  if (hits.length === 0) {
    // Taken out before it could retaliate. (One that did, and fell to a later effect, is warned of below.)
    if (defeatedIn(result.events, targetId)) return null;
    // The whole attack ran and the enemy did not retaliate (ranged, or it ignores Retaliate): nothing to warn of.
    if (result.stop.kind === "complete" || result.stop.kind === "rejected") return null;
    if (rangedKnown(state, deps, attackerId, targetId, result.events)) return null;
    return {
      retaliate,
      damage: retaliate,
      defeated: false,
      certain: false,
      text: t("combat.retaliateMaybe", { n: retaliate, name }),
    };
  }
  // `damageDealt.amount` is the damage taken, already after tough and every prevention (the engine emits
  // `damagePrevented` beside it as the report of what was stopped): never subtract the prevention a second time.
  const damage = hits.reduce((sum, event) => sum + (event.type === "damageDealt" ? event.amount : 0), 0);
  const defeated = defeatedIn(result.events, attackerId);
  if (damage <= 0) return null;
  return {
    retaliate,
    damage,
    defeated,
    certain: true,
    text: t(defeated ? "combat.retaliateDefeats" : "combat.retaliateHits", { n: retaliate, name, damage }),
  };
}

/**
 * What the pending attack's own damage does to the enemy it is against, read from the preview of one pick of the open
 * choice. Only the engine's `dealDamage` events that belong to this attack count: the resolved event with
 * `fromAttack` whose `parentFrameId` is the attack's own event frame (the frame `playerAttackInProgress` found), so the
 * interrupt's own damage (`fromAttack` false: an effect that hits every enemy), a nested attack (its own frame), and a
 * response after the attack are all left out. `damage` is the damage `taken` (after tough and every prevention),
 * `prevented` what was dealt beyond it, and `defeated` is that damage alone reaching the hit points the enemy has now:
 * damage another pick would add first is not this attack's, so it never decides the defeat. Null when the preview never
 * reached the attack's damage on this enemy.
 */
function attackOutcomeOn(
  events: readonly GameEvent[],
  counters: OutcomePreview["counters"],
  enemyId: InstanceId,
  attackFrameId: FrameId,
) {
  const hitPoints = counters.find((entry) => entry.instanceId === enemyId)?.before.remainingHitPoints ?? null;
  let damage = 0;
  let prevented = 0;
  let reached = false;
  for (const event of events) {
    if (event.type !== "triggerEvent" || event.phase !== "resolved") continue;
    const inner = event.event;
    if (
      inner.kind !== "dealDamage" ||
      !inner.fromAttack ||
      inner.parentFrameId !== attackFrameId ||
      inner.targetInstanceId !== enemyId
    )
      continue;
    const taken = inner.taken ?? 0;
    reached = true;
    damage += taken;
    prevented += Math.max(0, (inner.dealt ?? inner.amount) - taken);
  }
  if (!reached) return null;
  return {
    damage,
    prevented,
    allPrevented: damage === 0 && prevented > 0,
    defeated: hitPoints !== null && damage > 0 && damage >= hitPoints,
  };
}

/**
 * The enemy a pending basic or "(attack)" attack is against, marked on a "when you attack" interrupt's target pick
 * (S.H.I.E.L.D. Sidearm's 1 damage to any enemy): "Being attacked: 3 damage, defeated". The pick may name the attacked
 * enemy, and an interrupt resolves before the attack (RRG 1.8 "Interrupt", p. 25), so the player decides knowing what
 * the attack is about to do to it. The amount is the engine's, from a preview of every other pick (so the interrupt's own
 * damage to the attacked enemy is not in it), counting only the damage that belongs to this attack's own frame
 * (`attackOutcomeOn`). The mark carries numbers only when every other pick's preview reached that damage and they all
 * agree; with none to compare, a preview that stopped first, a rejected one, or picks that differ, it says only that the
 * enemy is being attacked.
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
  const plain = (): ReadonlyMap<string, OptionPrevention> => {
    notes.set(mine.optionId, {
      level: "warn",
      note: t("combat.attackedPlain"),
      shorter: [t("combat.attackedPlainShort")],
    });
    return notes;
  };
  const others = cardOptions.filter((option) => option.ref.kind === "card" && option.ref.instanceId !== attacked);
  let shared: NonNullable<ReturnType<typeof attackOutcomeOn>> | null = null;
  for (const other of others) {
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
    const outcome =
      result.stop.kind === "rejected"
        ? null
        : attackOutcomeOn(result.events, result.counters, attacked, attack.frameId);
    if (!outcome) return plain();
    if (
      shared &&
      (shared.damage !== outcome.damage ||
        shared.prevented !== outcome.prevented ||
        shared.defeated !== outcome.defeated)
    )
      return plain();
    shared = outcome;
  }
  if (!shared) return plain();
  const key = shared.defeated
    ? "combat.attackedDefeat"
    : shared.allPrevented
      ? "combat.attackedPrevented"
      : "combat.attackedDamage";
  // A hit that was all prevented names the damage it would have been ("2 damage, prevented"), not the 0 taken.
  const shown = shared.allPrevented ? shared.prevented : shared.damage;
  notes.set(mine.optionId, {
    level: "warn",
    note: t(key, { damage: shown }),
    shorter: [
      t(`${key}Short` as "combat.attackedDamageShort", { damage: shown }),
      // Never the number alone: on a target it would read as what the pick itself does.
      t("combat.attackedPlainShort"),
    ],
  });
  return notes;
}
