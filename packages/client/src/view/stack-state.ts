/**
 * Which card is in front of each stack of a loose-cards table, and which stack is opened out. The scene keeps one across draws and forgets it when the
 * table closes; nothing of it is in the game.
 */

import type { InstanceId } from "@mc/engine";
import type { PlayGroup } from "./play-sheet.js";
import { StackSlides } from "./stack-slide.js";
import type { ExtraGroup } from "./villain-extras.js";

/** A group of cards that lies together and folds into one stack. The villain's (`villain-extras.ts`) open a sheet. */
export type StackGroup = "schemes" | "enemies" | PlayGroup | ExtraGroup;

export class StackState {
  /** The slides of the closed stacks' front cards. */
  readonly slides = new StackSlides();
  readonly #fronts = new Map<StackGroup, { readonly id: InstanceId; readonly index: number }>();
  readonly #focused = new Map<StackGroup, InstanceId | null>();
  #opened: StackGroup | null = null;
  readonly #redraw: () => void;
  readonly #turned: (open: boolean) => void;

  /** `turned` hears a group open or close, for its sound. */
  constructor(redraw: () => void, turned: (open: boolean) => void = () => {}) {
    this.#redraw = redraw;
    this.#turned = turned;
  }

  /** The table is about to be drawn. */
  drawing(): void {
    this.slides.nextDraw();
  }

  /** The one group opened out. */
  get opened(): StackGroup | null {
    return this.#opened;
  }

  /** Opens `group` out, any other one closing, or closes it when it is the one open. */
  toggle(group: StackGroup): void {
    if (this.#opened === group) return void this.close();
    this.#opened = group;
    this.#turned(true);
    this.#redraw();
  }

  /** False with nothing open. */
  close(): boolean {
    if (this.#opened === null) return false;
    this.#opened = null;
    this.#turned(false);
    this.#redraw();
    return true;
  }

  /**
   * The place in `ids` of the card in front. A card the keyboard or pad has just come to (`focused`) comes forward;
   * where the one in front has left the table, whichever took its place does.
   */
  frontOf(group: StackGroup, ids: readonly InstanceId[], focused: InstanceId | null): number {
    const cameTo = focused !== (this.#focused.get(group) ?? null) ? focused : null;
    this.#focused.set(group, focused);
    const known = this.#fronts.get(group);
    const wanted = ids.indexOf(cameTo ?? known?.id ?? ids[0]!);
    const index = wanted >= 0 ? wanted : Math.max(0, Math.min(ids.length - 1, known?.index ?? 0));
    this.#fronts.set(group, { id: ids[index]!, index });
    return index;
  }

  bring(group: StackGroup, id: InstanceId, index: number): void {
    if (this.#fronts.get(group)?.id === id) return;
    this.#fronts.set(group, { id, index });
    this.#redraw();
  }

  reset(): void {
    this.#opened = null;
    this.#fronts.clear();
    this.#focused.clear();
    this.slides.reset();
  }
}
