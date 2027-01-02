/**
 * One card on the move as one picture: its scan shows through a window that grows, narrows and travels, so a strip of
 * the art zooms out into the whole printed card and back. Its numbers slide along with the window, and what only one of
 * its two looks says fades. Where the card is drawn at rest stays as it was drawn; this only moves it there.
 */

import type Phaser from "phaser";
import { carryOf, middleOf, plateIn, type CardShape, type Point } from "../../../view/card-zoom.js";
import type { Rect } from "../../../view/layout.js";
import { clampedProgress } from "../../../view/motion-math.js";
import { windowAt } from "../../../view/stack-slide.js";
import { pictureOf, plateOf, type CardPicture } from "./card-parts.js";

export type Movable = Phaser.GameObjects.GameObject & {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  angle: number;
  alpha?: number;
  visible: boolean;
  mask?: unknown;
  list?: readonly Movable[];
  setVisible(visible: boolean): unknown;
};

/**
 * When the words of the look a card loses are gone, and from when to when those of its new one come, in shares of the
 * way. What lies on a whole card repeats what is printed under it, and would hang outside a window that is still
 * narrow, so there the print alone is seen for most of the way.
 */
const WORDS = { cut: { gone: 0.5, from: 0.45, to: 0.95 }, whole: { gone: 0.12, from: 0.88, to: 1 } } as const;

/** Where a container puts what lies in it. */
interface Lie extends Point {
  readonly turn: number;
  readonly scale: number;
}
const FLAT: Lie = { x: 0, y: 0, turn: 0, scale: 1 };

function out(lie: Lie, { x, y }: Point): Point {
  const [cos, sin] = [Math.cos(lie.turn), Math.sin(lie.turn)];
  return { x: lie.x + (x * cos - y * sin) * lie.scale, y: lie.y + (x * sin + y * cos) * lie.scale };
}

function into(lie: Lie, { x, y }: Point): Point {
  const [cos, sin] = [Math.cos(lie.turn), Math.sin(lie.turn)];
  const [dx, dy] = [(x - lie.x) / lie.scale, (y - lie.y) / lie.scale];
  return { x: dx * cos + dy * sin, y: dy * cos - dx * sin };
}

/** `rect` inside `lie`, on the table and straightened about its own middle. */
function straight(lie: Lie, rect: Rect): Rect {
  const at = out(lie, middleOf(rect));
  const [width, height] = [rect.width * lie.scale, rect.height * lie.scale];
  return { x: at.x - width / 2, y: at.y - height / 2, width, height };
}

/** One object of a card, and where it belongs. */
interface Leaf {
  readonly object: Movable;
  readonly lie: Lie;
  x: number;
  y: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly alpha: number;
  /** Where this put it, to notice an object that something else moves meanwhile (a health bar counting down). */
  put: Point | null;
}

interface Plate {
  readonly rect: Rect;
  readonly leaves: readonly Leaf[];
}

/** What a card was drawn with. */
export interface Anatomy {
  readonly shape: CardShape;
  readonly picture: { readonly image: Phaser.GameObjects.Image; readonly tag: CardPicture } | null;
  readonly plates: ReadonlyMap<string, Plate>;
  /** Its words and marks, which belong to this look of it. */
  readonly rest: readonly Leaf[];
}

/** Reads a card off its drawing; `rect` is its place where it has no picture. */
export function readCard(objects: readonly Movable[], rect: Rect): Anatomy {
  let picture: Anatomy["picture"] = null;
  let shape: CardShape = { window: rect, art: null, turn: 0 };
  const hidden = new Set<object>();
  const leaves: Leaf[] = [];
  const read = (object: Movable, lie: Lie): void => {
    const tag = pictureOf(object);
    if (tag && !picture) {
      const image = object as unknown as Phaser.GameObjects.Image;
      picture = { image, tag };
      for (const part of tag.parts) hidden.add(part);
      const window = straight(lie, tag.window);
      const middle = middleOf(tag.window);
      const at = middleOf(window);
      // The scan lies behind its window as it does inside the card, however that leans.
      const art = {
        x: at.x + (image.x - middle.x) * lie.scale,
        y: at.y + (image.y - middle.y) * lie.scale,
        width: image.width * image.scaleX * lie.scale,
        height: image.height * image.scaleY * lie.scale,
      };
      shape = { window, art, turn: lie.turn };
      return;
    }
    if (object.list) {
      const at = out(lie, object);
      const inner = { ...at, turn: lie.turn + object.rotation, scale: lie.scale * object.scaleX };
      for (const each of object.list) read(each, inner);
      return;
    }
    // A press zone is where the card ends up from the start.
    if (object.type === "Zone") return;
    const { x, y, scaleX, scaleY, alpha = 1 } = object;
    leaves.push({ object, lie, x, y, scaleX, scaleY, alpha, put: null });
  };
  for (const object of objects) read(object, FLAT);
  const plates = new Map<string, { rect: Rect; leaves: Leaf[] }>();
  const rest: Leaf[] = [];
  const places = new Map<string, number>();
  for (const leaf of [...leaves].reverse()) {
    const tag = plateOf(leaf.object);
    if (hidden.has(leaf.object)) continue;
    if (!tag) {
      rest.push(leaf);
      continue;
    }
    // Two of one name are told apart by their order, the one on top first: on a covered card that is the one in sight.
    let index = 0;
    while (plates.has(`${tag.key}#${index}`) && places.get(`${tag.key}#${index}`) !== placeOf(tag.at)) index += 1;
    const key = `${tag.key}#${index}`;
    places.set(key, placeOf(tag.at));
    const plate = plates.get(key) ?? { rect: straight(leaf.lie, tag.at), leaves: [] };
    plate.leaves.push(leaf);
    plates.set(key, plate);
  }
  return { shape, picture, plates, rest };
}

const placeOf = (rect: Rect): number => rect.x * 10007 + rect.y;

/** How visible the words of each look are, and where its plates are, for a card turned back on the way. */
export interface Midway {
  readonly plates: ReadonlyMap<string, Rect>;
  readonly goes: number;
  readonly comes: number;
}

export interface ZoomStart {
  readonly shape: CardShape;
  readonly plates: ReadonlyMap<string, Rect>;
  /** How much of the old look's words is still there, and how much of the new one's already. */
  readonly old: number;
  readonly fresh: number;
}

/** What a zooming card is made of besides its drawing: the picture in motion. */
interface Lens {
  readonly box: Phaser.GameObjects.Container;
  readonly image: Phaser.GameObjects.Image;
  readonly under: Phaser.GameObjects.Graphics;
  readonly over: Phaser.GameObjects.Graphics;
  readonly lost: Phaser.GameObjects.Graphics | null;
  readonly of: CardPicture;
  readonly was: CardPicture | null;
  readonly drawn: Phaser.GameObjects.Image;
  /** How solid the card was drawn. */
  readonly alpha: number;
}

export class CardZoom {
  readonly #start: ZoomStart;
  readonly #now: Anatomy;
  /** The look it loses, drawn over it; null for a card that only changes its size. */
  readonly #was: Anatomy | null;
  readonly #wholes: { readonly now: boolean; readonly was: boolean };
  #lens: Lens | null = null;
  #live: Midway;

  constructor(
    start: ZoomStart,
    now: Anatomy,
    was: Anatomy | null,
    looks: { readonly now: string; readonly was: string | undefined },
  ) {
    this.#start = start;
    this.#now = now;
    this.#was = was;
    this.#wholes = { now: !CUT.test(looks.now), was: !CUT.test(looks.was ?? "") };
    this.#live = { plates: start.plates, goes: start.old, comes: start.fresh };
  }

  get live(): Midway {
    return this.#live;
  }

  /** Makes the picture that moves, and gives it back to be laid right under the card's words; null where it has none. */
  lens(scene: Phaser.Scene): Phaser.GameObjects.Container | null {
    const { picture } = this.#now;
    const was = this.#was?.picture?.tag ?? null;
    if (!picture || !this.#start.shape.art) {
      if (this.#was?.picture) this.#was.picture.image.setAlpha(0);
      return null;
    }
    const { image: drawn, tag } = picture;
    const { alpha } = drawn;
    const image = scene.add.image(0, 0, drawn.texture.key).setOrigin(0, 0).setAlpha(alpha);
    const [under, over] = [scene.add.graphics(), scene.add.graphics()];
    const lost = was?.over ? scene.add.graphics() : null;
    const box = scene.add.container(0, 0, [under, image, ...(lost ? [lost] : []), over]);
    this.#lens = { box, image, under, over, lost, of: tag, was, drawn, alpha };
    for (const made of this.#pictures()) made.alpha = 0;
    return box;
  }

  /** The pictures of the two drawings, which the moving one stands for, with what they lay in. */
  *#pictures(): Iterable<{ alpha: number }> {
    for (const each of [this.#now, this.#was]) {
      if (!each?.picture) continue;
      yield each.picture.image;
      for (const part of each.picture.tag.parts) yield part as unknown as { alpha: number };
    }
  }

  /** The card `share` of the way there, as `now`. */
  pose(now: CardShape, share: number): void {
    const { old, fresh } = this.#start;
    const [loses, gains] = [WORDS[this.#wholes.was ? "whole" : "cut"], WORDS[this.#wholes.now ? "whole" : "cut"]];
    const goes = this.#was ? old * (1 - clampedProgress(share, loses.gone)) : 0;
    const comes = this.#was ? fresh + (1 - fresh) * clampedProgress(share - gains.from, gains.to - gains.from) : 1;
    if (this.#lens) poseLens(this.#lens, now, { goes, comes });
    const plates = new Map<string, Rect>();
    for (const [key, plate] of this.#now.plates) {
      const had = this.#start.plates.get(key);
      const from = had ?? plateIn(plate.rect, this.#now.shape.window, this.#start.shape.window);
      const at = windowAt(from, plate.rect, share);
      plates.set(key, at);
      for (const leaf of plate.leaves) putPlate(leaf, plate.rect, at, had ? 1 : comes);
    }
    const carry = this.#carry(this.#now.shape, now, this.#wholes.now);
    for (const leaf of this.#now.rest) carryLeaf(leaf, carry, comes);
    if (this.#was) this.#poseWas(this.#was, now, goes, share);
    this.#live = { plates, goes, comes };
  }

  #poseWas(was: Anatomy, now: CardShape, goes: number, share: number): void {
    for (const [key, { rect, leaves }] of was.plates) {
      const kept = this.#now.plates.has(key);
      const at = windowAt(rect, plateIn(rect, was.shape.window, this.#now.shape.window), share);
      for (const leaf of leaves) putPlate(leaf, rect, at, kept ? 0 : goes);
    }
    const carry = this.#carry(was.shape, now, this.#wholes.was);
    for (const leaf of was.rest) carryLeaf(leaf, carry, goes);
  }

  /** What is on a whole card is as good as printed there; on a cut of the art it keeps its size, along the foot. */
  #carry(home: CardShape, now: CardShape, whole: boolean) {
    if (whole) return carryOf(home, now);
    return { scale: 1, from: footOf(home.window), to: footOf(now.window) };
  }

  /** The card's own drawing again, as it was drawn. */
  end(): void {
    const lens = this.#lens;
    if (lens) {
      this.#lens = null;
      if (lens.box.scene) lens.box.destroy();
      const { picture } = this.#now;
      if (picture?.image.scene) {
        picture.image.setAlpha(lens.alpha);
        for (const part of picture.tag.parts) (part as unknown as { alpha: number }).alpha = 1;
      }
    }
    for (const leaf of [...[...this.#now.plates.values()].flatMap(({ leaves }) => leaves), ...this.#now.rest])
      home(leaf);
  }
}

const footOf = (rect: Rect): Point => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height });

/** The looks that show a cut of the card's art. */
const CUT = /(tile|strip|picture)$/;

function poseLens(
  lens: Lens,
  { window, art, turn }: CardShape,
  { goes, comes }: { goes: number; comes: number },
): void {
  const { box, image, under, over, lost, of, was, drawn } = lens;
  if (!box.scene || !art) return;
  const middle = middleOf(window);
  const here: Rect = { x: -window.width / 2, y: -window.height / 2, width: window.width, height: window.height };
  box.setPosition(middle.x, middle.y).setRotation(turn);
  // A card taken off the table while its copy flies (`card-lift.ts`) is off it here too.
  box.setVisible(drawn.visible);
  const scale = art.width / image.width;
  const cut = { x: Math.max(0, (window.x - art.x) / scale), y: Math.max(0, (window.y - art.y) / scale) };
  image
    .setScale(scale)
    .setPosition(art.x - middle.x, art.y - middle.y)
    .setCrop(
      cut.x,
      cut.y,
      Math.min(image.width - cut.x, window.width / scale),
      Math.min(image.height - cut.y, window.height / scale),
    );
  of.under?.(under.clear(), here);
  of.over?.(over.clear(), here);
  over.setAlpha(was ? comes : 1);
  if (lost) was?.over?.(lost.clear().setAlpha(goes), here);
}

/** Takes what something else did to the object since as where it belongs now. */
function settle(leaf: Leaf): boolean {
  const { object, put } = leaf;
  if (!object.scene) return false;
  if (put && (Math.abs(object.x - put.x) > 0.01 || Math.abs(object.y - put.y) > 0.01)) {
    leaf.x = object.x;
    leaf.y = object.y;
  }
  return true;
}

function place(leaf: Leaf, at: Point, scale: Point, alpha: number): void {
  const { object, lie } = leaf;
  const { x, y } = into(lie, at);
  object.x = x;
  object.y = y;
  leaf.put = { x, y };
  object.scaleX = leaf.scaleX * scale.x;
  object.scaleY = leaf.scaleY * scale.y;
  if (object.alpha !== undefined) object.alpha = leaf.alpha * alpha;
}

function carryLeaf(leaf: Leaf, { scale, from, to }: ReturnType<typeof carryOf>, alpha: number): void {
  if (!settle(leaf)) return;
  const at = out(leaf.lie, leaf);
  const there = { x: to.x + (at.x - from.x) * scale, y: to.y + (at.y - from.y) * scale };
  place(leaf, there, { x: scale, y: scale }, alpha);
}

/** What a plate is painted with is stretched to it; its words keep their size and their place in its middle. */
function putPlate(leaf: Leaf, home: Rect, now: Rect, alpha: number): void {
  if (!settle(leaf)) return;
  const at = out(leaf.lie, leaf);
  const [from, to] = [middleOf(home), middleOf(now)];
  const scale =
    leaf.object.type === "Graphics" ? { x: now.width / home.width, y: now.height / home.height } : { x: 1, y: 1 };
  place(leaf, { x: to.x + (at.x - from.x) * scale.x, y: to.y + (at.y - from.y) * scale.y }, scale, alpha);
}

function home(leaf: Leaf): void {
  if (!settle(leaf)) return;
  const { object, x, y, scaleX, scaleY, alpha } = leaf;
  Object.assign(object, { x, y, scaleX, scaleY });
  if (object.alpha !== undefined) object.alpha = alpha;
}
