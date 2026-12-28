/**
 * The engaged minions as tiles of their pictures, laid as the player chose (`view/minion-layout.ts`): a row, a grid, or a
 * closed stack that opens out. Each card answers a press, the keys, the pad and hover as anywhere else.
 */

import type { InstanceId } from "@mc/engine";
import type { CharacterPanel } from "../../../view/board-model.js";
import type { Rect } from "../../../view/layout.js";
import { minionRects } from "../../../view/minion-layout.js";
import type { BoardDrawContext } from "../context.js";
import { choosingAmong } from "./play-area.js";
import { drawStack } from "./stacks.js";

export interface ChosenMinion {
  readonly id: InstanceId;
  readonly panel: CharacterPanel;
  readonly paint: (ctx: BoardDrawContext, at: Rect) => void;
}

/** Draws `minions` in `area` as `ctx.minions` asks. */
export function drawChosenMinions(ctx: BoardDrawContext, area: Rect, minions: readonly ChosenMinion[]): void {
  const { choice, compact } = ctx.minions!;
  // While the game asks to choose among them, every one lies out where it can be chosen.
  const asked = choosingAmong(
    ctx,
    minions.map((minion) => minion.panel),
  );
  const found = minionRects(asked && choice === "stack" ? "grid" : choice, area, minions.length, { compact });
  const tiles = { slots: found.slots, rows: 2, scrolls: false };
  if (found.mode === "stack" && drawStack(ctx, area, minions, { group: "enemies", kind: "numbered", tiles })) return;
  minions.forEach((minion, index) => minion.paint(ctx, found.slots[index]!));
}
