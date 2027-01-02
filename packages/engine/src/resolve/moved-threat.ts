/**
 * A move of threat (`EffectSpec moveThreat`) is a removal, then a placement waiting beneath it. RRG 1.8 "Move" (p. 30):
 * the threat placed is the threat that left its scheme, so a removal cancelled, stopped or reduced in its window places
 * no more than it took.
 */

import { type Ctx, findFrame, setFrame } from "../ctx.js";
import type { FrameId } from "../ids.js";
import type { Vars } from "../stack.js";
import { addFrameVars } from "./frames.js";

/** On the move's placement while its removal resolves: how much of the threat to place has not left its scheme yet. */
const NOT_LEFT = "_move.notLeft";

/** The vars a move's placement waits with, for the whole move to leave its scheme. */
export const awaitingMovedThreat = (amount: number): Vars => ({ [NOT_LEFT]: amount });

/** `amount` of the move's threat has left its scheme: by its removal, or by one replacing that removal. */
export const noteMovedThreatLeft = (ctx: Ctx, placementFrameId: FrameId | undefined, amount: number): void =>
  addFrameVars(ctx, placementFrameId, { [NOT_LEFT]: -amount });

/** The move's placement places `less` threat; one left with none never happens (no "after threat is placed" window). */
export function placeLessMovedThreat(ctx: Ctx, placementFrameId: FrameId | undefined, less: number): void {
  const placement = placementFrameId && findFrame(ctx.state, placementFrameId);
  if (!placement || placement.kind !== "event" || placement.event.kind !== "placeThreat" || placement.cancelled) return;
  const left = Math.max(0, placement.event.amount - less);
  setFrame(ctx, {
    ...placement,
    event: { ...placement.event, amount: left },
    ...(left === 0 ? { cancelled: true } : {}),
  });
}

/** The move's removal is over: what did not leave is not placed. Returns whether all of it left. */
export function settleMovedThreat(ctx: Ctx, placementFrameId: FrameId | undefined): boolean {
  const placement = placementFrameId && findFrame(ctx.state, placementFrameId);
  if (!placement || placement.kind !== "event") return true;
  const { [NOT_LEFT]: notLeft = 0, ...vars } = placement.vars;
  setFrame(ctx, { ...placement, vars });
  if (notLeft <= 0) return true;
  placeLessMovedThreat(ctx, placementFrameId, notLeft);
  return false;
}
