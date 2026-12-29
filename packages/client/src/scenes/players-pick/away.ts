/**
 * The hero cards that have left their places for the question about players: what the table draws of each is hidden, so
 * the mat shows there. The table may draw itself again while they are away, so it is asked every frame.
 */

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { CardLift } from "../board/card-lift.js";

/** What the table says of a card it drew (`BoardScene.drawnCard`). */
export interface DrawnOnTable {
  drawnCard(id: InstanceId): {
    readonly rect: { x: number; y: number; width: number; height: number } | null;
    readonly parts: readonly Phaser.GameObjects.GameObject[];
  };
}

export class AwayCards {
  readonly #lift = new CardLift();
  readonly #held = new Map<InstanceId, { readonly holder: object; first: Phaser.GameObjects.GameObject }>();

  /** Keeps `ids` off the table; any other card that was away is put back. */
  keep(table: DrawnOnTable, ids: readonly InstanceId[]): void {
    for (const [id, { holder }] of this.#held) {
      if (ids.includes(id)) continue;
      this.#lift.set(holder, [], false);
      this.#held.delete(id);
    }
    for (const id of ids) {
      const { parts } = table.drawnCard(id);
      const first = parts[0];
      const held = this.#held.get(id);
      if (!first || held?.first === first) continue;
      const holder = held?.holder ?? {};
      this.#lift.set(holder, [], false);
      this.#lift.set(holder, parts, true);
      this.#held.set(id, { holder, first });
    }
  }

  release(): void {
    this.#lift.clear();
    this.#held.clear();
  }
}
