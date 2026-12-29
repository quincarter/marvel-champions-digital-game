/** What a table's parts were drawn as, card by card: for a way in, or a setup, that moves each card by itself. */
import type Phaser from "phaser";

/** The properties a way in changes, as any drawn object may or may not have them. */
export interface Drawn {
  readonly type: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  alpha?: number;
  scaleX?: number;
  scaleY?: number;
  readonly list?: readonly Phaser.GameObjects.GameObject[];
  readonly scene?: unknown;
}

export interface CardGroup {
  readonly objects: readonly Phaser.GameObjects.GameObject[];
  /** What the card grows about, or null where nothing says where it is. */
  readonly centre: { readonly x: number; readonly y: number } | null;
}

export const drawnOf = (object: Phaser.GameObjects.GameObject): Drawn => object as unknown as Drawn;

/** A container that only holds cards' own containers (a fanned hand) is opened, so each card drops by itself. */
function opened(object: Phaser.GameObjects.GameObject): readonly Phaser.GameObjects.GameObject[] {
  const { x, y, list } = drawnOf(object);
  const holds =
    x === 0 && y === 0 && list && list.length > 1 && list.every((child) => drawnOf(child).type === "Container");
  return holds ? list : [object];
}

function centreOf(objects: readonly Phaser.GameObjects.GameObject[]): CardGroup["centre"] {
  const all = objects.map(drawnOf);
  const zones = all.filter((object) => object.type === "Zone");
  if (zones.length > 0) {
    const left = Math.min(...zones.map((zone) => zone.x));
    const right = Math.max(...zones.map((zone) => zone.x + (zone.width ?? 0)));
    const top = Math.min(...zones.map((zone) => zone.y));
    const bottom = Math.max(...zones.map((zone) => zone.y + (zone.height ?? 0)));
    return { x: (left + right) / 2, y: (top + bottom) / 2 };
  }
  const own = all.length === 1 && all[0]!.type === "Container" && (all[0]!.x !== 0 || all[0]!.y !== 0);
  return own ? { x: all[0]!.x, y: all[0]!.y } : null;
}

/**
 * A part's objects, card by card. A card is drawn as its shapes and words and then its tap zones, so a zone followed by
 * anything else ends one; what trails the last zone (a caption) goes with the card before it.
 */
export function cardGroups(objects: readonly Phaser.GameObjects.GameObject[]): CardGroup[] {
  const groups: Phaser.GameObjects.GameObject[][] = [];
  let run: Phaser.GameObjects.GameObject[] = [];
  let zoned = false;
  const close = (): void => {
    if (run.length === 0) return;
    if (!zoned && groups.length > 0) groups[groups.length - 1]!.push(...run);
    else groups.push(run);
    run = [];
    zoned = false;
  };
  for (const object of objects) {
    const inside = opened(object);
    if (inside[0] !== object) {
      close();
      for (const card of inside) groups.push([card]);
      continue;
    }
    const zone = drawnOf(object).type === "Zone";
    if (zoned && !zone) close();
    run.push(object);
    zoned ||= zone;
  }
  close();
  return groups.map((each) => ({ objects: each, centre: centreOf(each) }));
}
