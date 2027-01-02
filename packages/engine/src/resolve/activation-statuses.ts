/**
 * Weakened and empowered as their character activates: "When this character activates, it gets −1 [+1] to that
 * activation, then discard this card." The preview text and every reading of it, with its source, are in `statuses.ts`;
 * this is how they are carried out.
 *
 * - **When:** as the activation's own interrupt window passes its "would" tier (`resolve/window.ts`), or at its apply
 *   step when it opened none (`resolve/event.ts`); a basic defense, as it is declared.
 * - **An enemy's** ±1 is on its event frame (`atkBonus` / `schBonus`), as "+1 ATK for this attack" is. An attack also
 *   keeps it apart (`statusBonus`), for the same attack resolved against the other players (Whirlwind 01130): one
 *   activation, so one card changes it for each of them (`giveStatusBonusToResolution`).
 * - **A hero's, alter-ego's or ally's** is a `statModifier` for that use alone (`thisUseOnly`), on the stat powering
 *   it: the one a card moves the use to (`retargetActivationStatuses`) or that stands in for it (`RuleSpec
 *   statInPlaceOf`).
 * - **A divided basic power** is changed on the share that resolves first: a divided attack is then settled from the
 *   changed ATK (`divided-basic-attack.ts`), and a divided thwart's first share takes the change itself. A first share
 *   that is cancelled passes its place on (`passFirstShareOn`, `passThwartTurnOn`).
 */
import {
  activationStatusApplies,
  activationStatusModifier,
  holdsActivationStatus,
  poweringStat,
} from "../activation-status-change.js";
import { type Ctx, findFrame, updateFrame } from "../ctx.js";
import { addLastingEffect, discardStatusCards, type StatusDiscarded } from "../effects.js";
import type { FrameId, InstanceId, PlayerId } from "../ids.js";
import { dashedStatSkipsActivation } from "./enemy-activation.js";
import { characterProfile, getInstance } from "../query.js";
import { cardsInPlay } from "../select.js";
import type { BasicPowerName, StatName } from "../spec.js";
import { basicPowerUseFrameId, isSameUse } from "../stack.js";
import { activationBonusOf, GIVEN_UNDER_WAY_WAITS, STATUS_NAMES, STATUS_RULES } from "../statuses.js";
import { addFrameVars, type Frame } from "./frames.js";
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

/**
 * The basic power `characterId` uses in the frame `useFrameId` gets its status cards' bonus for that use; true if so.
 */
function applyStatusesToBasicPower(
  ctx: Ctx,
  characterId: InstanceId,
  power: BasicPowerName,
  stat: StatName,
  playerId: PlayerId | null,
  useFrameId: FrameId | null,
): boolean {
  if (useFrameId === null || !activationStatusApplies(ctx.state, characterId, power)) return false;
  if (!cardsInPlay(ctx.state).includes(characterId)) return false;
  const modifier = activationStatusModifier(ctx.state, ctx.deps, characterId, stat, playerId);
  if (modifier)
    addLastingEffect(
      ctx,
      { ...modifier, activationStatus: power, thisUseOnly: true },
      { kind: "endOfEvent", frameId: useFrameId },
    );
  spend(ctx, characterId, power);
  return true;
}

/**
 * The same for a basic defense, as it is declared: the stat is the attack's defender's (ATK under The Best Defense…),
 * for that attack. Nothing for a defender that uses no basic power (an ally).
 */
export function applyStatusesToBasicDefense(ctx: Ctx, defenderId: InstanceId, playerId: PlayerId | null): boolean {
  const attackId = basicPowerUseFrameId(ctx.state.stack, "defense", defenderId);
  const attack = attackId === null ? undefined : findFrame(ctx.state, attackId);
  const stat = attack?.kind === "event" && (attack.vars.defenseUsesAtk ?? 0) > 0 ? "atk" : "def";
  return applyStatusesToBasicPower(ctx, defenderId, "defense", stat, playerId, attackId);
}

/**
 * The stat powering a use changed (`setBasicPowerStat`): what the status cards gave it goes to the new one. Only what
 * they gave the use the event frame `useFrameId` is, or another share of it: one made inside another use leaves that
 * one's alone. `characterId` null is whoever is using `power`.
 */
export function retargetActivationStatuses(
  ctx: Ctx,
  characterId: InstanceId | null,
  power: BasicPowerName,
  stat: StatName,
  useFrameId: FrameId,
): void {
  const given = ctx.state.lastingEffects.find(
    (effect) =>
      effect.kind === "statModifier" &&
      effect.activationStatus === power &&
      effect.duration.kind === "endOfEvent" &&
      isSameUse(ctx.state.stack, effect.duration.frameId, useFrameId) &&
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
function laterShare(frame: Frame<"event">): boolean {
  const { event } = frame;
  if (event.kind === "attack") return event.dividedFollower === true;
  if (event.kind !== "thwart" || frame.takesFirstShare) return false;
  const [first] = event.dividedAmong ?? [];
  return first !== undefined && first !== event.schemeInstanceId;
}

/**
 * A cancelled share of a divided basic thwart that held the first share's place: the next one still to resolve takes
 * it, as `passFirstShareOn` has a divided attack's do. So a power whose first share never began (a "would" interrupt
 * replaced it) still has its turn for the status cards, and one whose turn had come has no second.
 */
export function passThwartTurnOn(ctx: Ctx, frame: Frame<"event">): void {
  if (frame.event.kind !== "thwart" || !frame.event.basic || laterShare(frame)) return;
  const beneath = ctx.state.stack.slice(ctx.state.stack.findIndex((f) => f.frameId === frame.frameId) + 1);
  const next = beneath.find((f) => isSameUse(ctx.state.stack, frame.frameId, f.frameId));
  if (next === undefined) return;
  const waits = frame.activationStatusWaits ? { activationStatusWaits: true as const } : {};
  updateFrame(ctx, next.frameId, (f) => (f.kind === "event" ? { ...f, takesFirstShare: true as const, ...waits } : f));
}

/**
 * An enemy's attack just pushed to resolve against another player (`additionalResolution`, the event frame `frameId`)
 * gets what the weakened or empowered card gave the attack it is, still on the stack beneath it. Nothing else of that
 * attack's bonus: the effect that makes it says what goes with it. A card gained since is for the next activation.
 */
export function giveStatusBonusToResolution(ctx: Ctx, frameId: FrameId): void {
  const index = ctx.state.stack.findIndex((f) => f.frameId === frameId);
  const made = ctx.state.stack[index];
  if (made?.kind !== "event" || made.event.kind !== "enemyAttack") return;
  const enemyId = made.event.enemyInstanceId;
  const attack = ctx.state.stack
    .slice(index + 1)
    .find(
      (f): f is Frame<"event"> =>
        f.kind === "event" &&
        f.event.kind === "enemyAttack" &&
        f.event.enemyInstanceId === enemyId &&
        !f.event.additionalResolution,
    );
  if (attack?.statusBonus) addFrameVars(ctx, frameId, { atkBonus: attack.statusBonus });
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
  // Its boost cards are turning up (a villainous ally or hero): its windows have closed, so a card one of them gave
  // waits under either reading.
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
    if (!holdsActivationStatus(ctx.state, id) || !cardsInPlay(ctx.state).includes(id)) return false;
    if (event.kind === "enemyAttack" && event.additionalResolution) return false;
    if (dashedStatSkipsActivation(ctx.state, ctx.deps, id, attack ? "attack" : "scheme")) return false;
    const statusBonus = activationBonusOf(getInstance(ctx.state, id)?.statuses);
    addFrameVars(ctx, frameId, { [attack ? "atkBonus" : "schBonus"]: statusBonus });
    if (attack) updateFrame(ctx, frameId, (f) => (f.kind === "event" ? { ...f, statusBonus } : f));
    spend(ctx, id, attack ? "attack" : "scheme");
    return true;
  }
  // A whole divided power's turn has come, for the share that takes this one's place if it is cancelled.
  const turnHasCome = (divided: boolean): void => {
    if (GIVEN_UNDER_WAY_WAITS && divided)
      updateFrame(ctx, frameId, (f) => (f.kind === "event" ? { ...f, activationStatusWaits: true as const } : f));
  };
  // A "(attack)" or "(thwart)" ability's event is not `basic`: no activation (`ACTIVATING_POWERS`).
  if (event.kind === "attack" && event.basic && !event.additionalResolution && !laterShare(frame)) {
    turnHasCome(frame.dividedAttackLeader !== undefined);
    const stat = (frame.vars.useThw ?? 0) > 0 ? "thw" : "atk";
    return applyStatusesToBasicPower(ctx, event.attackerInstanceId, "attack", stat, event.playerId, frameId);
  }
  if (event.kind === "thwart" && event.basic && !laterShare(frame)) {
    turnHasCome(event.dividedAmong !== undefined);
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
