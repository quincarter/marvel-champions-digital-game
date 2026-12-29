/** Draws what lies beside the schemes and says what is left for them (`view/beside-schemes.ts` hands out the room). */

import type { BoardModel, EnvironmentPanel } from "../../../view/board-model.js";
import {
  besideItems,
  besideSchemesOf,
  besideSchemesRoom,
  followRow,
  type BesideSchemesInput,
  type BesideSchemesRoom,
} from "../../../view/beside-schemes.js";
import type { Rect } from "../../../view/layout.js";
import { wideTileFramed } from "../../../view/wide-tile.js";
import type { BoardDrawContext } from "../context.js";
import { drawCaptive } from "./captive-tile.js";
import { drawWideTile } from "./wide-tile.js";

/** The room `takeBesideSchemes` will give the schemes and what lies beside them, with nothing drawn. */
export const roomBesideSchemes = (
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  { across, shares, cardsAt, chips }: Omit<BesideSchemesInput, "mains" | "sides">,
): BesideSchemesRoom =>
  besideSchemesRoom(rect, besideItems(model, ctx.tableMarks?.byCard), {
    across,
    ...(shares ? { shares } : {}),
    ...(cardsAt ? { cardsAt } : {}),
    ...(chips ? { chips } : {}),
    mains: 1 + model.extraMainSchemes.length,
    sides: model.sideSchemes.length,
  });

export function takeBesideSchemes(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  input: Omit<BesideSchemesInput, "mains" | "sides"> & {
    /** How far right a row of schemes laid in `rest` reaches. */
    readonly rowRight?: (rest: Rect) => number;
  },
): Omit<BesideSchemesRoom, "slots"> {
  const captives = model.captives ?? [];
  const environments = besideSchemesOf(model.environments);
  if (captives.length + environments.length === 0) return { rest: rect, strip: null, sideRow: null };
  const locations = model.environments.filter((each) => each.place === "location").length;
  const framed = environments.map((environment) => {
    const marks = ctx.tableMarks?.byCard.get(environment.instanceId) ?? [];
    const usable = ctx.controller.abilityLine(environment.instanceId) !== null;
    return wideTileFramed(environment, usable && ctx.controller.selection.kind === "idle", marks, locations);
  });
  const { slots, ...room } = roomBesideSchemes(ctx, rect, model, input);
  const placed = input.rowRight ? followRow(slots, input.rowRight(room.rest)) : slots;
  // The captives' slots come first (`besideItems`).
  captives.forEach((captive, index) => drawCaptive(ctx, placed[index]!, captive));
  placed.slice(captives.length).forEach((slot, index) => {
    if (!slot) return;
    drawWideTile(ctx, slot, environments[index]!, framed[index]!);
    ctx.frame.drawnBySchemes.add(environments[index]!.instanceId);
  });
  return room;
}

/** The environments not already drawn by the schemes. */
export const withoutSchemesOwn = (model: BoardModel, drawn: ReadonlySet<string>): BoardModel =>
  drawn.size === 0
    ? model
    : { ...model, environments: model.environments.filter((e: EnvironmentPanel) => !drawn.has(e.instanceId)) };
