/**
 * A row of cards that scrolls sideways: the cards move as one strip cut to the row's window, a drag anywhere in it (a
 * card included) and the wheel scroll it, every tap, focus and hover rect the cards registered follows the scroll, and
 * a chevron marks an edge with more past it.
 *
 * The scroll position is a `PlayAreaScroll` the scene keeps across draws. The scene calls its `beginDraw` / `endDraw`
 * around every board draw and asks it which row a card is in (`BoardScene#rowScrolls`).
 */

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { tPlural } from "../../i18n/translate.js";
import { surface, typeRole } from "../../tokens.js";
import { bindDragSurface } from "../../ui/hold-target.js";
import { setMask } from "../../ui/rex.js";
import { clipToViewport } from "../../ui/scroll-clip.js";
import { onTap } from "../../ui/tap.js";
import { cssOf, skin, textStyle } from "../../ui/theme.js";
import { fitText } from "../../ui/widgets.js";
import { edgeTag, stripPlacement, type EdgeTally, type StripDrawn, type StripItem } from "../../view/card-strip.js";
import type { HandScroll } from "../../view/hand-scroll.js";
import type { Rect } from "../../view/layout.js";
import { cardsOutOfView, type PlayAreaScroll, type ReadyOutOfView } from "../../view/play-area-row.js";
import type { BoardDrawContext } from "./context.js";
import { focusKey } from "./selection.js";

export interface StripOptions {
  /** What the row is cut to on screen; by default the window's width (3px over each side) at the surface's height. */
  readonly clip?: Rect;
  /**
   * The row also keeps a touch drag on its surface from scrolling a table that scrolls. Without it only the wheel is
   * the row's alone.
   */
  readonly holdsTableDrag?: boolean;
  /** See `StripDrawn.offscreenFocus`. */
  readonly offscreenFocus?: StripDrawn["offscreenFocus"];
  readonly chevrons: ChevronOptions;
}

export interface ChevronOptions {
  /** Names the two buttons for `onTap`: `<key>:-1` and `<key>:1`. */
  readonly key: string;
  /** `fade`: an arrow on a fade of the ground under it, the panel's or a loose-cards table's own. `solid`: a paper arrow on an ink bar, over bare cards. */
  readonly look: "fade" | "solid";
  /** How far down from the window's top they run; the whole window by default. */
  readonly height?: number;
  /**
   * Counts the ready cards out of view past each edge (issue #1519): the count sits on that edge's chevron, the number
   * over it and the word under it, read across the narrow band from bottom to top. It is part of the chevron, so it is
   * no new focus stop and takes the chevron's tap. With the `fade` look only.
   */
  readonly ready?: {
    readonly at: (scrollX: number) => ReadyOutOfView;
    /** What the edge's tab now reads ("4 ready", or "4" with no room for the word), or null when it shows none. */
    readonly drawn: (side: "left" | "right", text: string | null) => void;
  };
  /**
   * As `ready`, but each edge's tab also says how many cards are out of sight that way: the total over the chevron and
   * "3 ready" under it. Which cards are ready, in row order. With the `fade` look only; used instead of `ready`.
   * For a row of stacks, `ready` is how many of each are, and `cards` how many each holds.
   */
  readonly outOfSight?: {
    readonly ready: readonly (boolean | number)[];
    readonly cards?: readonly number[];
    readonly drawn?: (side: "left" | "right", text: string | null) => void;
  };
}

export interface CardStrip {
  /**
   * Measures this draw's row in `area`, its window, and brings into view what the player now needs to see: a card new
   * to it, the focused card, or a target prompt's cards. Call once, before `draw`.
   */
  settle(area: Rect, items: readonly StripItem[]): void;
  /**
   * Draws the cards, each by `paint` at the rect it is given and with the context it is given (its tap targets then
   * scroll the row on a sideways drag). A row that fits is drawn in place and false is returned.
   */
  draw(
    items: readonly StripItem[],
    paint: (ctx: BoardDrawContext, rect: Rect, index: number) => void,
    options: StripOptions,
  ): boolean;
}

/**
 * Starts a row on `surfaceRect`, the ground that takes its drag. Call before drawing whatever lies on that ground, so
 * everything drawn after it keeps its own press and a drag that starts between the cards still scrolls.
 */
export function openCardStrip(ctx: BoardDrawContext, scroll: PlayAreaScroll, surfaceRect: Rect): CardStrip {
  const { scene } = ctx;
  const { row } = scroll;
  const surfaceZone = scene.add
    .zone(surfaceRect.x, surfaceRect.y, surfaceRect.width, surfaceRect.height)
    .setOrigin(0, 0);
  let area = surfaceRect;
  return {
    settle(window, items) {
      area = window;
      const selection = ctx.controller.selection;
      // Only a row past its window moves to bring the focused card into view.
      const past = items.some(({ slot }) => slot.x + slot.width > window.x + window.width);
      const moved = past ? items.flatMap((item) => [item.id, ...(item.under ?? [])]) : [];
      scroll.settle(
        window,
        items.map((item) => item.id),
        items.map((item) => item.slot),
        ctx.focusedAmong(moved),
        selection.kind === "targeting" ? selection.action.targets : null,
        items.flatMap((item) => item.under ?? []),
      );
    },
    draw(items, paint, options) {
      if (!row.canScroll) {
        surfaceZone.destroy();
        items.forEach(({ slot, x }, index) => paint(ctx, { ...slot, x: x ?? slot.x }, index));
        return false;
      }
      surfaceZone.setInteractive();
      bindDragSurface(scene, surfaceZone, row.drag);
      // The wheel and the glide last as long as this draw's row does: the next draw destroys the surface.
      const tick = (_time: number, deltaMs: number): void => row.tick(deltaMs);
      scene.input.on("wheel", row.onWheel, row);
      scene.events.on("update", tick);
      surfaceZone.once("destroy", () => {
        scene.input.off("wheel", row.onWheel, row);
        scene.events.off("update", tick);
      });
      (options.holdsTableDrag ? ctx.frame.innerScroll : ctx.frame.wheelRows).push(surfaceRect);

      // Every tap target the cards register (the card, and each strip on it), where it was drawn, so its focus rect can
      // follow the scroll. A sideways drag that starts on any of them scrolls the row.
      const drawnAt = row.scrollX;
      const registered: { readonly id: InstanceId; readonly rect: Rect }[] = [];
      const rowCtx: BoardDrawContext = {
        ...ctx,
        rowDrag: row.drag,
        makeTapTarget: (target, id, onPress, _drag, onHover, _clip, modeTap, host) => {
          registered.push({ id, rect: target });
          ctx.makeTapTarget(target, id, onPress, row.drag, onHover, undefined, modeTap, host);
        },
      };
      const hitBefore = new Set(ctx.frame.hitRects.keys());
      const statsBefore = new Set(ctx.frame.statRects.keys());
      const before = scene.children.list.length;
      items.forEach(({ slot, x }, index) => paint(rowCtx, { ...slot, x: (x ?? slot.x) - drawnAt }, index));
      // Everything the cards just added, in one strip cut to the window: a scroll moves the strip, not the board.
      const container = scene.add.container(0, 0);
      const drawn = scene.children.list.slice(before, -1);
      if (drawn.length > 0) container.add(drawn);
      const clip = options.clip ?? {
        x: area.x - 3,
        y: surfaceRect.y,
        width: area.width + 6,
        height: surfaceRect.height,
      };
      const mask = scene.make.graphics({}, false);
      mask.fillStyle(0xffffff).fillRect(clip.x, clip.y, clip.width, clip.height);
      ctx.frame.masks.push(mask);
      setMask(container, mask, "world");

      // The hover spots and picture rects the cards added beside their own move with the row too.
      const own = new Set(items.flatMap((item) => [item.id, ...(item.under ?? [])]));
      const spots = [...ctx.frame.hitRects].filter(([id]) => !hitBefore.has(id) && !own.has(id));
      const sizes = [...own, ...spots.map(([id]) => id)].flatMap((id) => {
        const size = ctx.frame.hoverSizeRects.get(id);
        return size ? [[id, size] as const] : [];
      });
      const stats = [...ctx.frame.statRects].filter(([key]) => !statsBefore.has(key));
      const offscreenFocus = options.offscreenFocus;
      const placing: StripDrawn = {
        items,
        registered,
        spots,
        sizes,
        stats,
        drawnAt,
        area,
        ...(offscreenFocus ? { offscreenFocus } : {}),
      };
      // Where each card is now. A card scrolled off has no rect, so a ring, a beat or the focus ring is never drawn
      // over what is beside the row. A mask hides pixels, not hit areas, so a card answers a tap only while it is
      // wholly inside the window (`ui/scroll-clip.ts`).
      const place = (scrollX: number): void => {
        const placed = stripPlacement(placing, scrollX);
        write(placed.hits, ctx.frame.hitRects, (id) => id);
        write(placed.focus, ctx.frame.focusRects, (id) => focusKey({ kind: "card", instanceId: id }));
        write(placed.stats, ctx.frame.statRects, (key) => key);
        for (const [id, size] of placed.sizes) ctx.frame.hoverSizeRects.set(id, size);
        clipToViewport([container], clip);
      };
      place(drawnAt);
      const hint = drawChevrons(ctx, row, area, items, drawnAt, options.chevrons);
      row.attach((scrollX) => {
        container.setX(drawnAt - scrollX);
        place(scrollX);
        hint(scrollX);
        ctx.onRegionScroll();
      });
      return true;
    },
  };
}

function write<I, K>(rects: ReadonlyMap<I, Rect | null>, into: Map<K, Rect>, keyOf: (id: I) => K): void {
  for (const [id, rect] of rects) {
    if (rect) into.set(keyOf(id), rect);
    else into.delete(keyOf(id));
  }
}

/**
 * A chevron on whichever edge of the row has more cards past it. It is a button: a tap moves the row most of a window's
 * width that way, for a mouse with no wheel to hand. Only a real tap (`onTap`): a swipe that lifts over a chevron is
 * the swipe's, and a drag that starts on one scrolls the row like anywhere else in it. Returns the redraw for a new
 * scroll position.
 */
function drawChevrons(
  ctx: BoardDrawContext,
  row: HandScroll,
  area: Rect,
  items: readonly StripItem[],
  scrollX: number,
  { key, look, height = area.height, ready, outOfSight }: ChevronOptions,
): (scrollX: number) => void {
  const slots = items.map((item) => item.slot);
  const talliesAt: ((at: number) => { readonly left: EdgeTally; readonly right: EdgeTally }) | null = outOfSight
    ? (at) => cardsOutOfView(area, slots, outOfSight.ready, at, outOfSight.cards)
    : ready
      ? (at) => {
          const counts = ready.at(at);
          return { left: { ready: counts.left }, right: { ready: counts.right } };
        }
      : null;
  const drawnTag = outOfSight ? outOfSight.drawn : ready?.drawn;
  const { scene } = ctx;
  const band = 28;
  const solid = look === "solid";
  const g = scene.add.graphics();
  // Loose cards lie on the table's own dark ground, not on a panel.
  const ground = ctx.looseCards ? surface.ink.hex : skin("rail", "rest").fill;
  const arrowColor = solid || ctx.looseCards ? surface.paper.hex : surface.ink.hex;
  const style = { ...textStyle({ ...typeRole.label, size: 26 }, arrowColor), fontStyle: "bold" };
  const middle = area.y + height / 2;
  // A counted edge turns its chevron into a dark tab: the number over the chevron and the word running up the band
  // under it, when there is room for the word. Paper on ink, so it reads over any card art the fade lies on. A row too
  // short to stack them (the compact strip under a tall villain band) puts the number beside the arrow instead ("4›").
  const countSize = 16;
  const stacked = middle - 13 - countSize - 2 >= area.y + 4;
  const countY = stacked ? middle - 13 - countSize / 2 - 2 : middle;
  const wordTop = middle + 15;
  const wordRoom = area.y + height - 4 - wordTop - 4;
  const onTab = (size: number): Phaser.Types.GameObjects.Text.TextStyle => ({
    ...textStyle({ ...typeRole.label, size }, surface.paper.hex),
    fontStyle: "bold",
  });
  const edges = ([-1, 1] as const).map((direction) => {
    const x = direction < 0 ? area.x : area.x + area.width - band;
    const chevron = scene.add.text(x + band / 2, middle, direction < 0 ? "‹" : "›", style).setOrigin(0.5);
    const count =
      talliesAt === null
        ? null
        : scene.add.text(x + band / 2, countY, "", onTab(stacked ? countSize : 14)).setOrigin(0.5);
    const word =
      count && stacked && wordRoom >= 24
        ? scene.add
            .text(x + band / 2, wordTop, "", onTab(typeRole.label.size))
            .setOrigin(1, 0.5)
            .setAngle(-90)
        : null;
    const zone = scene.add.zone(x, area.y, band, height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    bindDragSurface(scene, zone, row.drag);
    onTap(zone, () => row.scrollBy(direction * area.width * 0.8), `${key}:${direction}`);
    return { direction, x, chevron, zone, count, word };
  });
  const shownCounts = { left: "", right: "" };
  const wordShows = { left: false, right: false };
  const draw = (at: number): void => {
    g.clear();
    // Stepped bars, not a gradient fill: a gradient beside a masked layer blanked the board in headless GPU runs
    // (`drawHandScrollHint`).
    const steps = 6;
    const step = band / steps;
    const tallies = talliesAt?.(at) ?? null;
    for (const { direction, x, chevron, zone, count, word } of edges) {
      const shown = direction < 0 ? at > 0.5 : at < row.maxScroll - 0.5;
      const side = direction < 0 ? "left" : "right";
      const tally = shown && count && tallies ? tallies[side] : null;
      const tagged = tally !== null && (tally.cards ?? tally.ready) > 0;
      // Beside the arrow, the number's text carries the arrow itself.
      chevron.setVisible(shown && (stacked || !tagged));
      if (zone.input) zone.input.enabled = shown;
      count?.setVisible(tagged);
      const counted = tagged ? `${tally.ready}/${tally.cards ?? ""}` : "";
      if (counted !== shownCounts[side]) {
        chevron.setColor(cssOf(tagged ? surface.paper.hex : arrowColor));
        if (tagged) {
          // Rotated, the word's width runs down the band. Whole or not at all: where it is longer than the room under
          // the chevron ("preparadas" on a phone), the number says it alone rather than "3 prepar…".
          let fits = false;
          if (word && tally.ready > 0) {
            const key_ = tally.cards === undefined ? "board.playArea.ready" : "board.strip.ready";
            word.setText(tPlural(key_, tally.ready, { count: tally.ready })).setFontSize(typeRole.label.size);
            fits = word.width <= wordRoom;
          }
          const tag = edgeTag(tally, fits)!;
          wordShows[side] = tag.word;
          count?.setText(stacked ? tag.number : direction < 0 ? `‹${tag.number}` : `${tag.number}›`);
          // A total beside a ready count ("3/12") is wider than the tab: it steps down to fit.
          if (count && (!stacked || tally.cards !== undefined))
            fitText(count.setFontSize(stacked ? countSize : 14), band - 4, stacked ? countSize : 14);
        }
      }
      shownCounts[side] = counted;
      const wordShown = word !== null && tagged && wordShows[side];
      word?.setVisible(wordShown);
      const said = tagged && count ? (stacked ? count.text : count.text.replace(/[‹›]/, "")) : null;
      drawnTag?.(side, said === null ? null : wordShown ? `${said} ${word.text}` : said);
      if (!shown) {
        ctx.frame.rowEdges.delete(`${key}:${direction}`);
        continue;
      }
      ctx.frame.rowEdges.set(`${key}:${direction}`, {
        rect: { x, y: area.y, width: band, height },
        ids: items
          .filter(({ slot }) =>
            direction < 0 ? slot.x - at < area.x - 0.5 : slot.x + slot.width - at > area.x + area.width + 0.5,
          )
          .map((item) => item.id),
      });
      // Solid, so the arrow reads over any card picture.
      if (solid) g.fillStyle(surface.ink.hex, 0.85).fillRect(x, area.y, band, height);
      else
        for (let i = 0; i < steps; i++) {
          g.fillStyle(ground, 0.2 + (0.75 * (i + 1)) / steps);
          if (direction > 0) g.fillRect(area.x + area.width - band + i * step, area.y, step, height);
          else g.fillRect(area.x + band - (i + 1) * step, area.y, step, height);
        }
      if (tagged && count) {
        const top = stacked ? count.y - countSize / 2 - 4 : middle - 11;
        const bottom = wordShown ? wordTop + word.width + 4 : stacked ? middle + 15 : middle + 11;
        g.fillStyle(surface.ink.hex, 0.92).fillRoundedRect(x + 3, top, band - 6, bottom - top, 5);
      }
    }
  };
  draw(scrollX);
  return draw;
}
