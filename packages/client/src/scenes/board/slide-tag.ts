/**
 * Names what was drawn since `from` as one thing to a slide (`table-slide.ts`): a zone, or a card by its instance id.
 * What is not named goes with its zone.
 */

import type Phaser from "phaser";

const named = new WeakMap<object, string>();

export const slideKeyOf = (object: object): string | undefined => named.get(object);

export const nameForSlide = (object: object, key: string): void => void named.set(object, key);

/** What a side of the table is painted with (its ground and picture), apart from what is written on it. */
export const SIDE_ART = "side-art";

/** A side's health bar, and its attack and scheme numbers, which come in after it. */
export const SIDE_HEALTH = "side-health";
export const SIDE_STATS = "side-stats";

export function slidesAs(scene: Phaser.Scene, from: number, key: string): void {
  for (const made of scene.children?.list.slice(from) ?? []) nameForSlide(made, key);
}
