/**
 * A crowded group of cards as a closed stack (`view/stack-fan.ts`): the front card, and beside it a strip of each other
 * one. A sideways swipe anywhere on it thumbs through the cards, a press on a strip brings that card forward, and the
 * keyboard or pad does so by coming to it.
 */

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import type { ArtSource } from "../../../art/art-source.js";
import { t } from "../../../i18n/translate.js";
import { signal, surface, typeRole } from "../../../tokens.js";
import { fillCardShape, strokeCardShape } from "../../../ui/card-frame.js";
import { bindDragSurface } from "../../../ui/hold-target.js";
import { onTap } from "../../../ui/tap.js";
import { textStyle } from "../../../ui/theme.js";
import { fitText } from "../../../ui/widgets.js";
import type { RowDrag } from "../../../view/hand-scroll.js";
import type { Rect } from "../../../view/layout.js";
import { PLAY_GROUPS, type PlayGroup } from "../../../view/play-sheet.js";
import { backToFront, closedStack, everyTile, openFan, Thumb, type StackKind } from "../../../view/stack-fan.js";
import type { NamedGroup, StackGroup } from "../../../view/stack-state.js";
import type { TileRows } from "../../../view/tile-rows.js";
import { makeAttachedTap } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { focusKey, tileDim } from "../selection.js";
import { nameForSlide, slidesAs } from "../slide-tag.js";
import { clipFan } from "./hand-fan.js";
import { moveStack } from "./stack-motion.js";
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

/** One of an opened group's cards, painted whole. */
export interface WholeCard {
  readonly id: InstanceId;
  /** `shown` is what the cards over it leave of `rect`: its live number goes there. */
  readonly paint: (ctx: BoardDrawContext, rect: Rect, shown: Rect) => void;
}

/** Over a stack, and over the opened cards. */
export const HEADING = 18;
/** A thumb presses more than the heading's own height. */
export const HEADING_PRESS = 30;
const GROUP_WORDS = {
  schemes: "board.playGroup.schemes",
  enemies: "board.playGroup.enemies",
  ally: "board.playGroup.ally",
  support: "board.playGroup.support",
  upgrade: "board.playGroup.upgrade",
  other: "board.playGroup.other",
  attached: "board.tile.villainCardsTitle",
  environments: "board.tile.villainCardsTitle",
} as const satisfies Record<NamedGroup, string>;

export interface StackPlace {
  readonly group: NamedGroup;
  readonly kind: StackKind;
  /** How the cards would lie as tiles: kept while they fit in one row. */
  readonly tiles: TileRows;
  /** What a press on the front card does, where it is not opening the group into a row. */
  readonly open?: () => void;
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
  const open = place.open ?? (ctx.toggleGroup && (() => ctx.toggleGroup?.(group)));
  const motion = moveStack(ctx, group, ids, area, lie, front);
  // A card drawn only for the look of it while the stack slides: it answers nothing.
  const unpressed = (): BoardDrawContext => ({ ...ctx, makeTapTarget: () => {}, frame: ownMaps(ctx.frame) });
  for (const index of backToFront(cards.length, front)) {
    const slot = at.get(index);
    const { id, paint, paintStrip: strip } = cards[index]!;
    if (!slot) {
      // Out of sight, but the keyboard comes to it past the last strip, which brings it forward.
      ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: id }), frontPlace);
      ctx.frame.hitRects.set(id, frontPlace);
      const was = motion?.from(id);
      if (was && was.width > 0)
        motion!.card(id, was.x, () => (strip ? strip(unpressed(), was, was) : paint(unpressed(), was)));
      continue;
    }
    const { rect, shown, front: inFront } = slot;
    const from = ctx.scene.children.list.length;
    if (!inFront) ctx.frame.cardActivate.set(id, () => ctx.stacks.bring(group, id, index));
    else if (open) ctx.frame.cardActivate.set(id, open);
    const cardCtx: BoardDrawContext = {
      ...ctx,
      rowDrag: drag,
      makeTapTarget: (target, target_, onTap, _drag, onHover, clip, modeTap, host) => {
        // A strip is one press: what lies on the card is pressed once the card is in front.
        if (inFront || target_ === id) ctx.makeTapTarget(target, target_, onTap, drag, onHover, clip, modeTap, host);
      },
    };
    const draw = (): void => {
      if (inFront) paint(cardCtx, rect);
      else if (strip) strip(cardCtx, rect, shown);
      else paint(cardCtx, shown);
    };
    // The card that was in front goes on looking so while its place narrows.
    const was =
      !inFront && motion && motion.from(id).width > shown.width + 1
        ? () => paint(unpressed(), { ...area, x: shown.x, width: frontPlace.width })
        : undefined;
    if (motion) motion.card(id, shown.x, draw, was);
    else draw();
    slidesAs(ctx.scene, from, id);
  }
  return true;
}

/** `frame` with maps of its own, so that what is drawn for looks only leaves the table's own places alone. */
export function ownMaps(frame: BoardDrawContext["frame"]): BoardDrawContext["frame"] {
  const copies = Object.entries(frame).map(([key, value]) => [key, value instanceof Map ? new Map(value) : value]);
  return Object.fromEntries(copies) as BoardDrawContext["frame"];
}

/**
 * An opened group in its own row (`BoardLayout.opened`): its heading with Close at the end, and under it the whole
 * cards, leaning over one another like the hand. The one in front stands straight. A press brings a card forward, a
 * press on the front one opens it to read, and a sideways swipe thumbs through them as on the closed stack.
 */
export function drawOpened(
  ctx: BoardDrawContext,
  group: NamedGroup,
  cards: readonly WholeCard[],
  aspect: number,
): void {
  const at = ctx.opened?.group === group ? ctx.opened.rect : null;
  if (!at || cards.length === 0) return;
  drawGroupHeading(ctx, { ...at, height: HEADING }, group, cards.length, true);
  const area: Rect = { ...at, y: at.y + HEADING, height: at.height - HEADING };
  const ids = cards.map((card) => card.id);
  const front = ctx.stacks.frontOf(group, ids, ctx.focusedAmong(ids));
  // Only your own cards that are no allies may scroll out of sight: the others' numbers stay (READ FIRST, issue 659).
  const scrolls = group === "upgrade" || group === "support" || group === "other";
  const fan = openFan(area, cards.length, front, aspect, scrolls);
  // A fan wider than its row lies so that the front card and those next to it show.
  const ahead = fan.cards[front]!.rect;
  const scroll = Math.max(0, Math.min(fan.over, ahead.x + ahead.width / 2 - area.x - area.width / 2));
  const moved = (rect: Rect): Rect => ({ ...rect, x: rect.x - scroll });
  const inRow = ({ x, width, ...rest }: Rect): Rect => {
    const left = Math.max(area.x, x);
    return { ...rest, x: left, width: Math.max(0, Math.min(area.x + area.width, x + width) - left) };
  };
  const drag = thumbDrag(ctx, group, ids, front);
  const ground = ctx.scene.add.zone(area.x, area.y, area.width, area.height).setOrigin(0, 0).setInteractive();
  bindDragSurface(ctx.scene, ground, drag);
  const { scene } = ctx;
  const layer = scene.add.container(0, 0);
  for (const index of backToFront(cards.length, front)) {
    const { rect, shown, angle, front: inFront } = fan.cards[index]!;
    const { id, paint } = cards[index]!;
    const seen = inRow(moved(shown));
    if (!inFront) ctx.frame.cardActivate.set(id, () => ctx.stacks.bring(group, id, index));
    const from = scene.children.list.length;
    if (seen.width > 0)
      paint(
        {
          ...ctx,
          rowDrag: drag,
          makeTapTarget: (target, target_, onTap, _drag, onHover, clip, modeTap, host) => {
            if (inFront || target_ === id)
              ctx.makeTapTarget(target, target_, onTap, drag, onHover, clip, modeTap, host);
          },
        },
        moved(rect),
        moved(shown),
      );
    const drawn = scene.children.list.slice(from) as (Phaser.GameObjects.GameObject & { x: number; y: number })[];
    const foot = { x: rect.x - scroll + rect.width / 2, y: rect.y + rect.height / 2 };
    for (const child of drawn) {
      child.x -= foot.x;
      child.y -= foot.y;
    }
    const box = scene.add.container(foot.x, foot.y, drawn).setAngle(angle);
    nameForSlide(box, id);
    layer.add(box);
    ctx.frame.hitRects.set(id, seen.width > 0 ? seen : { ...seen, width: 1 });
    ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: id }), inFront ? inRow(moved(rect)) : seen);
  }
  if (fan.over > 0) clipFan(ctx, layer, { ...area, x: area.x - 3, width: area.width + 6 });
}

/** A group's name and how many cards it has. A press opens the group, or closes it (`open`). */
export function drawGroupHeading(
  ctx: BoardDrawContext,
  rect: Rect,
  group: NamedGroup,
  count: number,
  open: boolean,
): void {
  const { scene } = ctx;
  const middle = rect.y + rect.height / 2;
  let room = rect.width - 4;
  if (open) {
    const close = scene.add
      .text(rect.x + rect.width - 8, middle, t("board.playGroup.close"), {
        ...textStyle(typeRole.label, surface.ink.hex),
        fontStyle: "bold",
      })
      .setOrigin(1, 0.5);
    const plate = scene.add.graphics().fillStyle(surface.paper.hex, 1);
    plate.fillRoundedRect(close.x - close.width - 8, rect.y, close.width + 16, rect.height - 1, 3);
    scene.children.bringToTop(close);
    room -= close.width + 22;
  }
  const words = scene.add
    .text(rect.x + 2, middle, `${t(GROUP_WORDS[group])} ${count}`, {
      ...textStyle(typeRole.label, surface.paper.hex),
      fontStyle: "bold",
    })
    .setOrigin(0, 0.5)
    .setShadow(0, 1, "#000000", 3);
  fitText(words, room, typeRole.label.size);
  const press = open ? HEADING_PRESS : rect.height;
  const zone = scene.add.zone(rect.x, rect.y + rect.height - press, rect.width, press).setOrigin(0, 0);
  const sheet = isPlayGroup(group) ? group : null;
  onTap(
    zone.setInteractive({ useHandCursor: true }),
    () => (ctx.toggleGroup ? ctx.toggleGroup(group) : sheet && ctx.openPlaySheet?.(sheet)),
    `playGroup:${group}`,
  );
  if (sheet && sheet !== "ally") ctx.frame.focusRects.set(focusKey({ kind: "playGroup", group: sheet }), rect);
}

const isPlayGroup = (group: NamedGroup): group is PlayGroup => (PLAY_GROUPS as readonly string[]).includes(group);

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
