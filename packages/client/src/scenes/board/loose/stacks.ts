/**
 * What a group of cards that fans out (`card-group.ts`) is drawn with: its heading's height, the swipe that thumbs
 * through it closed, and a covered card's strip.
 */

import { GROUP_HEADING } from "../../../view/card-group.js";
import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import type { ArtSource } from "../../../art/art-source.js";
import { signal, surface } from "../../../tokens.js";
import { fillCardShape, strokeCardShape } from "../../../ui/card-frame.js";
import type { RowDrag } from "../../../view/hand-scroll.js";
import type { Rect } from "../../../view/layout.js";
import { Thumb } from "../../../view/stack-fan.js";
import type { StackGroup } from "../../../view/stack-state.js";
import { makeAttachedTap } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { tileDim } from "../selection.js";
import { drawTileArt } from "./tiles/tile-parts.js";

/** Over a group's cards. */
export const HEADING = GROUP_HEADING;
/** A thumb presses more than the heading's own height. */
export const HEADING_PRESS = 30;

/** `frame` with maps of its own, so that what is drawn for looks only leaves the table's own places alone. */
export function ownMaps(frame: BoardDrawContext["frame"]): BoardDrawContext["frame"] {
  const copies = Object.entries(frame).map(([key, value]) => [key, value instanceof Map ? new Map(value) : value]);
  return Object.fromEntries(copies) as BoardDrawContext["frame"];
}

/** Begun afresh by each press, and kept through the redraw each card brings: the press outlives the zone it began on. */
export function thumbDrag(
  ctx: BoardDrawContext,
  group: StackGroup,
  ids: readonly InstanceId[],
  front: number,
): RowDrag {
  let thumb = new Thumb(front, ids.length);
  return {
    onPress: () => {
      thumb = new Thumb(front, ids.length);
      return false;
    },
    onDrag: (deltaX) => {
      if (thumb.move(deltaX)) ctx.stacks.bring(group, ids[thumb.front]!, thumb.front);
    },
    onDragEnd: () => {},
  };
}

/** A strip too narrow for words: the card's picture, dark once exhausted, with a gold edge while it can be used. */
export function paintStrip(
  ctx: BoardDrawContext,
  rect: Rect,
  shown: Rect,
  card: {
    readonly id: InstanceId;
    readonly art: ArtSource | null;
    readonly dark: boolean;
    readonly usable: boolean;
    /** The card it hangs on, which answers a target only it can. */
    readonly host?: InstanceId;
  },
  /** Draws the picture where it is not cut as a card's is. */
  picture?: (dim: number) => void,
): void {
  const { scene, controller } = ctx;
  const { id } = card;
  ctx.frame.hitRects.set(id, shown);
  ctx.frame.hoverSizeRects.set(id, shown);
  fillCardShape(scene.add.graphics().fillStyle(surface.ink.hex, 1), rect);
  const dim = tileDim(controller.selection, id);
  if (picture) picture(dim);
  else drawTileArt(ctx, rect, card.art, dim);
  const over = scene.add.graphics();
  if (card.dark) fillCardShape(over.fillStyle(surface.ink.hex, 0.62), rect);
  const edge = card.usable ? signal.caution.hex : surface.ink.hex;
  strokeCardShape(over.lineStyle(card.usable ? 2.5 : 1.5, edge, 1), rect);
  const press = (): void => controller.onCharacterTap(id);
  if (card.host) makeAttachedTap(ctx, shown, id, card.host, press);
  else ctx.makeTapTarget(shown, id, press);
}
