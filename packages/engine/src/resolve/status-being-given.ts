/**
 * The "would gain a status card" interrupt window in front of an effect's give (`TriggerEvent statusBeingGiven`,
 * docs/phase7-wave9.md §3.33): "Forced Interrupt: When attached enemy would gain a confused or stunned status card,
 * discard this card instead" (Solid Sound Constructs, `aos` 50144). RRG 1.8 "'Would'" (p. 48), "Replacement Effect"
 * (p. 37), "Status Cards" (p. 41).
 */

import type { EngineDeps } from "../abilities.js";
import { COST_NOT_PAID_VAR } from "../cost-damage.js";
import type { Ctx } from "../ctx.js";
import { discardOpposingStatus, giveStatus, opposingStatusHeld, type StatusGiver } from "../effects.js";
import type { FrameId, InstanceId } from "../ids.js";
import { canTakeStatus } from "../keywords.js";
import { statusesHeld } from "../statuses.js";
import { getInstance } from "../query.js";
import { cardsInPlay } from "../select.js";
import type { StatusName } from "../spec.js";
import type { TriggerEvent } from "../trigger-events.js";
import { addFrameVars, pushEvents } from "./frames.js";
import { announceStatusDiscarded } from "./status-discarded.js";
import { markPreThenUnresolved } from "./then.js";
import { heard } from "./triggers.js";

type BeingGiven = Extract<TriggerEvent, { kind: "statusBeingGiven" }>;

const LISTENS_FOR_STATUS_BEING_GIVEN = new WeakMap<EngineDeps, boolean>();

/**
 * Whether any ability in the registry triggers on `statusBeingGiven`; cached per registry. Status cards are given in
 * every game, so nothing is read or announced for a registry with no such ability.
 */
function listensForStatusBeingGiven(deps: EngineDeps): boolean {
  const cached = LISTENS_FOR_STATUS_BEING_GIVEN.get(deps);
  if (cached !== undefined) return cached;
  const listens = Object.values(deps.abilities).some((definition) => {
    const trigger = definition.trigger;
    if (!("on" in trigger) || !trigger.on) return false;
    const kinds = typeof trigger.on.on === "string" ? [trigger.on.on] : trigger.on.on;
    return kinds.includes("statusBeingGiven");
  });
  LISTENS_FOR_STATUS_BEING_GIVEN.set(deps, listens);
  return listens;
}

/** One status card an effect gives: `count` of them to `id` (a steady character can be given two at once). */
export interface StatusGive {
  readonly instanceId: InstanceId;
  readonly count: number;
}

/**
 * Gives the status cards of one effect, in order, each through a `statusBeingGiven` event when an ability hears it,
 * else at once as before (`giveStatus`). Like every other optional announcement the event goes on the stack only when
 * an ability could react (`heard`), and only for a card the character has room for (`canTakeStatus`): a give that
 * would place nothing is not about to happen. The exception is a character that already holds all it can of the type
 * (`holdsAllItCan`): its give is announced marked `noRoom`, which only an "already has" interrupt hears. Once one card
 * of the effect waits for its window, the cards after it wait behind it, so they land in the order the effect named
 * them (as `tuckOrAnnounce`).
 *
 * Returns how many cards were given at once. `countOn` is the giving frame's "given this way" variable
 * (`<bind>.amount`): the caller adds the returned number to it, and each waiting card raises it by one if it lands
 * (`applyStatusBeingGiven`), before the giving ability's next effect reads it.
 *
 * `givingFrameId`: the giving effect's frame. Each card it names that is not given (no room for it, RRG 1.8 "Status
 * Cards", p. 41; or replaced in its window, `statusGiveNotMade`) leaves that effect not fully resolved, so a later
 * "then" is skipped (RRG 1.8 "'Then'", p. 44). MC65 FAQ p. 18: "Place 3 threat … and stun your identity" with the
 * identity already stunned does not flip the card. Read when the card would land, never before its window.
 */
export function giveStatusOrAnnounce(
  ctx: Ctx,
  gives: readonly StatusGive[],
  status: StatusName,
  by: StatusGiver,
  countOn?: { readonly frameId: FrameId; readonly name: string },
  givingFrameId?: FrameId,
): number {
  const cards = gives.flatMap(({ instanceId, count }) => Array.from({ length: count }, () => ({ instanceId, status })));
  return giveInOrder(ctx, cards, by, { ...(countOn ? { countOn } : {}), ...(givingFrameId ? { givingFrameId } : {}) });
}

/**
 * The status cards a cost gives (`AbilityCost.giveStatus`, `giveStatuses`; #1217), in order, each through the same
 * `statusBeingGiven` window as an effect's give (RRG 1.8 "Initiating Abilities", p. 24, step 5: interrupts to a cost
 * resolve before it is paid; vulnerable's Forced Interrupt, p. 48, included). `costFor`: the ability's or card's frame
 * the cost pays for; a card not given after all (replaced in its window, or no room left for it) marks it unpaid
 * (`statusGiveNotMade`). The mark skips an ability's effects and abandons a card's play: an event or a non-event
 * card alike is not played and is discarded (`resolve/play-card.ts abandonUnpaidPlay`, #1235); a held-back form
 * change, basic power or attack is cancelled before its window (`resolve/event.ts unpaidCostStops`). Null: no frame to
 * mark (a stunned attempt's additional attack cost), and the windows open all the same (#1235).
 */
export function giveStatusesAsCost(
  ctx: Ctx,
  cards: readonly { readonly instanceId: InstanceId; readonly status: StatusName }[],
  by: StatusGiver,
  costFor: FrameId | null,
): void {
  giveInOrder(ctx, cards, by, costFor ? { costFor } : {});
}

/** Whether `givenOpposite` would replace this give: for a waiting one, asked as its window would open. */
export const givesAgainstOpposite = (ctx: Ctx, event: BeingGiven): boolean =>
  opposingStatusHeld(ctx.state, event.instanceId, event.status) !== null &&
  canTakeStatus(ctx.state, event.instanceId, event.status, ctx.deps, event.sourceInstanceId);

/**
 * The character holds the opposite of the card it would be given (weakened and empowered, `statuses.ts`): that one is
 * discarded instead, so this give was not made (`statusGiveNotMade`). True when it was replaced that way.
 */
export function givenOpposite(ctx: Ctx, event: BeingGiven): boolean {
  const discarded = discardOpposingStatus(ctx, event.instanceId, event.status, event.sourceInstanceId);
  if (discarded.length === 0) return false;
  statusGiveNotMade(ctx, event);
  announceStatusDiscarded(ctx, discarded);
  return true;
}

type GiveMarks = Pick<BeingGiven, "countOn" | "givingFrameId" | "costFor">;

function giveInOrder(
  ctx: Ctx,
  cards: readonly { readonly instanceId: InstanceId; readonly status: StatusName }[],
  by: StatusGiver,
  marks: GiveMarks,
): number {
  const listens = listensForStatusBeingGiven(ctx.deps);
  const waiting: TriggerEvent[] = [];
  let given = 0;
  for (const { instanceId, status } of cards) {
    const room = canTakeStatus(ctx.state, instanceId, status, ctx.deps, by.sourceInstanceId);
    const event: BeingGiven = {
      kind: "statusBeingGiven",
      instanceId,
      status,
      sourceInstanceId: by.sourceInstanceId,
      playerId: by.playerId,
      ...(by.replacing ? { replacing: true as const } : {}),
      ...marks,
      ...(room ? {} : { noRoom: true as const }),
    };
    // A status card's "discard this card instead" comes before any ability's interrupt to the give ("Status card
    // abilities have timing priority over all conflicting triggered abilities", RRG 1.8 "Status Cards", p. 41).
    if (waiting.length === 0 && givenOpposite(ctx, event)) continue;
    const waits =
      waiting.length > 0 ||
      (listens && (room || holdsAllItCan(ctx, instanceId, status)) && heard(ctx.state, ctx.deps, event));
    if (waits) waiting.push(event);
    else if (giveStatus(ctx, instanceId, status, by)) given += 1;
    else statusGiveNotMade(ctx, event);
  }
  if (waiting.length > 0) pushEvents(ctx, waiting);
  return given;
}

/**
 * The character is in play and already holds a status card of this type, where the caller has found no room for
 * another (RRG 1.8 "Status Cards", p. 41). Such a give places nothing, but it is still attempted, and "When a tough
 * status card would be given to Doctor Doom while he already has a tough status card, … instead" (Reflection Spell,
 * issue #1224) answers it: it is announced only when a pattern that asks for it (`EventPattern.alreadyHasStatus`)
 * hears it, so a game without one keeps its log, its state and its replay. Uncancelled, it still places nothing
 * (`applyStatusBeingGiven`).
 *
 * On purpose it does not ask why `canTakeStatus` refused the card: at capacity, or a "cannot be stunned" rule on a
 * character that already holds one. Either way the character "already has" one, which is all the card's text reads.
 */
function holdsAllItCan(ctx: Ctx, instanceId: InstanceId, status: StatusName): boolean {
  const held = statusesHeld(getInstance(ctx.state, instanceId)?.statuses, status);
  return held > 0 && cardsInPlay(ctx.state).includes(instanceId);
}

/**
 * A waiting give as its window would open, or null when it is no longer about to happen. With room for the card (RRG
 * 1.8 p. 41) it is the plain give, as before. With none, it goes on only if the character holds all it can and an
 * "already has" interrupt hears it, marked `noRoom` so no other pattern does (`resolve/triggers.ts`). The same event
 * object comes back when nothing changed, so the caller can tell whether to re-stamp its frame. Dropping the mark when
 * room has come back is defensive: no card in the pool yet takes a status card away between a marked give's
 * announcement and its window, so no test reaches that branch.
 */
export function statusGiveAtWindow(ctx: Ctx, event: BeingGiven): BeingGiven | null {
  if (canTakeStatus(ctx.state, event.instanceId, event.status, ctx.deps, event.sourceInstanceId)) {
    if (!event.noRoom) return event;
    const { noRoom: _noRoom, ...plain } = event;
    return plain;
  }
  if (!holdsAllItCan(ctx, event.instanceId, event.status)) return null;
  const marked: BeingGiven = event.noRoom ? event : { ...event, noRoom: true };
  return heard(ctx.state, ctx.deps, marked) ? marked : null;
}

/**
 * A `statusBeingGiven` whose interrupts have resolved: the card is given now. Returns whether one was placed; an
 * interrupt that filled the character's room, or took it out of play, leaves nothing to give.
 */
export function applyStatusBeingGiven(ctx: Ctx, event: BeingGiven): boolean {
  const by: StatusGiver = {
    sourceInstanceId: event.sourceInstanceId,
    playerId: event.playerId,
    ...(event.replacing ? { replacing: true as const } : {}),
  };
  if (givenOpposite(ctx, event)) return false;
  if (!giveStatus(ctx, event.instanceId, event.status, by)) {
    statusGiveNotMade(ctx, event);
    return false;
  }
  if (event.countOn) addFrameVars(ctx, event.countOn.frameId, { [event.countOn.name]: 1 });
  return true;
}

/**
 * A waiting give that placed nothing: its character lost the room for it, or an interrupt replaced it ("discard this
 * card instead", Solid Sound Constructs, `aos` 50144). Either way the giving effect did not fully resolve. That a
 * replaced give did not resolve is an engine reading of RRG 1.8 "'Then'" (p. 44) with "Replacement Effect" (p. 37):
 * the specified effect was replaced, not applied, as a cancelled attack or reveal is reported (`resolve/then.ts`).
 *
 * A card given as a cost (`costFor`) that is not given leaves the cost unpaid: the ability's effects do not resolve,
 * and whatever else was done while paying stays done (an event card stays discarded). The owner's decision
 * (#1217, 2026-12-05, A; no official source covers status cards): FFG ruling, April 2025 (Target Spotter, docs/rulings/post-rrg-1-6/09-april-2025.md), and
 * RRG 1.8 "Cost" (p. 13), a cost of damage that is not all taken is not paid.
 */
export function statusGiveNotMade(ctx: Ctx, event: BeingGiven): void {
  markPreThenUnresolved(ctx, event.givingFrameId, "statusNotGiven", event.instanceId);
  if (event.costFor) addFrameVars(ctx, event.costFor, { [COST_NOT_PAID_VAR]: 1 });
}
