/**
 * Which card is in front of each stack of a loose-cards table. The scene keeps one across draws and forgets it when the
 * table closes; nothing of it is in the game.
 */

import type { InstanceId } from "@mc/engine";
import type { PlayGroup } from "./play-sheet.js";

/** A group of cards that lies together and folds into one stack. */
export type StackGroup = "schemes" | "enemies" | PlayGroup;

export class StackState {
  readonly #fronts = new Map<StackGroup, { readonly id: InstanceId; readonly index: number }>();
  readonly #focused = new Map<StackGroup, InstanceId | null>();
  readonly #redraw: () => void;

  constructor(redraw: () => void) {
    this.#redraw = redraw;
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
    this.#fronts.clear();
    this.#focused.clear();
  }
}
