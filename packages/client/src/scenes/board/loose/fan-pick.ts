/** A card in a fan answers as it does on the table, and shows the same: whether a press picks it, and how much it has. */

import type { InstanceId } from "@mc/engine";
import type { AreaFanEntry } from "../../scheme-fan.js";
import type { BoardDrawContext } from "../context.js";
import { answersOnTable, dimAlpha } from "../selection.js";

export function fanPick(
  ctx: BoardDrawContext,
  id: InstanceId,
): Pick<AreaFanEntry, "press" | "state" | "dim"> & { readonly lines: readonly string[] } {
  const selection = ctx.controller.selection;
  const share =
    selection.kind === "dividingPower"
      ? selection.choice.shares.find((each) => each.targetInstanceId === id)?.amount
      : undefined;
  return {
    press: () => {
      if (!ctx.controller.tapInMode(id)) ctx.controller.onCharacterTap(id);
    },
    // Ringed while the open decision can take it, dimmed while it cannot.
    state: answersOnTable(selection, id) ? "selected" : "rest",
    dim: dimAlpha(selection, id),
    lines: share ? [`× ${share}`] : [],
  };
}
