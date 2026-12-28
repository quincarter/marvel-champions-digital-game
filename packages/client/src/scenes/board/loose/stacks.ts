/**
 * A crowded group of cards as a closed stack (`view/stack-fan.ts`): the front card, and beside it a strip of each other
 * one. A sideways swipe anywhere on it thumbs through the cards, a press on a strip brings that card forward, and the
 * keyboard or pad does so by coming to it.
 */

import type { InstanceId } from "@mc/engine";
import type { ArtSource } from "../../../art/art-source.js";
import { signal, surface } from "../../../tokens.js";
import { fillCardShape, strokeCardShape } from "../../../ui/card-frame.js";
import { bindDragSurface } from "../../../ui/hold-target.js";
import type { RowDrag } from "../../../view/hand-scroll.js";
import type { Rect } from "../../../view/layout.js";
import { backToFront, closedStack, everyTile, Thumb, type StackKind } from "../../../view/stack-fan.js";
import type { StackGroup } from "../../../view/stack-state.js";
import type { TileRows } from "../../../view/tile-rows.js";
import type { BoardDrawContext } from "../context.js";
import { focusKey, tileDim } from "../selection.js";
import { slidesAs } from "../slide-tag.js";
import { drawTileArt } from "./tiles/tile-parts.js";

export interface StackedCard {
  readonly id: InstanceId;
  readonly paint: (ctx: BoardDrawContext, rect: Rect) => void;
  /**
   * The same behind the front one: `shown` is what the card over it leaves of `rect`. Without it the card is painted
   * in `shown`, so its number stays in sight.
   */
  readonly paintStrip?: (ctx: BoardDrawContext, rect: Rect, shown: Rect) => void;
}

export interface StackPlace {
  readonly group: StackGroup;
  readonly kind: StackKind;
  /** How the cards would lie as tiles: kept while they fit in one row. */
  readonly tiles: TileRows;
}

/**
 * Draws `cards` as a stack in `area` or, where even that has no room, as tiles small enough for all of them. False
 * where a row of tiles holds them: the caller draws that.
 */
export function drawStack(
  ctx: BoardDrawContext,
  area: Rect,
  cards: readonly StackedCard[],
  place: StackPlace,
): boolean {
  const { group, kind, tiles } = place;
  if (cards.length < 2 || (tiles.rows === 1 && !tiles.scrolls)) return false;
  const ids = cards.map((card) => card.id);
  const front = ctx.stacks.frontOf(group, ids, ctx.focusedAmong(ids));
  const lie = closedStack(area, cards.length, front, kind);
  if (!lie) {
    if (!tiles.scrolls || kind !== "numbered") return false;
    everyTile(area, cards.length).forEach((at, index) => cards[index]!.paint(ctx, at));
    return true;
  }
  const drag = thumbDrag(ctx, group, ids, front);
  const ground = ctx.scene.add.zone(area.x, area.y, area.width, area.height).setOrigin(0, 0).setInteractive();
  bindDragSurface(ctx.scene, ground, drag);
  const at = new Map(lie.map((card) => [card.index, card]));
  const frontPlace = at.get(front)!.shown;
  for (const index of backToFront(cards.length, front)) {
    const place = at.get(index);
    if (!place) {
      // Out of sight, but the keyboard comes to it past the last strip, which brings it forward.
      ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: ids[index]! }), frontPlace);
      ctx.frame.hitRects.set(ids[index]!, frontPlace);
      continue;
    }
    const { rect, shown, front: inFront } = place;
    const { id, paint, paintStrip: strip } = cards[index]!;
    const from = ctx.scene.children.list.length;
    if (!inFront) ctx.frame.cardActivate.set(id, () => ctx.stacks.bring(group, id, index));
    const cardCtx: BoardDrawContext = {
      ...ctx,
      rowDrag: drag,
      makeTapTarget: (target, target_, onTap, _drag, onHover, clip, modeTap, host) => {
        // A strip is one press: what lies on the card is pressed once the card is in front.
        if (inFront || target_ === id) ctx.makeTapTarget(target, target_, onTap, drag, onHover, clip, modeTap, host);
      },
    };
    if (inFront) paint(cardCtx, rect);
    else if (strip) strip(cardCtx, rect, shown);
    else paint(cardCtx, shown);
    slidesAs(ctx.scene, from, id);
  }
  return true;
}

/** Begun afresh by each press, and kept through the redraw each card brings: the press outlives the zone it began on. */
function thumbDrag(ctx: BoardDrawContext, group: StackGroup, ids: readonly InstanceId[], front: number): RowDrag {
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
  card: { readonly id: InstanceId; readonly art: ArtSource | null; readonly dark: boolean; readonly usable: boolean },
): void {
  const { scene, controller } = ctx;
  const { id } = card;
  ctx.frame.hitRects.set(id, shown);
  ctx.frame.hoverSizeRects.set(id, shown);
  fillCardShape(scene.add.graphics().fillStyle(surface.ink.hex, 1), rect);
  drawTileArt(ctx, rect, card.art, tileDim(controller.selection, id));
  const over = scene.add.graphics();
  if (card.dark) fillCardShape(over.fillStyle(surface.ink.hex, 0.62), rect);
  const edge = card.usable ? signal.caution.hex : surface.ink.hex;
  strokeCardShape(over.lineStyle(card.usable ? 2.5 : 1.5, edge, 1), rect);
  ctx.makeTapTarget(shown, id, () => controller.onCharacterTap(id));
}
