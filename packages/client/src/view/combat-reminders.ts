/**
 * Reminders the combat prompts add before a player commits (issue #1424), all presentation:
 *
 * 1. Defense windows on the "You defend" option: the player's own interrupts and responses to their hero defending,
 *    each with the ability's own paragraph of the card's text, so a window is not forgotten.
 * 2. "Backflip in hand" on the "No defense" option: an event in hand whose interrupt prevents the damage of an attack.
 * 3. A Retaliate warning on an ally's attack target (`retaliateWarningOf`): what the enemy's Retaliate does to the
 *    ally.
 * 4. "Being attacked: 3 damage, defeated" on the enemy a "when you attack" interrupt's target pick is about
 *    (`attackedEnemyNotesOf`).
 *
 * Nothing here decides what is offered or legal. Which abilities answer a defense or prevent its damage is the engine's
 * answer (`defenseWindowsAhead`, `damagePreventionAhead`); the Retaliate and attacked-enemy numbers are read off the engine's own `preview()` of the command (`previews.ts`), so tough,
 * prevention, overkill and keyword rules all count as they will.
 */
import type { AbilityId } from "@mc/content";
import {
  attackKeywordsOf,
  cardOf,
  damagePreventionAhead,
  defenseWindowsAhead,
  getPlayer,
  keywordTotal,
  playerAttackInProgress,
  type EngineDeps,
  type FrameId,
  type GameEvent,
  type GameState,
  type InstanceId,
  type OutcomePreview,
  type PendingChoice,
  type PlannedDefense,
  plannedDefender,
  type PlayerId,
} from "@mc/engine";
import { t } from "../i18n/translate.js";
import type { OptionPrevention } from "./choice-prevention.js";
import { abilityParagraphOf, sourceCardPanelFor } from "./choice-source-panel.js";
import { cardName } from "./names-shown.js";
import { askPreview, PREVIEW_UNAVAILABLE } from "./previews.js";

/** The ability's own paragraph of the card's text, without its reminder text; nothing when the text does not single it out. */
function oneLineOf(
  state: GameState,
  deps: EngineDeps,
  viewerId: PlayerId,
  id: InstanceId,
  abilityId: AbilityId,
): string {
  const panel = sourceCardPanelFor(state, id, viewerId, deps, null, abilityId);
  const plain = (abilityParagraphOf(panel.rulesText, deps.abilities[abilityId]?.trigger) ?? "")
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
 * What the player may be asked about if they take this defend option with their own hero: the interrupts and responses to
 * the defense the engine would offer them (`defenseWindowsAhead`), those in hand first.
 */
export function defenseRemindersOf(
  state: GameState,
  deps: EngineDeps,
  viewerId: PlayerId,
  attackerId: InstanceId,
  option: PlannedDefense,
): readonly DefenseReminder[] {
  // The window is the defending hero's own: "you defend" names their identity, never an ally. "No defense" is theirs too
  // once a "(defense)" ability has made them the defender (RRG 1.8 "Defend, Defense", p. 16).
  if (plannedDefender(state, option) !== getPlayer(state, viewerId)?.identity.instanceId) return [];
  const reminders = defenseWindowsAhead(state, deps, viewerId, attackerId, option).map(
    ({ instanceId, abilityId, timing, fromHand }): DefenseReminder => ({
      instanceId,
      name: cardName(state, instanceId),
      timing,
      zone: fromHand ? "hand" : "play",
      line: oneLineOf(state, deps, viewerId, instanceId, abilityId),
    }),
  );
  return [...reminders.filter(({ zone }) => zone === "hand"), ...reminders.filter(({ zone }) => zone === "play")];
}

/** "Brazen Defense — Interrupt: When ...": one reminder as a line of the defend option. */
export const defenseReminderLine = (reminder: DefenseReminder): string =>
  reminder.line ? `${reminder.name}: ${reminder.line}` : reminder.name;

/**
 * "Backflip in hand" for the "No defense" option: the events in the player's hand the engine would offer them to prevent
 * the damage of this attack (`damagePreventionAhead`), once each. Null with none.
 */
export function attackSaverTagOf(
  state: GameState,
  deps: EngineDeps,
  viewerId: PlayerId,
  attackerId: InstanceId,
  option: PlannedDefense,
): string | null {
  const names = damagePreventionAhead(state, deps, viewerId, attackerId, option)
    .filter(({ fromHand }) => fromHand)
    .map(({ instanceId }) => cardName(state, instanceId));
  return names.length > 0 ? t("combat.inHand", { cards: [...new Set(names)].join(", ") }) : null;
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
 * The conditional Retaliate line that can be said before (or without) the attack's preview: an ally attacking an enemy
 * with Retaliate, unless the attack is already known to have ranged.
 */
export function provisionalRetaliateOf(
  state: GameState,
  deps: EngineDeps,
  attackerId: InstanceId,
  targetId: InstanceId,
): string | null {
  if (cardOf(state, attackerId)?.type !== "ally") return null;
  const retaliate = keywordTotal(state, targetId, "retaliate", deps);
  if (retaliate <= 0 || rangedKnown(state, deps, attackerId, targetId, [])) return null;
  return t("combat.retaliateMaybe", { n: retaliate, name: cardName(state, attackerId) });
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
  // All asked before any is read, so they are worked out as one batch.
  const results = others.map((other) =>
    askPreview(
      state,
      {
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: [other.optionId],
      },
      deps,
    ),
  );
  for (const result of results) {
    // Not worked out yet: only that the enemy is being attacked, which is already true.
    if (!result || result === PREVIEW_UNAVAILABLE) return plain();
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
