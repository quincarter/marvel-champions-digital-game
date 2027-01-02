/**
 * What a card on the table is drawn from, told apart so that it can be moved as a card and not as a finished drawing
 * (`card-zoom.ts`): the one picture of it, and the plates whose numbers stay in sight while the picture changes size.
 */

import type Phaser from "phaser";
import type { Rect } from "../../../view/layout.js";

type Made = Phaser.GameObjects.GameObject;
type Paint = (g: Phaser.GameObjects.Graphics, window: Rect) => void;

/** The dark of an exhausted card: how strong, how far past its picture, and whether its numbers lie under it too. */
export interface CardDark {
  readonly alpha: number;
  readonly grow: number;
  readonly all: boolean;
}

export interface CardPicture {
  /** What shows of the card's scan: all of it, or a cut of the art. */
  readonly window: Rect;
  /** What lies under the picture and over it (a shadow, an edge), for any window. */
  readonly under?: Paint;
  readonly over?: Paint;
  readonly dark?: CardDark;
  /** What those were drawn with. */
  readonly parts: readonly Made[];
}

export interface CardPlate {
  /** The same on every look of a card: its health is one bar, whether under a strip or across the whole card. */
  readonly key: string;
  readonly at: Rect;
}

/** A counter's plate: of two on one card, each slides to its own. */
export const counterKey = (name: string): string => `counter ${name}`;

const pictures = new WeakMap<object, CardPicture>();
const plates = new WeakMap<object, CardPlate>();

export const pictureOf = (object: object): CardPicture | undefined => pictures.get(object);
export const plateOf = (object: object): CardPlate | undefined => plates.get(object);

export const tagPicture = (image: object, picture: CardPicture): void => void pictures.set(image, picture);

/**
 * The card's body: its scan over the ground it lies on, or that ground alone for a card whose picture is missing or still
 * loading, which has to stay as solid on its way. `ground` is what `under` was drawn with.
 */
export function tagCard(scan: Made | null, window: Rect, under: Paint, ...ground: readonly [Made, ...Made[]]): void {
  tagPicture(scan ?? ground[0], { window, under, parts: scan ? ground : ground.slice(1) });
}

const pictureIn = (drawn: readonly Made[]): Made | undefined => {
  for (const made of drawn) {
    if (pictures.has(made)) return made;
    const held = (made as { readonly list?: readonly Made[] }).list;
    const inside = Array.isArray(held) ? pictureIn(held) : undefined;
    if (inside) return inside;
  }
  return undefined;
};

/** Whether anything drawn since `from` is a card's body. */
export const taggedSince = (scene: Phaser.Scene, from: number): boolean =>
  pictureIn(scene.children.list.slice(from)) !== undefined;

/** Lays `over` on the picture drawn since `from`, whoever drew it, over what already lies on it. */
export function tagPictureOver(scene: Phaser.Scene, from: number, over: Paint, ...parts: Made[]): void {
  const image = pictureIn(scene.children.list.slice(from));
  const picture = image && pictures.get(image);
  if (!picture) return;
  const both: Paint = (g, window) => {
    picture.over?.(g, window);
    over(g, window);
  };
  pictures.set(image, { ...picture, over: both, parts: [...picture.parts, ...parts] });
}

/** The card whose picture was drawn since `from` lies in this dark. */
export function tagDark(scene: Phaser.Scene, from: number, dark: CardDark, ...parts: Made[]): void {
  const image = pictureIn(scene.children.list.slice(from));
  const picture = image && pictures.get(image);
  if (picture) pictures.set(image, { ...picture, dark, parts: [...picture.parts, ...parts] });
}

export function tagPlate(objects: readonly object[], key: string, at: Rect): void {
  for (const object of objects) plates.set(object, { key, at });
}

/** Everything drawn since `from` is the plate `key`. */
export const plateSince = (scene: Phaser.Scene, from: number, key: string, at: Rect): void =>
  tagPlate(scene.children.list.slice(from), key, at);

/** How many objects are drawn, for `plateSince`. */
export const drawnSoFar = (scene: Phaser.Scene): number => scene.children.list.length;

const glows = new WeakSet<object>();
const stamps = new WeakSet<object>();

/** A hit's or a defeat's flash over the whole card: it fades by itself, whatever the card's words do meanwhile. */
export const tagGlow = (flash: object): void => void glows.add(flash);
export const isGlow = (object: object): boolean => glows.has(object);

/** What `held` was put in to be stamped on or off: it moves as one thing, and its own tween goes on inside that. */
export function tagStamp(box: object, held: readonly object[]): void {
  stamps.add(box);
  const plate = held.map((each) => plates.get(each)).find((each) => each !== undefined);
  if (plate) plates.set(box, plate);
}
export const isStamp = (object: object): boolean => stamps.has(object);
