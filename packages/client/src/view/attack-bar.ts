/**
 * What stops a character attacking, in the card's own name: "Encased in Ice" or "Seduced" rather than the engine's one
 * message for every attack it refuses ("a guard minion blocks attacks against the villain", `basicAttackPaying`).
 * Whether an attack is legal is the engine's answer and stays so; this only names the cause of a refusal the engine
 * already made, by asking the engine which rule forbids it (`attackForbiddenBy`: the card whose text says so).
 */
import {
  attackForbiddenBy,
  canAttack,
  cardOf,
  cardsInPlay,
  controllerOf,
  currentName,
  guardMinionsEngagedWith,
  isAttackTarget,
  type AttackBar,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type LegalActions,
  type PlayerId,
} from "@mc/engine";
import { listAnd, t } from "../i18n/translate.js";
import { basicRefusalWords } from "./basic-refusal-words.js";
import { basicReasonWording, type Highlights } from "./highlights.js";
import { nameShown } from "./names-shown.js";

/** The engine's message for any attack `canAttack` refuses, whatever refused it (`basicAttackPaying`). */
export const ATTACK_REFUSED_MESSAGE = "a guard minion blocks attacks against the villain";

/** The cards whose text forbids a basic attack by `id` on some target in play, in play order. */
export function attackBarsOn(state: GameState, id: InstanceId, deps: EngineDeps): readonly InstanceId[] {
  const bars: InstanceId[] = [];
  for (const target of cardsInPlay(state)) {
    if (target === id || !isAttackTarget(state, target, deps)) continue;
    const by = attackForbiddenBy(state, id, target, deps, true)?.byInstanceId;
    if (by && !bars.includes(by)) bars.push(by);
  }
  return bars;
}

const nameOf = (state: GameState, id: InstanceId): string =>
  nameShown(state, id, currentName(state, id) ?? cardOf(state, id)?.name ?? "A card");

/** "Encased in Ice", or "Encased in Ice, Frozen Over" for two: what bars `id` from attacking; null when nothing does. */
export function attackBarName(state: GameState, id: InstanceId, deps: EngineDeps): string | null {
  const bars = attackBarsOn(state, id, deps);
  return bars.length > 0 ? [...new Set(bars.map((bar) => nameOf(state, bar)))].join(", ") : null;
}

/**
 * The reason to show for an attack by `attackerId` the engine refused with `message`: the forbidding card's name when
 * a rule forbids it (`attackForbiddenBy`, on `targetId` when given) and the message is the engine's catch-all, the
 * engine's own message otherwise (a message that already names its card, "Seduced: you cannot make basic attacks").
 */
export function attackRefusalWording(
  state: GameState,
  deps: EngineDeps,
  attackerId: InstanceId,
  message: string,
  targetId?: InstanceId,
): string {
  if (message !== ATTACK_REFUSED_MESSAGE) return basicRefusalWords(message);
  const by = targetId ? attackForbiddenBy(state, attackerId, targetId, deps, true)?.byInstanceId : null;
  const bar = by ? nameOf(state, by) : attackBarName(state, attackerId, deps);
  return bar ? t("refusal.stopsAttack", { bar, name: nameOf(state, attackerId) }) : basicRefusalWords(message);
}

/** "Hydra Mercenary has Guard", every other guard engaged with the player by name; null when there is none. */
function guardWords(state: GameState, deps: EngineDeps, playerId: PlayerId, targetId: InstanceId): string | null {
  const guards = guardMinionsEngagedWith(state, playerId, deps).filter((id) => id !== targetId);
  const names = [...new Set(guards.map((id) => nameOf(state, id)))];
  return names.length > 0 ? t(names.length > 1 ? "refusal.guards" : "refusal.guard", { names: listAnd(names) }) : null;
}

/** What bars an enemy from a card's own attack, as the engine names it (`abilityTargets`), in a basic attack's words. */
export function abilityAttackRefusal(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  targetId: InstanceId,
  bar: AttackBar,
): string {
  if (bar.kind === "cost") return t("drag.attackCost");
  if (bar.byInstanceId === null) return t("drag.attackBarred");
  const name = nameOf(state, bar.byInstanceId);
  if (bar.kind === "rule") return t("drag.barredBy", { name });
  return guardWords(state, deps, playerId, targetId) ?? t("refusal.guard", { names: name });
}

/** "Hydra Mercenary has Guard", when guard alone keeps `attackerId` off this target (RRG 1.8 "Guard", p. 21); else null. */
export function guardedBy(
  state: GameState,
  deps: EngineDeps,
  attackerId: InstanceId,
  targetId: InstanceId,
): string | null {
  const playerId = controllerOf(state, attackerId);
  if (!playerId || canAttack(state, attackerId, targetId, deps, true)) return null;
  if (!canAttack(state, attackerId, targetId, deps, true, true)) return null;
  return guardWords(state, deps, playerId, targetId);
}

/** The Inspect line on a character whose attacks an attachment limits: "Limited by Encased in Ice". Null when nothing does. */
export function attackBarNote(state: GameState, deps: EngineDeps, id: InstanceId): string | null {
  const bar = attackBarName(state, id, deps);
  return bar ? `Limited by ${bar}` : null;
}

/**
 * `marks` with the engine's one refusal message replaced, for each barred attacker, by what bars it: the reason on the
 * dimmed Attack button and on each enemy it cannot be aimed at. A target another attacker may still hit keeps no block,
 * as `highlights` has it.
 */
export function withAttackBarWording(
  marks: Highlights,
  actions: LegalActions | null,
  state: GameState,
  deps: EngineDeps,
): Highlights {
  if (actions?.kind !== "turn" && actions?.kind !== "notYourTurn") return marks;
  const entries = [...actions.legal, ...actions.illegal].filter((entry) => entry.action.kind === "basicAttack");
  if (entries.length === 0) return marks;
  const blocked = new Map(marks.blocked);
  for (const entry of entries) {
    if (entry.action.kind !== "basicAttack") continue;
    for (const target of entry.blockedTargets) {
      if (marks.anyTarget.has(target.instanceId)) continue;
      blocked.set(
        target.instanceId,
        attackRefusalWording(state, deps, entry.action.instanceId, target.message, target.instanceId),
      );
    }
  }
  const refused = actions.illegal.find((entry) => entry.action.kind === "basicAttack");
  const basics = marks.basics.map((basic) => {
    if (basic.action !== "attack" || basic.enabled || !refused || refused.action.kind !== "basicAttack") return basic;
    if (basic.reason !== basicReasonWording("attack", refused.reason, refused.message)) return basic;
    return { ...basic, reason: attackRefusalWording(state, deps, refused.action.instanceId, refused.message) };
  });
  return { ...marks, blocked, basics };
}
