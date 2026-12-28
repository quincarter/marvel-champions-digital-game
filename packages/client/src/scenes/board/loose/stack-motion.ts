/**
 * A closed stack sliding to its new front card (`view/stack-slide.ts`). The table is drawn once with every card where
 * it ends up; each card's objects are gathered in a box, which is moved and cut to the card's window frame by frame,
 * never redrawn. Once it is down the table is drawn once more, at rest. Presses answer where the cards end up.
 */

import type Phaser from "phaser";
import { prefersLessMotion } from "../../../components/campaign/shared/entrance.controller.js";
import { appSession } from "../../../session.js";
import { markRenderDirty } from "../../../ui/idle-render.js";
import { setMask } from "../../../ui/rex.js";
import type { Rect } from "../../../view/layout.js";
import type { StackCard } from "../../../view/stack-fan.js";
import { slideShare, stackWindows, windowAt, type Slide } from "../../../view/stack-slide.js";
import type { StackGroup, StackState } from "../../../view/stack-state.js";
import type { BoardDrawContext } from "../context.js";

/** What stands over a card's top and under its foot (a lifted plate, a ring) is not cut off. */
const OVER = 8;

interface Boxed {
  readonly box: Phaser.GameObjects.Container;
  readonly mask: Phaser.GameObjects.Graphics;
  /** Where the contents were drawn from, sideways: the box moves them by how far the window is from it. */
  readonly base: number;
  readonly from: Rect;
  readonly to: Rect;
  /** The look it is losing, over the one it is gaining. */
  readonly fading: Phaser.GameObjects.Container | null;
}

/** The share of the way over which a look being lost fades out: the last quarter, most of the time's second half. */
const FADE_OVER = 0.25;

interface Table {
  readonly moving: Map<StackGroup, { readonly slide: Slide; readonly cards: Boxed[] }>;
  redraw: () => void;
  step: (() => void) | null;
}

const tables = new WeakMap<StackState, Table>();

export interface StackMotion {
  /** Where the card showed when the slide began. */
  from(id: string): Rect;
  /**
   * Draws a card, its objects moving with its window from where they were drawn (`base`). `before` draws the look it
   * had over that, which fades out as the slide ends.
   */
  card(id: string, base: number, paint: () => void, before?: () => void): void;
}

/** Null where the stack is at rest, which is then drawn as ever. */
export function moveStack(
  ctx: BoardDrawContext,
  group: StackGroup,
  ids: readonly string[],
  area: Rect,
  lie: readonly StackCard[],
  front: number,
): StackMotion | null {
  const { scene } = ctx;
  let table = tables.get(ctx.stacks);
  if (!table) {
    table = { moving: new Map(), redraw: () => {}, step: null };
    tables.set(ctx.stacks, table);
  }
  const held = table;
  held.redraw = () => ctx.requestDraw();
  held.moving.delete(group);
  const to = stackWindows(ids, area, lie);
  const still = prefersLessMotion(appSession().settings.reducedMotion);
  const slide = ctx.stacks.slides.drawn(group, ids, area, front, to, performance.now(), still);
  if (!slide) return null;
  const cards: Boxed[] = [];
  held.moving.set(group, { slide, cards });
  run(scene, held);
  return {
    from: (id) => slide.from.get(id)!,
    card: (id, base, paint, before) => {
      // Press zones stay where the card ends up.
      const boxed = (draw: () => void): Phaser.GameObjects.Container => {
        const from = scene.children.list.length;
        draw();
        const drawn = scene.children.list.slice(from).filter((object) => object.type !== "Zone");
        return scene.add.container(0, 0, drawn);
      };
      const box = boxed(paint);
      const fading = before ? boxed(before) : null;
      if (fading) box.add(fading);
      const mask = scene.make.graphics({}, false);
      ctx.frame.masks.push(mask);
      const moved: Boxed = { box, mask, base, from: slide.from.get(id)!, to: slide.to.get(id)!, fading };
      cards.push(moved);
      pose(moved, slideShare(slide, performance.now()));
      setMask(box, mask, "world");
    },
  };
}

function pose({ box, mask, base, from, to, fading }: Boxed, share: number): void {
  // Gone with a draw that no longer has this stack.
  if (!box.scene) return;
  const window = windowAt(from, to, share);
  box.x = window.x - base;
  fading?.setAlpha(Math.min(1, (1 - share) / FADE_OVER));
  mask
    .clear()
    .fillStyle(0xffffff)
    .fillRect(window.x, window.y - OVER, window.width, window.height + OVER * 2);
}

/** One listener a table, for as long as something moves. */
function run(scene: Phaser.Scene, table: Table): void {
  if (table.step) return;
  const stop = (): void => {
    if (table.step) scene.events.off("update", table.step);
    scene.events.off("shutdown", stop);
    table.step = null;
    table.moving.clear();
  };
  table.step = () => {
    const now = performance.now();
    let going = false;
    for (const { slide, cards } of table.moving.values()) {
      const share = slideShare(slide, now);
      if (share < 1) going = true;
      for (const card of cards) pose(card, share);
    }
    markRenderDirty();
    if (going) return;
    stop();
    table.redraw();
  };
  scene.events.on("update", table.step);
  scene.events.once("shutdown", stop);
}
