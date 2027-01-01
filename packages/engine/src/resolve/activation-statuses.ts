/**
 * Weakened and empowered as their character activates: "When this character activates, it gets −1 [+1] to that
 * activation, then discard this card." The preview text and every reading of it, with its source, are in `statuses.ts`;
 * this is how they are carried out.
 *
 * - **When:** as the activation's own interrupt window passes its "would" tier (`resolve/window.ts`), or at its apply
 *   step when it opened none (`resolve/event.ts`); a basic defense, as it is declared.
 * - **An enemy's** ±1 is on its event frame (`atkBonus` / `schBonus`), as "+1 ATK for this attack" is.
 * - **A hero's, alter-ego's or ally's** is a `statModifier` for that use alone (`thisUseOnly`), on the stat powering it:
 *   the one a card moves the use to (`retargetActivationStatuses`) or that stands in for it (`RuleSpec statInPlaceOf`).
 * - **A divided basic power** is changed on the share that resolves first: a divided attack is then settled from the
 *   changed ATK (`divided-basic-attack.ts`), and a divided thwart's first share takes the change itself.
 */
import type { EngineDeps } from "../abilities.js";
import { type Ctx, findFrame, updateFrame } from "../ctx.js";
import { addLastingEffect, discardStatusCards, type StatusDiscarded } from "../effects.js";
import type { FrameId, InstanceId, PlayerId } from "../ids.js";
import { dashedStatSkipsActivation } from "./enemy-activation.js";
import { characterProfile, getInstance } from "../query.js";
import { statUsedInPlaceOf } from "../rules.js";
import { cardsInPlay } from "../select.js";
import type { BasicPowerName, StatName } from "../spec.js";
import { basicPowerUseFrameId, defendsWithBasicPower } from "../stack.js";
import type { GameState } from "../state.js";
import type { TriggerEvent } from "../trigger-events.js";
import {
  ACTIVATING_POWERS,
  activationBonusOf,
  GIVEN_UNDER_WAY_WAITS,
  STATUS_NAMES,
  STATUS_RULES,
  statusesHeld,
} from "../statuses.js";
import { addFrameVars } from "./frames.js";
import { announceStatusDiscarded } from "./status-discarded.js";

/** Discards every card `id` holds that changes an activation, and announces it. */
function spend(ctx: Ctx, id: InstanceId, power: BasicPowerName | "scheme"): void {
  const discarded: StatusDiscarded[] = [];
  for (const status of STATUS_NAMES) {
    const bonus = STATUS_RULES[status].activationBonus;
    if (bonus === undefined) continue;
    discarded.push(...discardStatusCards(ctx, id, status, "activated", 0, { activation: { power, bonus } }));
  }
  announceStatusDiscarded(ctx, discarded);
}

/** Whether `id` holds a card that changes its next activation. */
export const holdsActivationStatus = (ctx: Pick<Ctx, "state">, id: InstanceId): boolean =>
  STATUS_NAMES.some(
    (status) =>
      STATUS_RULES[status].activationBonus !== undefined &&
      statusesHeld(getInstance(ctx.state, id)?.statuses, status) > 0,
  );

/** The stat a modifier to `stat` goes on for `id`: the one it uses in its place, if any (`RuleSpec statInPlaceOf`). */
const poweringStat = (state: GameState, deps: EngineDeps, id: InstanceId, stat: StatName): StatName =>
  statUsedInPlaceOf(state, deps, id, stat) ?? stat;

/** The basic power `characterId` uses in the frame `useFrameId` gets its status cards' bonus for that use; true if so. */
function applyStatusesToBasicPower(
  ctx: Ctx,
  characterId: InstanceId,
  power: BasicPowerName,
  stat: StatName,
  playerId: PlayerId | null,
  useFrameId: FrameId | null,
): boolean {
  if (useFrameId === null || !ACTIVATING_POWERS.has(power) || !holdsActivationStatus(ctx, characterId)) return false;
  if (!cardsInPlay(ctx.state).includes(characterId)) return false;
  if (power === "defense" && !defendsWithBasicPower(ctx.state, characterId)) return false;
  const amount = activationBonusOf(getInstance(ctx.state, characterId)?.statuses);
  if (amount !== 0)
    addLastingEffect(
      ctx,
      {
        kind: "statModifier",
        stat: poweringStat(ctx.state, ctx.deps, characterId, stat),
        activationStatus: power,
        thisUseOnly: true,
        amount: { kind: "const", value: amount },
        targets: [characterId],
        affects: null,
        scope: { selfInstanceId: characterId, controllerId: playerId, vars: {}, bindings: {} },
      },
      { kind: "endOfEvent", frameId: useFrameId },
    );
  spend(ctx, characterId, power);
  return true;
}

/**
 * The same for a basic defense, as it is declared: the stat is the attack's defender's (ATK under The Best Defense…), for
 * that attack. Nothing for a defender that uses no basic power (an ally).
 */
export function applyStatusesToBasicDefense(ctx: Ctx, defenderId: InstanceId, playerId: PlayerId | null): boolean {
  const attackId = basicPowerUseFrameId(ctx.state.stack, "defense", defenderId);
  const attack = attackId === null ? undefined : findFrame(ctx.state, attackId);
  const stat = attack?.kind === "event" && (attack.vars.defenseUsesAtk ?? 0) > 0 ? "atk" : "def";
  return applyStatusesToBasicPower(ctx, defenderId, "defense", stat, playerId, attackId);
}

/**
 * The stat powering a use changed (`setBasicPowerStat`): what the status cards gave it goes to the new one. The newest
 * such modifier is this use's; `characterId` null is whoever is using `power`.
 */
export function retargetActivationStatuses(
  ctx: Ctx,
  characterId: InstanceId | null,
  power: BasicPowerName,
  stat: StatName,
): void {
  const given = [...ctx.state.lastingEffects]
    .reverse()
    .find(
      (effect) =>
        effect.kind === "statModifier" &&
        effect.activationStatus === power &&
        (characterId === null || effect.targets?.includes(characterId) === true),
    );
  if (given?.kind !== "statModifier") return;
  const user = given.targets?.[0];
  if (user === undefined) return;
  const moved = { ...given, stat: poweringStat(ctx.state, ctx.deps, user, stat) };
  ctx.state = {
    ...ctx.state,
    lastingEffects: ctx.state.lastingEffects.map((effect) => (effect.id === given.id ? moved : effect)),
  };
}

/** A share of a divided basic power after the first, whose activation has already begun (file header). */
function laterShare(event: Extract<TriggerEvent, { kind: "attack" | "thwart" }>): boolean {
  if (event.kind === "attack") return event.dividedFollower === true;
  const [first] = event.dividedAmong ?? [];
  return first !== undefined && first !== event.schemeInstanceId;
}

/**
 * Applies the activating character's weakened or empowered card to the activation the event frame `frameId` is (file
 * header); nothing for any other event, or with no such card held. Called as the event's interrupt window passes its
 * "would" tier, and at its apply step for one that opened none. True when a card was spent: the event's frame changed,
 * and the discard may have been announced above it, so the caller runs its own frame again.
 */
export function applyActivationStatuses(ctx: Ctx, frameId: FrameId): boolean {
  const frame = findFrame(ctx.state, frameId);
  if (frame?.kind !== "event" || frame.cancelled || frame.activationStatusWaits) return false;
  const event = frame.event;
  // Its boost cards are turning up (a villainous ally or hero): its windows have closed, so a card one of them gave waits
  // under either reading.
  if (
    !GIVEN_UNDER_WAY_WAITS &&
    ctx.state.stack.some((f) => f.kind === "characterBoost" && f.useFrameId === frameId && f.started === true)
  )
    return false;
  // A basic defense takes its card as it is declared (`applyStatusesToBasicDefense`), ahead of the interrupt windows of
  // its use and of the defense; they matter only to a card given in them.
  if (!GIVEN_UNDER_WAY_WAITS && event.kind === "basicPowerUsing" && event.power === "defense")
    return applyStatusesToBasicDefense(ctx, event.characterInstanceId, event.playerId);
  if (!GIVEN_UNDER_WAY_WAITS && event.kind === "defended" && event.basic)
    return applyStatusesToBasicDefense(ctx, event.defenderInstanceId, event.playerId);
  if (event.kind === "enemyAttack" || event.kind === "enemyScheme") {
    const id = event.enemyInstanceId;
    const attack = event.kind === "enemyAttack";
    if (!holdsActivationStatus(ctx, id) || !cardsInPlay(ctx.state).includes(id)) return false;
    if (event.kind === "enemyAttack" && event.additionalResolution) return false;
    if (dashedStatSkipsActivation(ctx.state, ctx.deps, id, attack ? "attack" : "scheme")) return false;
    const key = attack ? "atkBonus" : "schBonus";
    addFrameVars(ctx, frameId, { [key]: activationBonusOf(getInstance(ctx.state, id)?.statuses) });
    spend(ctx, id, attack ? "attack" : "scheme");
    return true;
  }
  // A "(attack)" or "(thwart)" ability's event is not `basic`: no activation (`ACTIVATING_POWERS`).
  if (event.kind === "attack" && event.basic && !event.additionalResolution && !laterShare(event)) {
    // The whole divided attack's turn has come, for the share that takes this one's place if it is cancelled.
    if (GIVEN_UNDER_WAY_WAITS && frame.dividedAttackLeader !== undefined)
      updateFrame(ctx, frameId, (f) => (f.kind === "event" ? { ...f, activationStatusWaits: true as const } : f));
    const stat = (frame.vars.useThw ?? 0) > 0 ? "thw" : "atk";
    return applyStatusesToBasicPower(ctx, event.attackerInstanceId, "attack", stat, event.playerId, frameId);
  }
  if (event.kind === "thwart" && event.basic && !laterShare(event)) {
    const id = event.thwarterInstanceId;
    const stat = event.useAtk ? "atk" : "thw";
    const value = (): number => characterProfile(ctx.state, id, ctx.deps)?.[stat] ?? 0;
    const before = value();
    if (!applyStatusesToBasicPower(ctx, id, "thwart", stat, event.playerId, frameId)) return false;
    const change = value() - before;
    // A divided basic thwart's shares were fixed as the command was made (`divided-basic-attack.ts` header), so the
    // change to THW reaches the share resolving first. Engine reading; no source on a THW changed after the division.
    updateFrame(ctx, frameId, (f) =>
      f.kind === "event" && f.event.kind === "thwart" && typeof f.event.amount === "number"
        ? { ...f, event: { ...f.event, amount: Math.max(0, f.event.amount + change) } }
        : f,
    );
    return true;
  }
  if (event.kind === "basicRecovery")
    return applyStatusesToBasicPower(ctx, event.characterInstanceId, "recover", "rec", event.playerId, frameId);
  return false;
}
