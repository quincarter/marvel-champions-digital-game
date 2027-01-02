/**
 * What a group of cards that fans out (`card-group.ts`) is drawn with: its heading's height, the swipe that thumbs
 * through it closed, and a covered card's strip.
 */

import { ownArt } from "../card-lift.js";
import { GROUP_HEADING } from "../../../view/card-group.js";
import type { InstanceId } from "@mc/engine";
import type { ArtSource } from "../../../art/art-source.js";
import { signal, surface } from "../../../tokens.js";
import { fillCardShape, strokeCardShape } from "../../../ui/card-frame.js";
import type { RowDrag } from "../../../view/hand-scroll.js";
import type { Rect } from "../../../view/layout.js";
import { Thumb } from "../../../view/stack-fan.js";
import type { FrontKey } from "../../../view/stack-state.js";
import { makeAttachedTap } from "../character-panel.js";
import type { BoardDrawContext, BoardFrame } from "../context.js";
import { tagCard, tagDark, taggedSince, tagPictureOver } from "./card-parts.js";
import { drawTileArt } from "./tiles/tile-parts.js";

/** Over a group's cards. */
export const HEADING = GROUP_HEADING;

/** What the next draw has to destroy, also of something drawn for looks only. */
const DESTROYED: ReadonlySet<string> = new Set<keyof BoardFrame>(["buttons", "rings", "masks", "regions"]);

const copyOf = (value: unknown): unknown => {
  if (value instanceof Map) return new Map(value);
  if (value instanceof Set) return new Set(value);
  return Array.isArray(value) ? [...value] : value;
};

/** `frame` with notes of its own, so that what is drawn for looks only leaves the table's own alone. */
export function ownNotes(frame: BoardFrame): BoardFrame {
  const copies = Object.entries(frame).map(([key, value]) => [key, DESTROYED.has(key) ? value : copyOf(value)]);
  return Object.fromEntries(copies) as BoardFrame;
}

/** Nothing in `drawn` answers a press or a mouse any more, whoever registered it. */
export function unpressable(drawn: Phaser.GameObjects.Container): void {
  for (const made of drawn.list) {
    if (made.input) made.disableInteractive();
    if ("list" in made) unpressable(made as Phaser.GameObjects.Container);
  }
}

/** Begun afresh by each press, and kept through the redraw each card brings: the press outlives the zone it began on. */
export function thumbDrag(ctx: BoardDrawContext, group: FrontKey, ids: readonly InstanceId[], front: number): RowDrag {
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

interface PaintedCard {
  readonly id: InstanceId;
  readonly art: ArtSource | null;
  readonly dark: boolean;
  readonly usable: boolean;
}

/** How dark an exhausted card is there. */
const STRIP_DARK = 0.62;

/** A card too small for words: its picture, dark once exhausted, with a gold edge while it can be used. No press. */
export function paintCardFace(
  ctx: BoardDrawContext,
  rect: Rect,
  shown: Rect,
  card: PaintedCard,
  /** Draws the picture where it is not cut as a card's is, and gives it back; null where it has none or tags its own. */
  picture?: () => Phaser.GameObjects.Image | null,
): void {
  const { scene } = ctx;
  const { id } = card;
  ctx.frame.hitRects.set(id, shown);
  ctx.frame.hoverSizeRects.set(id, shown);
  const from = scene.children.list.length;
  const ground = (g: Phaser.GameObjects.Graphics, at: Rect): void => {
    fillCardShape(g.fillStyle(surface.ink.hex, 1), at);
  };
  const edge = (g: Phaser.GameObjects.Graphics, at: Rect): void => {
    strokeCardShape(g.lineStyle(card.usable ? 2.5 : 1.5, card.usable ? signal.caution.hex : surface.ink.hex, 1), at);
  };
  const under = scene.add.graphics();
  ground(under, rect);
  const art = picture ? picture() : drawTileArt(ctx, rect, card.art);
  if (!taggedSince(scene, from)) tagCard(art, rect, ground, under);
  const over = scene.add.graphics();
  if (card.dark) {
    fillCardShape(over.fillStyle(surface.ink.hex, STRIP_DARK), rect);
    tagDark(scene, from, { alpha: STRIP_DARK, grow: 0, all: false });
  }
  edge(over, rect);
  tagPictureOver(scene, from, edge, over, under);
  ownArt(ctx.frame, scene, id, from);
}

/** `paintCardFace` with the card's own press. */
export function paintStrip(
  ctx: BoardDrawContext,
  rect: Rect,
  shown: Rect,
  /** `host`: the card it hangs on, which answers a target only it can. */
  card: PaintedCard & { readonly host?: InstanceId },
  picture?: () => Phaser.GameObjects.Image | null,
): void {
  const { id } = card;
  paintCardFace(ctx, rect, shown, card, picture);
  const press = (): void => ctx.controller.onCharacterTap(id);
  if (card.host) makeAttachedTap(ctx, shown, id, card.host, press);
  else ctx.makeTapTarget(shown, id, press);
}
