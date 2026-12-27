/**
 * Names what was drawn since `from` as one thing to a slide (`table-slide.ts`): a zone, or a card by its instance id.
 * What is not named goes with its zone.
 */

import type Phaser from "phaser";

const named = new WeakMap<object, string>();

export const slideKeyOf = (object: object): string | undefined => named.get(object);

export const nameForSlide = (object: object, key: string): void => void named.set(object, key);

export function slidesAs(scene: Phaser.Scene, from: number, key: string): void {
  for (const made of scene.children?.list.slice(from) ?? []) nameForSlide(made, key);
}
