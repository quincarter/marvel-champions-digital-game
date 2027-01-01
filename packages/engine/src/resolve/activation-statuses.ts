/**
 * Weakened and empowered as their character activates (`statuses.ts`; PREVIEW TEXT, to check against the printed cards):
 * "When this character activates, it gets −1 [+1] to that activation, then discard this card."
 *
 * When. The text is a plain "when", not a "would", so the card resolves in the activation's own interrupt window, ahead
 * of every triggered ability in it ("Status card abilities have timing priority over all conflicting triggered
 * abilities", RRG 1.8 "Status Cards", p. 41), once the "would" interrupts are done ("'Would'", p. 48):
 * - an activation a stunned or confused card, a "cannot activate" rule, a printed "—" or a "would" interrupt replaces
 *   never began ("that character is not considered to have attacked", pp. 13, 41), so the card stays;
 * - one cancelled later in that window did begin, so the card is spent;
 * - a card given in that window, by an interrupt to the same activation, still changes it (read again as the window
 *   closes; RRG 1.8 "Interrupt", p. 25: the activation has not resolved yet). One given afterwards waits for the next.
 * Engine readings by analogy with stunned and confused; no official source covers the preview cards.
 *
 * What it changes. An enemy's ATK or SCH for that attack or scheme (`atkBonus` / `schBonus` on its event frame, as "+1
 * ATK for this attack" does); the stat powering a hero's, alter-ego's or ally's basic power, for that use (`statModifier`
 * until the use ends, as `EffectSpec modifyBasicPower` does). Either way it is a modifier: counted with every other one
 * and the total stopped at 0 (RRG 1.8 "Modifiers", p. 29), and a "—" is never changed ("Dash (Value)", p. 15).
 *
 * The same attack resolved against another character (`additionalResolution`) is not another activation, and an attack
 * on another enemy (`enemyAttacksEnemy`) is none (docs/phase7-wave3.md §3.23): neither spends a card.
 */
import { type Ctx, findFrame, updateFrame } from "../ctx.js";
import { addLastingEffect, discardStatusCards, type StatusDiscarded } from "../effects.js";
import type { FrameId, InstanceId, PlayerId } from "../ids.js";
import { dashedStatSkipsActivation } from "./enemy-activation.js";
import { getInstance } from "../query.js";
import { cardsInPlay, categoriesOf } from "../select.js";
import type { BasicPowerName, StatName } from "../spec.js";
import { defendsWithBasicPower } from "../stack.js";
import { ACTIVATING_POWERS, activationBonusOf, STATUS_NAMES, STATUS_RULES, statusesHeld } from "../statuses.js";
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

/** The basic power `characterId` uses in the frame `useFrameId` gets its status cards' bonus for that use; true if so. */
export function applyStatusesToBasicPower(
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
        stat,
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
 * Applies the activating character's weakened or empowered card to the activation the event frame `frameId` is (file
 * header); nothing for any other event, or with no such card held. Called as the event's interrupt window passes its
 * "would" tier, and again at its apply step. True when a card was spent: the event's frame changed, and the discard may
 * have been announced above it, so the caller runs its own frame again.
 */
export function applyActivationStatuses(ctx: Ctx, frameId: FrameId): boolean {
  const frame = findFrame(ctx.state, frameId);
  if (frame?.kind !== "event" || frame.cancelled) return false;
  const event = frame.event;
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
  if (event.kind === "attack" && event.basic && !event.additionalResolution) {
    const stat = (frame.vars.useThw ?? 0) > 0 ? "thw" : "atk";
    return applyStatusesToBasicPower(ctx, event.attackerInstanceId, "attack", stat, event.playerId, frameId);
  }
  if (event.kind === "thwart" && event.basic) {
    const id = event.thwarterInstanceId;
    const bonus = activationBonusOf(getInstance(ctx.state, id)?.statuses);
    const stat = event.useAtk ? "atk" : "thw";
    if (!applyStatusesToBasicPower(ctx, id, "thwart", stat, event.playerId, frameId)) return false;
    // A divided basic thwart's shares were fixed as the command was made (`divided-basic-attack.ts` header), so the
    // change to THW reaches the share resolving first. Engine reading; no source on a THW changed after the division.
    updateFrame(ctx, frameId, (f) =>
      f.kind === "event" && f.event.kind === "thwart" && typeof f.event.amount === "number"
        ? { ...f, event: { ...f.event, amount: Math.max(0, f.event.amount + bonus) } }
        : f,
    );
    return true;
  }
  if (event.kind === "basicRecovery")
    return applyStatusesToBasicPower(ctx, event.characterInstanceId, "recover", "rec", event.playerId, frameId);
  return false;
}
