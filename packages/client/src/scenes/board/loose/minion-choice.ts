/**
 * The engaged minions laid as the player chose (`view/minion-layout.ts`): whole cards in a row or a grid, tiles of their
 * pictures, or a closed stack that opens out. Each card answers a press, the keys, the pad and hover as anywhere else.
 */

import { CARD_ASPECT, type Rect } from "../../../view/layout.js";
import type { CharacterPanel } from "../../../view/board-model.js";
import { minionRects } from "../../../view/minion-layout.js";
import { drawCharacter } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { tileDim } from "../selection.js";
import { drawEngagedChip } from "../zones.js";
import { choosingAmong } from "./play-area.js";
import { drawOpened, drawStack } from "./stacks.js";
import { drawPictureTile, type PictureTileOptions } from "./tiles/picture-tile.js";
import { drawTilePlate } from "./tiles/tile-parts.js";
import { wholeCard } from "./tiles/whole-card.js";

export interface ChosenMinion {
  readonly panel: CharacterPanel;
  /** Its tile; a whole card is drawn from the panel. */
  readonly options?: PictureTileOptions;
  /** Drawn so in every choice: another villain who is down. */
  readonly paint?: (ctx: BoardDrawContext, at: Rect) => void;
  /** It may say whom it is engaged with over its card. */
  readonly engaged?: Parameters<typeof drawEngagedChip>[2];
}

/** Draws `minions` in `area` as `ctx.minions` asks; `headroom` is what their chips hang in over each row. */
export function drawChosenMinions(
  ctx: BoardDrawContext,
  area: Rect,
  minions: readonly ChosenMinion[],
  { headroom = 0, chipRows = 1 }: { readonly headroom?: number; readonly chipRows?: number } = {},
): void {
  const table = ctx.minions!;
  const tile = (minion: ChosenMinion) => (at: BoardDrawContext, rect: Rect) =>
    minion.paint ? minion.paint(at, rect) : drawPictureTile(at, rect, minion.panel, minion.options);
  // A table with no row of its own for an opened group opens the stack where it lies.
  const here: BoardDrawContext = ctx.toggleGroup
    ? ctx
    : {
        ...ctx,
        toggleGroup: (group) => ctx.stacks.toggle(group),
        ...(table.choice === "stack" && ctx.stacks.opened === "enemies"
          ? { opened: { group: "enemies" as const, rect: area } }
          : {}),
      };
  if (here.opened?.group === "enemies") {
    drawOpened(
      here,
      "enemies",
      minions.map((minion) => wholeCard(minion.panel)),
      CARD_ASPECT,
    );
    return;
  }
  // While the game asks to choose among them, every one lies out where it can be chosen.
  const asked = choosingAmong(
    ctx,
    minions.map((minion) => minion.panel),
  );
  const found = minionRects(asked && table.choice === "stack" ? "grid" : table.choice, area, minions.length, {
    compact: table.compact,
    // A compact table's tiles say on themselves what a whole card says over it.
    headroom: table.compact ? 0 : headroom,
  });
  if (found.mode === "stack") {
    const cards = minions.map((minion) => ({ id: minion.panel.instanceId, paint: tile(minion) }));
    const tiles = { slots: found.slots, rows: 2, scrolls: false };
    if (drawStack(here, area, cards, { group: "enemies", kind: "numbered", tiles })) return;
  }
  const chips: (() => void)[] = [];
  minions.forEach((minion, index) => {
    const slot = found.slots[index]!;
    if (!found.whole || minion.paint) return tile(minion)(ctx, slot);
    // A keyword the card had no room for under its art rides on the chip above it.
    let dropped: string | undefined;
    drawCharacter(ctx, slot, minion.panel, {
      shape: "card",
      exhaustTilt: true,
      onTagDropped: (tag) => (dropped = tag),
    });
    const { engaged } = minion;
    const chipped = headroom > 0 && !!engaged;
    if (chipped) chips.push(() => drawEngagedChip(ctx, slot, engaged, dropped, chipRows));
    drawUnsaid(ctx, slot, minion.panel, chipped ? undefined : dropped);
  });
  // After every card, so a chip wider than its own card is never covered by the next one.
  for (const chip of chips) chip();
}

/** What a small card dropped, on plates over its picture: a keyword, and how many cards are attached to it. */
function drawUnsaid(ctx: BoardDrawContext, card: Rect, panel: CharacterPanel, keyword: string | undefined): void {
  const hidden = panel.attachments.filter((one) => !ctx.frame.hitRects.has(one.instanceId)).length;
  const words = [...(keyword ? [keyword] : []), ...(hidden > 0 ? [`+${hidden}`] : [])];
  words.forEach((said, index) => {
    const at = { x: card.x + 2, y: card.y + card.height * 0.5 + index * 18, width: card.width - 4, height: 16 };
    drawTilePlate(ctx.scene, at, said, "note", tileDim(ctx.controller.selection, panel.instanceId));
  });
}
