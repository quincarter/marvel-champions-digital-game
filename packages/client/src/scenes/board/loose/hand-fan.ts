/**
 * Draws the hand as a fan. Each card is drawn as the flat hand draws it, then held in a container of its own that
 * tilts it, so its picture, tags and tap area all turn together and lift together when it is picked out.
 */

import Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { prefersLessMotion } from "../../../components/campaign/shared/entrance.controller.js";
import { appSession } from "../../../session.js";
import { setMask } from "../../../ui/rex.js";
import { fanCardAt, liftedRect, turnedBounds, type FanCard } from "../../../view/loose-hand.js";
import type { Rect } from "../../../view/layout.js";
import { focusKey } from "../selection.js";
import type { BoardDrawContext } from "../context.js";

export interface FanEntry {
  /** Null for a card that is not this device's to read: it is never picked out. */
  readonly id: InstanceId | null;
  readonly card: FanCard;
  /** Draws the card flat at `slot`; absent for a card that is not drawn (still flying in). */
  readonly draw?: ((slot: Rect) => void) | undefined;
}

export interface DrawnFan {
  /** Holds every card: what a scroll moves and a mask clips. */
  readonly layer: Phaser.GameObjects.Container;
  /** Puts the hit and focus rects where the cards are at this scroll. */
  place(scrollX: number): void;
}

interface Held {
  readonly box: Phaser.GameObjects.Container;
  readonly index: number;
  /** The card's tap area and where it lies at rest, in the box's own space. */
  readonly zone: Phaser.GameObjects.Zone | undefined;
  readonly rest: Rect;
}

/** Sizes a card's tap area, the rect Phaser hit-tests included. */
function shapeZone(zone: Phaser.GameObjects.Zone, at: Rect): void {
  zone.setPosition(at.x, at.y).setSize(at.width, at.height);
  const area = zone.input?.hitArea as Phaser.Geom.Rectangle | undefined;
  if (area) {
    area.width = at.width;
    area.height = at.height;
  }
}

/** How long the cards take to make room for the one picked out. */
const PART_MS = 140;

/** Where a card was last drawn, and the place in the row it had: one still in that place slides from there. */
interface Stood {
  readonly slot: number;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
}

const stood = new WeakMap<object, Map<InstanceId, Stood>>();

/** `drawnAt` is the row's scroll the cards are drawn at; the rects follow `place`. */
export function drawFan(
  ctx: BoardDrawContext,
  entries: readonly FanEntry[],
  drawnAt: number,
  /** Where a scrolling row is clipped: the mouse picks out nothing beyond its sides. */
  sides: Rect | null = null,
  /** Where every card stands while the one at this place in the row is picked out (`partFan`). */
  parted: (lifted: number) => readonly number[] = () => entries.map(({ card }) => card.x),
): DrawnFan {
  const { scene } = ctx;
  const layer = scene.add.container(0, 0);
  const held: Held[] = [];
  entries.forEach((entry, index) => {
    const { card } = entry;
    if (!entry.draw) return;
    const before = scene.children.list.length;
    entry.draw({ x: card.x - drawnAt, y: card.y, width: card.width, height: card.height });
    const drawn = scene.children.list.slice(before) as (Phaser.GameObjects.GameObject & { x: number; y: number })[];
    const cx = card.x - drawnAt + card.width / 2;
    const cy = card.y + card.height / 2;
    for (const child of drawn) {
      child.x -= cx;
      child.y -= cy;
    }
    const box = scene.add.container(cx, cy, drawn).setAngle(card.angle);
    layer.add(box);
    const zone = drawn.find((child): child is Phaser.GameObjects.Zone & typeof child => child.type === "Zone");
    const rest = zone ? { x: zone.x, y: zone.y, width: zone.width, height: zone.height } : card;
    held.push({ box, index, zone, rest });
  });

  const rest = entries.map((entry) => entry.card);
  let cards: readonly FanCard[] = rest;
  const floor = scene.scale.gameSize.height;
  const focusedId = ctx.focusedAmong(entries.flatMap((entry) => (entry.id === null ? [] : [entry.id])));
  const found = entries.findIndex((entry) => entry.id !== null && entry.id === focusedId);
  const focused = found < 0 ? null : found;
  let hovered: number | null = null;
  let scroll = drawnAt;

  // One card at a time: the one under the mouse, else the focused one.
  const lifted = (index: number): boolean => index === (hovered ?? focused);
  const makeRoom = (): void => {
    const up = hovered ?? focused;
    const xs = up === null ? null : parted(up);
    cards = xs
      ? rest.map((card, i) => {
          const x = xs[i]!;
          return { ...card, x, raised: { ...card.raised, x } };
        })
      : rest;
  };
  // Every card with an id has its rects, drawn or not: a card still flying in is aimed at its place in the fan.
  const register = (): void => {
    entries.forEach(({ id }, index) => {
      if (id === null) return;
      const card = cards[index]!;
      const up = lifted(index);
      const at = (rect: Rect): Rect => ({ ...rect, x: rect.x - scroll });
      const seen = at(up ? card.raised : turnedBounds(card, card.angle));
      ctx.frame.hitRects.set(id, up ? at(liftedRect(card, floor, index === hovered)) : seen);
      ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: id }), seen);
      ctx.frame.handTurns.set(id, { rect: at(up ? card.raised : card), angle: up ? 0 : card.angle });
      // The hover popover grows from the card, not from its longer press area.
      if (up) ctx.frame.hoverSizeRects.set(id, seen);
      else ctx.frame.hoverSizeRects.delete(id);
    });
  };

  const was = stood.get(ctx.hand) ?? new Map<InstanceId, Stood>();
  const stands = new Map<InstanceId, Stood>();
  stood.set(ctx.hand, stands);
  const still = prefersLessMotion(appSession().settings.reducedMotion);

  for (const { box, index } of held) {
    const { id } = entries[index]!;
    if (id === null) continue;
    ctx.frame.handBoxes.set(id, box);
    // Drawn again in the same place, it goes on from where it stood.
    const before = was.get(id);
    if (before?.slot === rest[index]!.x) box.setPosition(before.x - drawnAt, before.y).setAngle(before.angle);
  }

  const stand = (box: Phaser.GameObjects.Container, index: number, to: Rect, angle: number, slide: boolean): void => {
    const { id } = entries[index]!;
    const x = to.x - drawnAt + to.width / 2;
    const y = to.y + to.height / 2;
    const note = (): void => {
      if (id !== null) stands.set(id, { slot: rest[index]!.x, x: box.x + drawnAt, y: box.y, angle: box.angle });
    };
    scene.tweens.killTweensOf(box);
    if (!slide || still || (box.x === x && box.y === y && box.angle === angle)) {
      box.setPosition(x, y).setAngle(angle);
      return note();
    }
    note();
    scene.tweens.add({ targets: box, x, y, angle, duration: PART_MS, ease: "Sine.easeOut", onUpdate: note });
  };

  const pose = (slide: (id: InstanceId | null, index: number) => boolean): void => {
    // Back into hand order first, so a card put down goes under its neighbour again.
    for (const { box } of held) layer.bringToTop(box);
    for (const { box, index, zone, rest: area } of held) {
      const card = cards[index]!;
      const up = lifted(index);
      const at = up ? card.raised : card;
      stand(box, index, at, up ? 0 : card.angle, slide(entries[index]!.id, index));
      if (up) layer.bringToTop(box);
      if (!zone) continue;
      if (!up) {
        shapeZone(zone, area);
        continue;
      }
      const reach = liftedRect(card, floor, index === hovered);
      shapeZone(zone, {
        x: reach.x - at.x - at.width / 2,
        y: reach.y - at.y - at.height / 2,
        width: reach.width,
        height: reach.height,
      });
    }
  };
  makeRoom();
  pose((id, index) => id !== null && was.get(id)?.slot === rest[index]!.x);
  // Picks out the card under the mouse again; set once the row listens for it.
  let rehover = (): void => {};

  if (entries.some((entry) => entry.id !== null)) {
    const set = (index: number | null): void => {
      if (index === hovered) return;
      hovered = index;
      makeRoom();
      pose(() => true);
      register();
    };
    const onMove = (pointer: Phaser.Input.Pointer): void => {
      if (pointer.wasTouch) return;
      const clipped = sides !== null && (pointer.x < sides.x || pointer.x > sides.x + sides.width);
      set(clipped ? null : fanCardAt(cards, pointer.x + scroll, pointer.y, { hovered, focused, floor }));
    };
    const onOut = (): void => set(null);
    // A redraw under a still mouse keeps its card up, unless the mouse has left the game.
    const pointer = scene.input.activePointer;
    rehover = () => {
      if (pointer && scene.input.isOver !== false) onMove(pointer);
    };
    rehover();
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, onMove);
    scene.input.on(Phaser.Input.Events.GAME_OUT, onOut);
    ctx.frame.regions.push({
      destroy: () => {
        scene.input.off(Phaser.Input.Events.POINTER_MOVE, onMove);
        scene.input.off(Phaser.Input.Events.GAME_OUT, onOut);
      },
    });
  }

  return {
    layer,
    place(scrollX) {
      scroll = scrollX;
      layer.setX(drawnAt - scrollX);
      // A wheel scroll moves the cards under a still mouse.
      rehover();
      register();
    },
  };
}

/** Clips a scrolling fan to its row's sides only: a lifted card stands above the zone. */
export function clipFan(ctx: BoardDrawContext, layers: readonly Phaser.GameObjects.Container[], sides: Rect): void {
  const mask = ctx.scene.make.graphics({}, false);
  mask.fillStyle(0xffffff).fillRect(sides.x, 0, sides.width, ctx.scene.scale.gameSize.height);
  ctx.frame.masks.push(mask);
  for (const layer of layers) setMask(layer, mask, "world");
}
