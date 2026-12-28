/**
 * What a hand card is worth as a resource, at a glance (issue #659): a tile for each resource it makes now, and what
 * its own text can double it to, in the colour of the condition. Read from the card's rules data, never from its name.
 * Plain numbers and rectangles; `scenes/board/hand-resources.ts` draws them.
 */
import type { AnyCard, ResourceIconType } from "@mc/content";
import type { EngineDeps, ValueSpec } from "@mc/engine";
import type { Rect } from "./layout.js";

const ASPECTS = ["aggression", "basic", "justice", "leadership", "pool", "protection"] as const;

/** What doubling waits for: a card of an aspect ('Pool's own health too), or anything else the card's text names. */
export type DoublingFor = (typeof ASPECTS)[number] | "other";

/**
 * What the card's own text doubles its resources for, when `made`, all it makes now, does not have that in it yet.
 * Null for a card with no such text.
 */
export function doublingOf(card: AnyCard, made: number, deps: EngineDeps): DoublingFor | null {
  for (const ref of "abilities" in card ? card.abilities : []) {
    const trigger = deps.abilities[ref.id]?.trigger;
    const doubles = trigger?.kind === "constant" ? trigger.resourceMultiplier : undefined;
    // "Double … while paying for this card" is about the cards spent on it, not about spending it.
    if (!doubles || "forThisCard" in doubles) continue;
    if ("whilePayingFor" in doubles) {
      if (doubles.factor !== 2) continue;
      return ASPECTS.find((aspect) => aspect === doubles.whilePayingFor.aspect) ?? "other";
    }
    // Its own state decides, so what it makes now already says whether it doubles.
    if (!canDouble(doubles.factor) || made > printedResources(card)) continue;
    return "aspect" in card && card.aspect === "pool" ? "pool" : "other";
  }
  return null;
}

/** Whether a factor is 2, or is while some condition holds: anything else is not a "x2". */
function canDouble(factor: number | ValueSpec | undefined): boolean {
  if (typeof factor !== "object") return factor === 2;
  if (factor.kind === "conditional") return canDouble(factor.then) || canDouble(factor.else);
  return factor.kind === "const" && factor.value === 2;
}

/** How many icons the card prints for spending it. */
function printedResources(card: AnyCard): number {
  const icons = "producesIcons" in card ? card.producesIcons : "resourceIcons" in card ? card.resourceIcons : undefined;
  return Object.values(icons ?? {}).reduce((sum, count) => sum + count, 0);
}

export interface ResourceTile {
  readonly icon: ResourceIconType;
  readonly at: Rect;
  /** How many it stands for, when there is no room for one tile each; written in the tile's width to its right. */
  readonly count: number;
}

export interface HandResourceTiles {
  readonly tiles: readonly ResourceTile[];
  /** The "x2" half behind the first tile. */
  readonly doubling: Rect | null;
}

/** Tile sides tried, largest first, as shares of the card's width, never under what still reads. */
const SIDES = [0.17, 0.14];
const LEAST_SIDE = 13;
const MOST_SIDE = 30;
/** Each tile's edge lies over the next one's. */
const STACKED = 0.94;
/** Where the second half stands behind the first (bluefireF5ran's picture). */
const BEHIND = { x: 0.77, y: 0.11 } as const;

/**
 * Tiles down the left of a hand card, in `room` (the part of it that shows, under any price) and clear of `taken` (a
 * tag that says why the card waits). They start at `from`, or higher where that leaves no room. Null when none fit.
 */
export function handResourceTiles(
  icons: readonly ResourceIconType[],
  doubles: boolean,
  cardWidth: number,
  room: Rect,
  from: number,
  taken: readonly Rect[],
): HandResourceTiles | null {
  if (icons.length === 0) return null;
  const each = icons.map((icon) => ({ icon, count: 1 }));
  const grouped = [...new Set(icons)].map((icon) => ({ icon, count: icons.filter((other) => other === icon).length }));
  // Down the side with what it can double to, else without, else along the top, else one tile for each kind with its
  // count beside it: what the card makes now is never given up for what it could make.
  const shapes = [
    ...(doubles ? [{ stack: each, across: 0, down: STACKED, doubled: true }] : []),
    { stack: each, across: 0, down: STACKED, doubled: false },
    ...(each.length > 1 ? [{ stack: each, across: STACKED, down: 0, doubled: false }] : []),
    ...(grouped.length < each.length ? [{ stack: grouped, across: 0, down: STACKED, doubled: false }] : []),
  ];
  for (const { stack, across, down, doubled } of shapes)
    for (const share of SIDES) {
      const side = Math.max(LEAST_SIDE, Math.min(MOST_SIDE, cardWidth * share));
      const more = stack.length - 1;
      const beside = doubled ? BEHIND.x : stack.some(({ count }) => count > 1) ? 1 : 0;
      const spot = freeSpot(
        room,
        from,
        taken,
        side * (1 + more * across + beside),
        side * (1 + more * down + (doubled ? BEHIND.y : 0)),
      );
      if (!spot) continue;
      return {
        tiles: stack.map((tile, index) => ({
          ...tile,
          at: { x: spot.x + index * side * across, y: spot.y + index * side * down, width: side, height: side },
        })),
        doubling: doubled
          ? { x: spot.x + side * BEHIND.x, y: spot.y + side * BEHIND.y, width: side, height: side }
          : null,
      };
    }
  return null;
}

/**
 * The tiles on the hand card at `face`, of which `shown` is in sight: under its printed cost and type, or right under
 * the cost on a card shown low. Only where nothing fits there do they go beside the cost, over the card's name.
 */
export function handCardTiles(
  icons: readonly ResourceIconType[],
  doubles: boolean,
  costs: boolean,
  face: Rect,
  shown: Rect,
  taken: readonly Rect[],
): HandResourceTiles | null {
  const below = (top: number, clearOf: readonly Rect[]): HandResourceTiles | null =>
    handResourceTiles(
      icons,
      doubles,
      Math.min(face.width, face.height),
      { ...shown, y: top, height: shown.y + shown.height - top },
      face.y + face.height * 0.19,
      clearOf,
    );
  if (!costs) return below(face.y + 2, taken);
  const cost: Rect = { x: face.x, y: face.y, width: face.width * 0.2, height: Math.max(20, face.height * 0.12) };
  return below(cost.y + cost.height, taken) ?? below(face.y + 2, [...taken, cost]);
}

/** The first free place down the left from `from`, then at the top, or else beside what is in the way. */
function freeSpot(
  room: Rect,
  from: number,
  taken: readonly Rect[],
  width: number,
  height: number,
): { readonly x: number; readonly y: number } | null {
  const xs = [room.x, ...taken.map((at) => at.x + at.width + 1)];
  const ys = [from, ...taken.map((at) => at.y + at.height + 1), room.y];
  for (const x of xs)
    for (const y of ys) {
      if (x < room.x || y < room.y || x + width > room.x + room.width || y + height > room.y + room.height) continue;
      const free = taken.every(
        (at) => x >= at.x + at.width || x + width <= at.x || y >= at.y + at.height || y + height <= at.y,
      );
      if (free) return { x, y };
    }
  return null;
}
