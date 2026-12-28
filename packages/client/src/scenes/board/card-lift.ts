/**
 * Takes drawn cards off the table while their copies move, so the mat shows where they were, and puts each back when the
 * last motion holding it lets go. Shared by every motion: two that move the same card never hand it back early.
 */

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";

type Drawn = Phaser.GameObjects.GameObject & { visible: boolean; setVisible(on: boolean): unknown };

/** How many motions hold each object off the table. */
const holds = new WeakMap<object, number>();

export class CardLift {
  readonly #taken = new Map<object, readonly Drawn[]>();

  /** `holder` takes `parts` off the table (`off`), or lets go of what it took. */
  set(holder: object, parts: readonly Phaser.GameObjects.GameObject[], off: boolean): void {
    const taken = this.#taken.get(holder);
    if (off) {
      if (taken) return;
      // One hidden for a reason of its own stays so.
      const took = (parts as readonly Drawn[]).filter((part) => part.scene && (holds.has(part) || part.visible));
      for (const part of took) {
        holds.set(part, (holds.get(part) ?? 0) + 1);
        part.setVisible(false);
      }
      this.#taken.set(holder, took);
      return;
    }
    if (!taken) return;
    this.#taken.delete(holder);
    for (const part of taken) {
      const left = (holds.get(part) ?? 1) - 1;
      if (left > 0) holds.set(part, left);
      else {
        holds.delete(part);
        if (part.scene) part.setVisible(true);
      }
    }
  }

  clear(): void {
    for (const holder of [...this.#taken.keys()]) this.set(holder, [], false);
  }
}

/** The place a card has left: shown is the card off the table. */
export interface Slot {
  setVisible(empty: boolean): Slot;
}

export function cardSlot(lift: CardLift, parts: () => readonly Phaser.GameObjects.GameObject[]): Slot {
  const slot: Slot = {
    setVisible(empty) {
      lift.set(slot, parts(), empty);
      return slot;
    },
  };
  return slot;
}

type Parted = Phaser.GameObjects.GameObject & { list?: readonly Parted[] };

const holdsZone = (object: Parted): boolean =>
  object.type === "Zone" || (Array.isArray(object.list) && object.list.some(holdsZone));

/**
 * What of `object` can be hidden without taking a press away: all of it, or, where a press zone lies inside, everything
 * round the zone. A hidden box would take its zone with it.
 */
function unpressed(object: Parted): Phaser.GameObjects.GameObject[] {
  if (object.type === "Zone") return [];
  return holdsZone(object) ? (object.list ?? []).flatMap(unpressed) : [object];
}

/** Notes that what was drawn since `from` is the card `id`: its face and every plate, bar and counter on it. */
export function ownArt(
  frame: { readonly cardArt: Map<InstanceId, readonly Phaser.GameObjects.GameObject[]> },
  scene: Phaser.Scene,
  id: InstanceId,
  from: number,
  /** Objects drawn apart from that span. */
  also: readonly Phaser.GameObjects.GameObject[] = [],
): void {
  const drawn = [...(scene.children?.list.slice(from) ?? []), ...also].flatMap(unpressed);
  if (drawn.length === 0) return;
  frame.cardArt.set(id, [...new Set([...(frame.cardArt.get(id) ?? []), ...drawn])]);
}
