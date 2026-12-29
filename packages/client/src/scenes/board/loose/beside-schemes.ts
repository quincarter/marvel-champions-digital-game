/** Draws what lies beside the schemes and says what is left for them (`view/beside-schemes.ts` hands out the room). */

import type { BoardModel, EnvironmentPanel } from "../../../view/board-model.js";
import {
  BESIDE_RANK,
  besideSchemesOf,
  besideSchemesRoom,
  followRow,
  type BesideSchemesInput,
  type BesideSchemesRoom,
} from "../../../view/beside-schemes.js";
import type { Rect } from "../../../view/layout.js";
import { wideTileFramed } from "../../../view/wide-tile.js";
import type { BoardDrawContext } from "../context.js";
import { drawWideTile } from "./wide-tile.js";

export function takeBesideSchemes(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  input: Omit<BesideSchemesInput, "mains" | "sides"> & {
    /** How far right a row of schemes laid in `rest` reaches. */
    readonly rowRight?: (rest: Rect) => number;
  },
): Omit<BesideSchemesRoom, "slots"> {
  const environments = besideSchemesOf(model.environments);
  if (environments.length === 0) return { rest: rect, strip: null, sideRow: null };
  const locations = model.environments.filter((each) => each.place === "location").length;
  const looks = environments.map((environment) => {
    const marks = ctx.tableMarks?.byCard.get(environment.instanceId) ?? [];
    const usable = ctx.controller.abilityLine(environment.instanceId) !== null;
    const framed = wideTileFramed(environment, usable && ctx.controller.selection.kind === "idle", marks, locations);
    const rank = framed
      ? BESIDE_RANK.now
      : environment.goal
        ? BESIDE_RANK.goal
        : marks.some((mark) => mark.kind === "villainSpot")
          ? BESIDE_RANK.villain
          : BESIDE_RANK.other;
    return { goal: environment.goal !== undefined, rank, framed };
  });
  const { slots, ...room } = besideSchemesRoom(rect, looks, {
    ...input,
    mains: 1 + model.extraMainSchemes.length,
    sides: model.sideSchemes.length,
  });
  const placed = input.rowRight ? followRow(slots, input.rowRight(room.rest)) : slots;
  placed.forEach((slot, index) => {
    if (!slot) return;
    drawWideTile(ctx, slot, environments[index]!, looks[index]!.framed);
    ctx.frame.drawnBySchemes.add(environments[index]!.instanceId);
  });
  return room;
}

/** The environments not already drawn by the schemes. */
export const withoutSchemesOwn = (model: BoardModel, drawn: ReadonlySet<string>): BoardModel =>
  drawn.size === 0
    ? model
    : { ...model, environments: model.environments.filter((e: EnvironmentPanel) => !drawn.has(e.instanceId)) };
