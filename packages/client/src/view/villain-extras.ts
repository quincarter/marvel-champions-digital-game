/**
 * Where the villain's cards that are no enemy lie beside the minions: what is attached to him and the environments, a
 * tile each or, where those would be too narrow to read, a closed stack a group (`stack-fan.ts`). On a phone his
 * attachments are always a stack beside him. Rules: MC-digital-design, `table-layouts/prototypes/static/Mix-pile-*`.
 */

import type { Rect } from "./layout.js";
import { mirrored } from "./mirror.js";
import { enemyTiles, TILE_GAP, type EnemyTiles } from "./tile-rows.js";

export type ExtraGroup = "attached" | "environments";

export interface ExtraPlace {
  /** Whose stack it is; `"attached"` too for one that holds both groups, where there is no room for two. */
  readonly group: ExtraGroup;
  /** Its cards, counted through the attachments first and then the environments. */
  readonly first: number;
  readonly count: number;
  readonly rect: Rect;
}

export interface VillainExtras {
  readonly tiles: EnemyTiles;
  readonly places: readonly ExtraPlace[];
}

/** A tile narrower than this is not read: the group is a stack instead. */
export const LEAST_EXTRA_TILE = 58;
/** A phone's stack beside the villain: on the smallest, and on any wider. */
const PHONE_STACK = { low: 50, wide: 56, from: 320 } as const;
/** The least height of each of two stacks one over the other. */
const LEAST_HALF = 34;

/**
 * What stays closed of `places` while `opened` is out in a row of its own. In a stack both groups share, the one that is
 * out leaves the other behind under its own name, so each can always be opened.
 */
export function closedExtras(
  places: readonly ExtraPlace[],
  attached: number,
  opened: ExtraGroup | null,
): readonly ExtraPlace[] {
  return places.flatMap((place): ExtraPlace[] => {
    const environments = place.group === "attached" ? place.first + place.count - attached : 0;
    if (opened === null || environments <= 0) return place.group === opened ? [] : [place];
    return opened === "attached"
      ? [{ ...place, group: "environments", first: attached, count: environments }]
      : [{ ...place, count: place.count - environments }];
  });
}

/**
 * `places` at the other end of `row`: each group takes the slots opposite its own, and still reads from the left. What is
 * attached to the villain is then the outermost. Slot by slot, not as one block: two groups may share a grid's columns.
 */
export function extrasAtEnd(row: Rect, places: readonly ExtraPlace[]): readonly ExtraPlace[] {
  const slots = places.map(({ rect }) => mirrored([rect], row)[0]!);
  return places.map((place, index) => {
    const own = slots.filter((_slot, at) => places[at]!.group === place.group);
    const nth = places.slice(0, index).filter((one) => one.group === place.group).length;
    return { ...place, rect: own.sort((a, b) => a.y - b.y || a.x - b.x)[nth]! };
  });
}

export function villainExtras(
  rect: Rect,
  enemies: number,
  attached: number,
  environments: number,
  table: { readonly apart: boolean; readonly phone: boolean; readonly lowTable: boolean },
): VillainExtras {
  const { apart, phone, lowTable } = table;
  const groups = [
    { group: "attached" as const, first: 0, count: attached },
    { group: "environments" as const, first: attached, count: environments },
  ].filter((one) => one.count > 0);
  const stacked = new Set<ExtraGroup>(phone && attached > 1 ? ["attached"] : []);
  const widest = phone ? (rect.width >= PHONE_STACK.from ? PHONE_STACK.wide : PHONE_STACK.low) : undefined;
  const lay = (): EnemyTiles => {
    const slots = groups.reduce((sum, one) => sum + (stacked.has(one.group) ? 1 : one.count), 0);
    // Capped only where nothing but a stack stands there: tiles keep their own widths.
    const narrow = groups.length > 0 && groups.every((one) => stacked.has(one.group));
    return enemyTiles(rect, enemies, slots, apart, narrow && enemies > 0 ? widest : undefined, lowTable);
  };
  let tiles = lay();
  const small = tiles.extraTiles.length === 0 || tiles.extraTiles.some((slot) => slot.width < LEAST_EXTRA_TILE);
  if (environments > 1 && small) {
    stacked.add("environments");
    tiles = lay();
  }

  const box = tiles.extras;
  if (!box) return { tiles, places: [] };
  if (tiles.extraTiles.length > 0) {
    let at = 0;
    const places = groups.flatMap((one): ExtraPlace[] => {
      if (stacked.has(one.group)) return [{ ...one, rect: tiles.extraTiles[at++]! }];
      return Array.from({ length: one.count }, (_unused, index) => ({
        group: one.group,
        first: one.first + index,
        count: 1,
        rect: tiles.extraTiles[at++]!,
      }));
    });
    return { tiles, places };
  }
  if (groups.length < 2) return { tiles, places: groups.map((one) => ({ ...one, rect: box })) };
  const half = Math.floor((box.height - TILE_GAP) / 2);
  if (half < LEAST_HALF)
    return { tiles, places: [{ group: "attached", first: 0, count: attached + environments, rect: box }] };
  return {
    tiles,
    places: groups.map((one, row) => ({
      ...one,
      rect: { ...box, y: box.y + row * (half + TILE_GAP), height: half },
    })),
  };
}
