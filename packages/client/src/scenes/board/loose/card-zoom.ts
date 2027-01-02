/**
 * One card on the move as one picture: its scan shows through a window that grows, narrows and travels, so a strip of
 * the art zooms out into the whole printed card and back. Its numbers slide along with the window, and what only one of
 * its two looks says fades. Where the card is drawn at rest stays as it was drawn; this only moves it there.
 */

import type Phaser from "phaser";
import { artBehind, carryOf, middleOf, plateIn, type CardShape, type Point } from "../../../view/card-zoom.js";
import type { Rect } from "../../../view/layout.js";
import { clampedProgress, lerp } from "../../../view/motion-math.js";
import { surface } from "../../../tokens.js";
import { fillCardShape } from "../../../ui/card-frame.js";
import { windowAt } from "../../../view/stack-slide.js";
import { tableKeyOf } from "../../../art/card-art.js";
import { isGlow, isStamp, pictureOf, plateOf, type CardPicture } from "./card-parts.js";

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

/** How much of the way a picture takes to come up on a card that had none. */
const DAWN = 0.5;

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

const inside = (lie: Lie, holder: Movable): Lie => ({
  ...out(lie, holder),
  turn: lie.turn + holder.rotation,
  scale: lie.scale * holder.scaleX,
});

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
  /** Drawn before the card's picture, so it lies behind that (what is attached to the villain). */
  readonly behind: boolean;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
  /** Its own turn, while this has it turned further with a card that leans (`Lean`). */
  upright: number | null;
  /** How this left it, to notice what something else does to it meanwhile (a health bar counting down, a hit's flash). */
  put: Put | null;
}

type Put = Pick<Leaf, "x" | "y" | "scaleX" | "scaleY" | "alpha">;

interface Plate {
  readonly rect: Rect;
  readonly leaves: readonly Leaf[];
}

/** What a card was drawn with. */
export interface Anatomy {
  readonly shape: CardShape;
  readonly picture: {
    /** Its scan; the ground it lies on where it has none (`tagCard`). */
    readonly body: Movable;
    readonly tag: CardPicture;
    /** The containers of its own it lies in, from the outermost, and where they put it when it was read. */
    readonly holders: readonly Movable[];
    readonly lie: Lie;
  } | null;
  readonly plates: ReadonlyMap<string, Plate>;
  /** Its words and marks, which belong to this look of it. */
  readonly rest: readonly Leaf[];
  /** Flashes over the whole of it. */
  readonly glows: readonly Leaf[];
}

const scanOf = (body: Movable | undefined): Phaser.GameObjects.Image | null =>
  body?.type === "Image" ? (body as unknown as Phaser.GameObjects.Image) : null;

/** Reads a card off its drawing; `rect` is its place where it has no picture. */
export function readCard(objects: readonly Movable[], rect: Rect): Anatomy {
  let picture: Anatomy["picture"] = null;
  let shape: CardShape = { window: rect, art: null, turn: 0 };
  const hidden = new Set<object>();
  const leaves: Leaf[] = [];
  const read = (object: Movable, lie: Lie, holders: readonly Movable[]): void => {
    const tag = pictureOf(object);
    if (tag && !picture) {
      const image = scanOf(object);
      picture = { body: object, tag, holders, lie };
      leaves.forEach((leaf, index) => (leaves[index] = { ...leaf, behind: true }));
      for (const part of tag.parts) hidden.add(part);
      const window = straight(lie, tag.window);
      const middle = middleOf(tag.window);
      const at = middleOf(window);
      // The scan lies behind its window as it does inside the card, however that leans.
      const art = image && {
        x: at.x + (image.x - middle.x) * lie.scale,
        y: at.y + (image.y - middle.y) * lie.scale,
        width: image.width * image.scaleX * lie.scale,
        height: image.height * image.scaleY * lie.scale,
      };
      shape = { window, art, turn: lie.turn };
      return;
    }
    if (object.list && !isStamp(object)) {
      const inner = inside(lie, object);
      for (const each of object.list) read(each, inner, [...holders, object]);
      return;
    }
    // A press zone is where the card ends up from the start.
    if (object.type === "Zone") return;
    const { x, y, scaleX, scaleY, alpha = 1 } = object;
    leaves.push({ object, lie, behind: false, x, y, scaleX, scaleY, alpha, upright: null, put: null });
  };
  for (const object of objects) read(object, FLAT, []);
  const plates = new Map<string, { rect: Rect; leaves: Leaf[] }>();
  const rest: Leaf[] = [];
  const glows: Leaf[] = [];
  const places = new Map<string, number>();
  for (const leaf of [...leaves].reverse()) {
    const tag = plateOf(leaf.object);
    if (hidden.has(leaf.object)) continue;
    if (isGlow(leaf.object)) {
      glows.push(leaf);
      continue;
    }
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
  return { shape, picture, plates, rest, glows };
}

/** How a card's own containers have carried its picture since it was read: a hit shakes them, exhausting turns them. */
function carriedSince({ tag, holders, lie }: NonNullable<Anatomy["picture"]>): Lie {
  const now = holders.reduce(inside, FLAT);
  const [was, is] = [out(lie, middleOf(tag.window)), out(now, middleOf(tag.window))];
  return { x: is.x - was.x, y: is.y - was.y, turn: now.turn - lie.turn, scale: now.scale / lie.scale };
}

/** `shape`, which a card has or is passing through, as its own containers have carried it since it was drawn. */
export function carriedShape(shape: CardShape, picture: Anatomy["picture"]): CardShape {
  if (!picture || picture.holders.length === 0) return shape;
  const { x, y, turn, scale } = carriedSince(picture);
  const middle = middleOf(shape.window);
  const sized = (rect: Rect): Rect => ({
    x: middle.x + (rect.x - middle.x) * scale + x,
    y: middle.y + (rect.y - middle.y) * scale + y,
    width: rect.width * scale,
    height: rect.height * scale,
  });
  return { window: sized(shape.window), art: shape.art && sized(shape.art), turn: shape.turn + turn };
}

const placeOf = (rect: Rect): number => rect.x * 10007 + rect.y;

/** How visible something of the old look still is, and that of the new one already. */
export interface Fade {
  readonly goes: number;
  readonly comes: number;
}
export const UNFADED: Fade = { goes: 1, comes: 0 };

/** Where a plate is by now, and how visible. */
export interface PlateNow {
  readonly at: Rect;
  readonly seen: number;
}

/** How visible each look is, and where its plates are (both looks'), for a card turned back on the way. */
export interface Midway {
  readonly plates: ReadonlyMap<string, PlateNow>;
  readonly words: Fade;
  /** What lies over its picture: its edge. */
  readonly over: Fade;
  readonly dark: Dark;
  /** How much of its scan has come up over its ground, and how solid the moving picture is as a whole. */
  readonly art: number;
  readonly solid: number;
}

/** How dark its picture is under its numbers, and all of it over them; and how far past the picture that goes. */
interface Dark {
  readonly under: number;
  readonly all: number;
  readonly grow: number;
}

const darkOf = (tag: CardPicture | undefined): Dark => {
  const { alpha = 0, grow = 0, all = false } = tag?.dark ?? {};
  return { under: all ? 0 : alpha, all: all ? alpha : 0, grow };
};

/** How a card at rest sets off: as it was drawn. */
export function restOf(picture: Anatomy["picture"]): Omit<Midway, "plates"> {
  const art = picture && !scanOf(picture.body) ? 0 : 1;
  return { words: UNFADED, over: UNFADED, dark: darkOf(picture?.tag), art, solid: 1 };
}

export interface ZoomStart extends Midway {
  readonly shape: CardShape;
}

/** What a zooming card is made of besides its drawing: the picture in motion. */
interface Lens {
  readonly box: Phaser.GameObjects.Container;
  readonly image: Phaser.GameObjects.Image | null;
  /** The old look, where only that has a scan: it goes on behind the window. */
  readonly keeps: CardShape | null;
  readonly under: Phaser.GameObjects.Graphics;
  readonly over: Phaser.GameObjects.Graphics;
  /** The dark of either look: under its numbers, and over them too. */
  readonly shade: Phaser.GameObjects.Graphics;
  readonly veil: Phaser.GameObjects.Graphics | null;
  readonly lost: Phaser.GameObjects.Graphics | null;
  readonly of: CardPicture;
  readonly was: CardPicture | null;
  /** The new look shows nothing (past the edge of its row): the old picture goes on, fading. */
  readonly leaves: boolean;
  readonly drawn: NonNullable<Anatomy["picture"]>;
  /** How solid the card's body was drawn, and the scan that moves. */
  readonly alpha: number;
  readonly scanAlpha: number;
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
    cut: { readonly now: boolean; readonly was: boolean },
  ) {
    this.#start = start;
    this.#now = now;
    this.#was = was;
    this.#wholes = { now: !cut.now, was: !cut.was };
    this.#live = start;
  }

  get live(): Midway {
    return this.#live;
  }

  /** Makes the picture that moves, and gives it back to be laid right under the card's words; null where it has none. */
  lens(scene: Phaser.Scene): Phaser.GameObjects.Container | null {
    const leaves = !this.#now.picture;
    const picture = this.#now.picture ?? this.#was?.picture;
    if (!picture) return null;
    const was = leaves ? null : (this.#was?.picture?.tag ?? null);
    const { body, tag } = picture;
    const { alpha = 1 } = body;
    const old = scanOf(this.#was?.picture?.body);
    const own = scanOf(this.#now.picture?.body);
    const scan = own ?? old;
    const keeps = !own && old && this.#was ? this.#was.shape : null;
    const key = scan && sharper(scan, old);
    const scanAlpha = scan?.alpha ?? 1;
    const image = key ? scene.add.image(0, 0, key).setOrigin(0, 0) : null;
    const [under, over] = [scene.add.graphics(), scene.add.graphics()];
    const lost = was?.over ? scene.add.graphics() : null;
    const shade = scene.add.graphics();
    const box = scene.add.container(0, 0, [under, ...(image ? [image] : []), shade, ...(lost ? [lost] : []), over]);
    const veil = this.#start.dark.all > 0 || darkOf(this.#now.picture?.tag).all > 0 ? scene.add.graphics() : null;
    const made = { box, image, under, shade, over, veil, lost };
    this.#lens = { ...made, keeps, leaves, of: tag, was, drawn: picture, alpha, scanAlpha };
    for (const made of this.#pictures()) made.alpha = 0;
    return box;
  }

  /** The dark that lies over the card's numbers as well, once `lens` has made it. */
  get veil(): Phaser.GameObjects.Graphics | null {
    return this.#lens?.veil ?? null;
  }

  /** The pictures of the two drawings, which the moving one stands for, with what they lay in. */
  *#pictures(): Iterable<{ alpha: number }> {
    for (const each of [this.#now, this.#was]) if (each?.picture) yield* partsOf(each.picture);
  }

  /** The card `share` of the way there, as `now`, and all of it turned by `turn` more about its middle. */
  pose(now: CardShape, share: number, turn = 0): void {
    const lean: Lean = { turn, about: middleOf(now.window) };
    const { words, over } = this.#start;
    const [loses, gains] = [WORDS[this.#wholes.was ? "whole" : "cut"], WORDS[this.#wholes.now ? "whole" : "cut"]];
    const goes = this.#was ? words.goes * (1 - clampedProgress(share, loses.gone)) : 0;
    const came = clampedProgress(share - gains.from, gains.to - gains.from);
    const comes = this.#was ? words.comes + (1 - words.comes) * came : 1;
    // Where both looks have something over the picture it stays all the way: an edge both have never goes out.
    const both = this.#now.picture?.tag.over !== undefined && this.#was?.picture?.tag.over !== undefined;
    const edges: Fade =
      both || !this.#was
        ? { goes: 0, comes: 1 }
        : { goes: over.goes * (1 - share), comes: over.comes + (1 - over.comes) * share };
    const live = { over: edges, ...this.#pictureAt(share) };
    if (this.#lens) poseLens(this.#lens, { ...now, turn: now.turn + turn }, live);
    const plates = new Map<string, PlateNow>();
    for (const [key, plate] of this.#now.plates) {
      const had = this.#start.plates.get(key);
      const from = had?.at ?? plateIn(plate.rect, this.#now.shape.window, this.#start.shape.window);
      const at = windowAt(from, plate.rect, share);
      const seen = had ? lerp(had.seen, 1, came) : comes;
      plates.set(key, { at, seen });
      for (const leaf of plate.leaves) putPlate(leaf, plate.rect, at, seen, lean);
    }
    const carry = this.#carry(this.#now.shape, now, this.#wholes.now);
    for (const leaf of this.#now.rest) carryLeaf(leaf, carry, comes, lean);
    // A flash lies over as much of the card as is seen, as bright as its own tween has it.
    for (const leaf of this.#now.glows) putPlate(leaf, this.#now.shape.window, now.window, 1, lean);
    if (this.#was)
      for (const [key, plate] of this.#poseWas(
        this.#was,
        now,
        goes,
        1 - clampedProgress(share, loses.gone),
        share,
        lean,
      ))
        plates.set(key, plate);
    this.#live = { ...live, plates, words: { goes, comes } };
  }

  #pictureAt(share: number): Pick<Midway, "dark" | "art" | "solid"> {
    const { dark, art, solid } = this.#start;
    const { picture } = this.#now;
    // One that leaves its row goes as it is, all of it at once.
    if (!picture) return { dark, art, solid: solid * (1 - share) };
    const will = darkOf(picture.tag);
    return {
      dark: {
        under: lerp(dark.under, will.under, share),
        all: lerp(dark.all, will.all, share),
        grow: lerp(dark.grow, will.grow, share),
      },
      art: scanOf(picture.body) ? lerp(art, 1, clampedProgress(share, DAWN)) : art * (1 - share),
      solid: lerp(solid, 1, share),
    };
  }

  /** Gives back the plates only the old look has, as they are by now. `left`: how much of a whole one is left. */
  #poseWas(
    was: Anatomy,
    now: CardShape,
    goes: number,
    left: number,
    share: number,
    lean: Lean,
  ): ReadonlyMap<string, PlateNow> {
    const plates = new Map<string, PlateNow>();
    for (const [key, { rect, leaves }] of was.plates) {
      const kept = this.#now.plates.has(key);
      const had = this.#start.plates.get(key);
      const at = windowAt(had?.at ?? rect, plateIn(rect, was.shape.window, this.#now.shape.window), share);
      const seen = had ? had.seen * left : goes;
      if (!kept) plates.set(key, { at, seen });
      for (const leaf of leaves) putPlate(leaf, rect, at, kept ? 0 : seen, lean);
    }
    const carry = this.#carry(was.shape, now, this.#wholes.was);
    // What lay behind its picture would cover the moving one, which lies under all of the old look.
    for (const leaf of was.rest) carryLeaf(leaf, carry, leaf.behind ? 0 : goes, lean);
    // The new look flashes for both.
    for (const leaf of was.glows) putPlate(leaf, was.shape.window, now.window, 0, lean);
    return plates;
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
      if (lens.veil?.scene) lens.veil.destroy();
      const { picture } = this.#now;
      if (picture?.body.scene) {
        picture.body.alpha = lens.alpha;
        for (const part of picture.tag.parts) (part as unknown as { alpha: number }).alpha = 1;
      }
    }
    const { plates, rest, glows } = this.#now;
    for (const leaf of [...[...plates.values()].flatMap(({ leaves }) => leaves), ...rest, ...glows]) home(leaf);
  }
}

function* partsOf({ body, tag }: NonNullable<Anatomy["picture"]>): Iterable<{ alpha: number }> {
  yield body as { alpha: number };
  for (const part of tag.parts) yield part as unknown as { alpha: number };
}

const footOf = (rect: Rect): Point => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height });

/** The texture of the larger copy of one scan, so a strip of sharp art does not blur as it sets off for a small card. */
function sharper(now: Phaser.GameObjects.Image, was: Phaser.GameObjects.Image | null): string {
  const { key } = now.texture;
  return was && was.width > now.width && tableKeyOf(was.texture.key) === tableKeyOf(key) ? was.texture.key : key;
}

function poseLens(lens: Lens, { window, art: seen, turn }: CardShape, live: Omit<Midway, "plates" | "words">): void {
  const { box, image, under, shade, over, veil, lost, keeps, leaves, of, was, drawn } = lens;
  const { over: edges, dark } = live;
  if (!box.scene) return;
  const art = keeps?.art ? artBehind(keeps.window, keeps.art, window) : seen;
  box.setAlpha(live.solid);
  const carried = carriedSince(drawn);
  const middle = middleOf(window);
  const here: Rect = { x: -window.width / 2, y: -window.height / 2, width: window.width, height: window.height };
  box.setPosition(middle.x + carried.x, middle.y + carried.y);
  box.setRotation(turn + carried.turn).setScale(carried.scale);
  // A card taken off the table while its copy flies (`card-lift.ts`) is off it here too.
  box.setVisible(drawn.body.visible && drawn.holders.every((holder) => holder.visible));
  if (image && art) {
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
    image.setAlpha(lens.scanAlpha * live.art);
  }
  of.under?.(under.clear(), here);
  of.over?.(over.clear(), here);
  over.setAlpha(leaves ? 1 : edges.comes);
  const darken = (g: Phaser.GameObjects.Graphics, alpha: number): void =>
    void fillCardShape(g.clear().fillStyle(surface.ink.hex, alpha), here, dark.grow);
  darken(shade, dark.under);
  if (veil?.scene) {
    veil.setPosition(box.x, box.y).setRotation(box.rotation).setScale(box.scaleX).setVisible(box.visible);
    darken(veil.setAlpha(live.solid), dark.all);
  }
  if (lost) was?.over?.(lost.clear().setAlpha(edges.goes), here);
}

/** Takes what something else did to the object since as how it belongs now. */
function settle(leaf: Leaf): boolean {
  const { object, put } = leaf;
  if (!object.scene) return false;
  if (!put) return true;
  const { x, y, scaleX, scaleY, alpha = put.alpha } = object;
  if (Math.abs(x - put.x) > 0.01 || Math.abs(y - put.y) > 0.01) Object.assign(leaf, { x, y });
  if (Math.abs(scaleX - put.scaleX) > 1e-4 || Math.abs(scaleY - put.scaleY) > 1e-4)
    Object.assign(leaf, { scaleX, scaleY });
  if (alpha !== put.alpha) leaf.alpha = alpha;
  return true;
}

/** As good as gone, but not 0: what fades out by itself meanwhile (a hit's flash) ends there, and that has to be told. */
const UNSEEN = 0.001;

/** How a loose card still leans on its way out of a fan: it has no box that turns all of it. */
interface Lean {
  readonly turn: number;
  readonly about: Point;
}

/** Puts it at `to` of what it lies in, turned with the card. */
function place(leaf: Leaf, to: Point, scale: Point, alpha: number, { turn, about }: Lean): void {
  const { object, lie } = leaf;
  const at = out(lie, to);
  const turned = out({ ...about, turn, scale: 1 }, { x: at.x - about.x, y: at.y - about.y });
  const { x, y } = turn === 0 ? to : into(lie, turned);
  turnTo(leaf, turn);
  const put: Put = {
    x,
    y,
    scaleX: leaf.scaleX * scale.x,
    scaleY: leaf.scaleY * scale.y,
    alpha: leaf.alpha * Math.max(alpha, UNSEEN),
  };
  leaf.put = put;
  leave(object, put);
}

/** Turns it by that much in all, on top of any turn of its own. */
function turnTo(leaf: Leaf, turn: number): void {
  if (turn === 0 && leaf.upright === null) return;
  leaf.upright ??= leaf.object.rotation;
  leaf.object.rotation = leaf.upright + turn;
  if (turn === 0) leaf.upright = null;
}

function leave(object: Movable, { alpha, ...place }: Put): void {
  Object.assign(object, place);
  if (object.alpha !== undefined) object.alpha = alpha;
}

function carryLeaf(leaf: Leaf, { scale, from, to }: ReturnType<typeof carryOf>, alpha: number, lean: Lean): void {
  if (!settle(leaf)) return;
  const at = out(leaf.lie, leaf);
  const there = { x: to.x + (at.x - from.x) * scale, y: to.y + (at.y - from.y) * scale };
  place(leaf, into(leaf.lie, there), { x: scale, y: scale }, alpha, lean);
}

/**
 * What a plate is painted with is stretched to it; its words keep their size and their place in its middle. Reckoned
 * as it lies inside the card: a card that leans is stretched along its own sides.
 */
function putPlate(leaf: Leaf, home: Rect, now: Rect, alpha: number, lean: Lean): void {
  if (!settle(leaf)) return;
  const [from, to] = [into(leaf.lie, middleOf(home)), into(leaf.lie, middleOf(now))];
  const scale =
    leaf.object.type === "Graphics" ? { x: now.width / home.width, y: now.height / home.height } : { x: 1, y: 1 };
  place(leaf, { x: to.x + (leaf.x - from.x) * scale.x, y: to.y + (leaf.y - from.y) * scale.y }, scale, alpha, lean);
}

function home(leaf: Leaf): void {
  if (!settle(leaf)) return;
  const { object, x, y, scaleX, scaleY, alpha } = leaf;
  leaf.put = null;
  turnTo(leaf, 0);
  leave(object, { x, y, scaleX, scaleY, alpha });
}
