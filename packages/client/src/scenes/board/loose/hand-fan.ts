/**
 * Draws the hand as a fan. Each card is drawn as the flat hand draws it, then held in a container of its own that
 * tilts it, so its picture, tags and tap area all turn together and lift together when it is picked out.
 */

import Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { prefersLessMotion } from "../../../components/campaign/shared/entrance.controller.js";
import { appSession } from "../../../session.js";
import { setMask } from "../../../ui/rex.js";
import { fanCardAt, liftedRect, turnedBounds, type FanCard, type FanHover } from "../../../view/loose-hand.js";
import type { Rect } from "../../../view/layout.js";
import { focusKey } from "../selection.js";
import { closingBoxes } from "./closing-boxes.js";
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

/** How long a hand that was held large takes to lie back down in its row. */
const RETURN_MS = 200;

/** Where each card of a hand stood large, waiting for the row's next draw to glide it home from there. */
const returning = new WeakMap<object, ReadonlyMap<InstanceId, Rect>>();

/** The hand held large is done with: the next `drawFan` of `hand` starts its cards where they stood, `from`. */
export function returnFan(hand: object, from: ReadonlyMap<InstanceId, Rect>): void {
  returning.set(hand, from);
}

/** Where a card was last drawn, and the place in the row it had: one still in that place slides from there. */
interface Stood {
  readonly slot: number;
  /** How far the card stood from its resting place: a row that moves takes it along. */
  readonly dx: number;
  readonly dy: number;
  readonly angle: number;
  /** Its size against its place's, while it is still on its way down from the hand held large. */
  readonly scale: number;
}

/** What the last draw of a hand left behind. */
interface Before {
  readonly stands: Map<InstanceId, Stood>;
  /** The card the mouse had picked out, and the place in the row it had. */
  hover: { readonly id: InstanceId; readonly slot: number; readonly at: FanHover } | null;
  /** The card focus had lifted. */
  readonly focused: InstanceId | null;
  /** Where the mouse lay when focus took over from it: it picks out nothing until it moves from there. */
  idle: { readonly x: number; readonly y: number } | null;
}

const before = new WeakMap<object, Before>();

/** `drawnAt` is the row's scroll the cards are drawn at; the rects follow `place`. */
export function drawFan(
  ctx: BoardDrawContext,
  entries: readonly FanEntry[],
  drawnAt: number,
  /** Where a scrolling row is clipped: the mouse picks out nothing beyond its sides. */
  sides: Rect | null = null,
  /** Where every card stands while the one at this place in the row is picked out (`partFan`). */
  parted: (lifted: number) => readonly number[] = () => entries.map(({ card }) => card.x),
  /** The place in the row of the card focus lifts. */
  focused: number | null = null,
): DrawnFan {
  const { scene } = ctx;
  const layer = scene.add.container(0, 0);
  const held: Held[] = [];
  entries.forEach((entry, index) => {
    const { card } = entry;
    if (!entry.draw) return;
    const count = scene.children.list.length;
    entry.draw({ x: card.x - drawnAt, y: card.y, width: card.width, height: card.height });
    const drawn = scene.children.list.slice(count) as (Phaser.GameObjects.GameObject & { x: number; y: number })[];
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
  // The top of the fan's arc: what moves when the whole row does.
  const row = Math.min(...rest.map((card) => card.y));
  let cards: readonly FanCard[] = rest;
  const floor = scene.scale.gameSize.height;
  let hovered: FanHover | null = null;
  let scroll = drawnAt;

  // One card at a time: the one under the mouse, else the focused one.
  const lifted = (index: number): boolean => index === (hovered?.index ?? focused);
  const makeRoom = (): void => {
    const up = hovered?.index ?? focused;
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
      ctx.frame.hitRects.set(id, up ? at(liftedRect(card, floor, hovered)) : seen);
      ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: id }), seen);
      ctx.frame.handTurns.set(id, { rect: at(up ? card.raised : card), angle: up ? 0 : card.angle, row });
      // The hover popover grows from the card, not from its longer press area.
      if (up) ctx.frame.hoverSizeRects.set(id, seen);
      else ctx.frame.hoverSizeRects.delete(id);
    });
  };

  const last = before.get(ctx.hand);
  const was = last?.stands ?? new Map<InstanceId, Stood>();
  const stands = new Map<InstanceId, Stood>();
  const focusedId = focused === null ? null : (entries[focused]?.id ?? null);
  // The last input wins: a step of the keys or the pad takes the lift from a mouse left lying on the hand.
  const stepped = focusedId !== null && focusedId !== last?.focused && focusedId !== last?.hover?.id;
  const { x: mouseX, y: mouseY } = scene.input.activePointer ?? { x: 0, y: 0 };
  const now: Before = {
    stands,
    hover: null,
    focused: focusedId,
    idle: stepped ? { x: mouseX, y: mouseY } : (last?.idle ?? null),
  };
  before.set(ctx.hand, now);
  const still = prefersLessMotion(appSession().settings.reducedMotion);

  const home = returning.get(ctx.hand);
  if (entries.some(({ id }) => id !== null)) returning.delete(ctx.hand);
  /** The cards this draw brings home from the hand held large. */
  const landing = new Set<InstanceId>();

  for (const { box, index } of held) {
    const { id } = entries[index]!;
    if (id === null) continue;
    ctx.frame.handBoxes.set(id, box);
    const large = still ? undefined : home?.get(id);
    if (large) {
      const at = rest[index]!;
      box.setPosition(large.x + large.width / 2, large.y + large.height / 2).setAngle(0);
      box.setScale(large.width / at.width);
      landing.add(id);
      continue;
    }
    // Drawn again in the same place, it goes on from where it stood.
    const from = was.get(id);
    const at = rest[index]!;
    if (from?.slot === at.x) {
      box.setPosition(at.x + at.width / 2 + from.dx - drawnAt, at.y + at.height / 2 + from.dy).setAngle(from.angle);
      box.setScale(from.scale);
    }
  }

  const stand = (box: Phaser.GameObjects.Container, index: number, to: Rect, angle: number, slide: boolean): void => {
    const { id } = entries[index]!;
    const x = to.x - drawnAt + to.width / 2;
    const y = to.y + to.height / 2;
    const note = (): void => {
      const at = rest[index]!;
      if (id !== null)
        stands.set(id, {
          slot: at.x,
          dx: box.x + drawnAt - at.x - at.width / 2,
          dy: box.y - at.y - at.height / 2,
          angle: box.angle,
          scale: box.scaleX,
        });
    };
    // Still sliding shut: its motion follows the rects `register` sets.
    if (closingBoxes.has(box)) return;
    scene.tweens.killTweensOf(box);
    if (!slide || still || (box.x === x && box.y === y && box.angle === angle && box.scaleX === 1)) {
      box.setPosition(x, y).setAngle(angle).setScale(1);
      return note();
    }
    note();
    const duration = box.scaleX === 1 ? PART_MS : RETURN_MS;
    scene.tweens.add({ targets: box, x, y, angle, scale: 1, duration, ease: "Sine.easeOut", onUpdate: note });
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
      const reach = liftedRect(card, floor, hovered);
      shapeZone(zone, {
        x: reach.x - at.x - at.width / 2,
        y: reach.y - at.y - at.height / 2,
        width: reach.width,
        height: reach.height,
      });
    }
  };
  // The mouse's card stays the mouse's: the row is not laid down and picked from again.
  const kept = entries.findIndex(
    ({ id }, i) => id !== null && id === last?.hover?.id && rest[i]!.x === last.hover.slot,
  );
  if (last?.hover && kept >= 0 && !now.idle) hovered = { ...last.hover.at, index: kept };
  makeRoom();
  pose((id, index) => id !== null && (landing.has(id) || was.get(id)?.slot === rest[index]!.x));
  // Picks out the card under the mouse again; set once the row listens for it.
  let rehover = (): void => {};

  if (entries.some((entry) => entry.id !== null)) {
    const remember = (): void => {
      const id = hovered && entries[hovered.index]?.id;
      now.hover = hovered && id ? { id, slot: rest[hovered.index]!.x, at: hovered } : null;
    };
    const set = (at: FanHover | null): boolean => {
      if (at?.index === hovered?.index) return false;
      hovered = at;
      remember();
      makeRoom();
      pose(() => true);
      register();
      return true;
    };
    const pick = (pointer: Phaser.Input.Pointer): boolean => {
      if (pointer.wasTouch || (now.idle?.x === pointer.x && now.idle.y === pointer.y)) return false;
      now.idle = null;
      const clipped = sides !== null && (pointer.x < sides.x || pointer.x > sides.x + sides.width);
      const [x, { y }] = [pointer.x + scroll, pointer];
      const index = clipped ? null : fanCardAt(cards, x, y, { hovered, focused, floor });
      return set(index === null ? null : { index, x, y });
    };
    // What the board draws on or beside the cards follows them: the ring, the key strip and the villain's marks.
    const onMove = (pointer: Phaser.Input.Pointer): void => {
      if (pick(pointer)) ctx.onRegionScroll();
    };
    const onOut = (): void => {
      if (set(null)) ctx.onRegionScroll();
    };
    // A redraw under a still mouse keeps its card up, unless the mouse has left the game.
    const pointer = scene.input.activePointer;
    rehover = () => {
      if (pointer && !pointer.wasTouch && scene.input.isOver !== false) pick(pointer);
      else set(null);
    };
    remember();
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
export function clipFan(ctx: BoardDrawContext, layer: Phaser.GameObjects.Container, sides: Rect): void {
  const mask = ctx.scene.make.graphics({}, false);
  mask.fillStyle(0xffffff).fillRect(sides.x, 0, sides.width, ctx.scene.scale.gameSize.height);
  ctx.frame.masks.push(mask);
  setMask(layer, mask, "world");
}
