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
import { slideShare, StackSlides, stackWindows, windowAt, type Slide } from "../../../view/stack-slide.js";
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
}

interface Table {
  readonly slides: StackSlides;
  readonly moving: Map<StackGroup, { readonly slide: Slide; readonly cards: Boxed[] }>;
  redraw: () => void;
  step: (() => void) | null;
}

const tables = new WeakMap<StackState, Table>();

export interface StackMotion {
  /** Where the card showed when the slide began. */
  from(id: string): Rect;
  /** Draws a card, its objects moving with its window from where they were drawn (`base`). */
  card(id: string, base: number, paint: () => void): void;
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
    table = { slides: new StackSlides(), moving: new Map(), redraw: () => {}, step: null };
    tables.set(ctx.stacks, table);
  }
  const held = table;
  held.redraw = () => ctx.requestDraw();
  held.moving.delete(group);
  const to = stackWindows(ids, area, lie);
  const still = prefersLessMotion(appSession().settings.reducedMotion);
  const slide = held.slides.drawn(group, ids, area, front, to, performance.now(), still);
  if (!slide) return null;
  const cards: Boxed[] = [];
  held.moving.set(group, { slide, cards });
  run(scene, held);
  return {
    from: (id) => slide.from.get(id)!,
    card: (id, base, paint) => {
      const before = scene.children.list.length;
      paint();
      // Press zones stay where the card ends up.
      const drawn = scene.children.list.slice(before).filter((object) => object.type !== "Zone");
      const box = scene.add.container(0, 0, drawn);
      const mask = scene.make.graphics({}, false);
      ctx.frame.masks.push(mask);
      const boxed: Boxed = { box, mask, base, from: slide.from.get(id)!, to: slide.to.get(id)! };
      cards.push(boxed);
      pose(boxed, slideShare(slide, performance.now()));
      setMask(box, mask, "world");
    },
  };
}

function pose({ box, mask, base, from, to }: Boxed, share: number): void {
  // Gone with a draw that no longer has this stack.
  if (!box.scene) return;
  const window = windowAt(from, to, share);
  box.x = window.x - base;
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
    scene.events.off("shutdown", leave);
    table.step = null;
    table.moving.clear();
  };
  // The next table's stacks start at rest.
  const leave = (): void => {
    stop();
    table.slides.reset();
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
  scene.events.once("shutdown", leave);
}
