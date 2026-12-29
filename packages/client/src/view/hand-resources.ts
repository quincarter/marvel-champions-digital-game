/**
 * What a hand card is worth as a resource, at a glance (issue #659): a tile for each resource it makes now, and under
 * them what its own text multiplies them by, with the symbol and colour of what that is for. Read from the card's rules
 * data, never from its name. Plain numbers and rectangles; `scenes/board/hand-resources.ts` draws them.
 */
import type { AnyCard, ResourceIconType } from "@mc/content";
import type { EngineDeps } from "@mc/engine";
import type { Rect } from "./layout.js";

const ASPECTS = ["aggression", "basic", "justice", "leadership", "pool", "protection"] as const;
const TRAITS = { AERIAL: "aerial", PSIONIC: "psionic" } as const;

/** What multiplying waits for: a card of an aspect or a trait, 'Pool's own health, or anything else the text names. */
export type MultiplyingFor = (typeof ASPECTS)[number] | (typeof TRAITS)[keyof typeof TRAITS] | "other";

export interface Multiplying {
  readonly mark: `${MultiplyingFor}-x2` | "pool-x3";
  /** The resources it stands under: what it multiplies. */
  readonly over: readonly ResourceIconType[];
}

/**
 * What the card's own text multiplies its resources by, given `made`, all it makes now. One that waits for the card
 * being paid for is always told; one the table decides (a 'Pool card's, by the hero's health) only while it is so.
 */
export function multiplyingOf(card: AnyCard, made: readonly ResourceIconType[], deps: EngineDeps): Multiplying | null {
  for (const ref of "abilities" in card ? card.abilities : []) {
    const trigger = deps.abilities[ref.id]?.trigger;
    const multiplies = trigger?.kind === "constant" ? trigger.resourceMultiplier : undefined;
    // "Double … while paying for this card" is about the cards spent on it, not about spending it.
    if (!multiplies || "forThisCard" in multiplies) continue;
    if ("whilePayingFor" in multiplies) {
      if (multiplies.factor !== 2) continue;
      const { aspect, trait } = multiplies.whilePayingFor;
      const named = ASPECTS.find((each) => each === aspect) ?? traitMark(trait) ?? "other";
      return { mark: `${named}-x2`, over: made };
    }
    if (multiplies.factor === undefined) continue;
    const printed = printedResources(card);
    const times = made.length / printed;
    const over = made.slice(0, printed);
    const pool = "aspect" in card && card.aspect === "pool";
    if (times === 2) return { mark: pool ? "pool-x2" : "other-x2", over };
    if (times === 3 && pool) return { mark: "pool-x3", over };
  }
  return null;
}

const traitMark = (trait: unknown): MultiplyingFor | undefined =>
  Object.entries(TRAITS).find(([name]) => name === trait)?.[1];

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
  /** The tile for what multiplies them, right under the last one. */
  readonly multiplier: Rect | null;
}

/** Tile sides tried, largest first, as shares of the card's width, never under what still reads. */
const SIDES = [0.17, 0.14];
const LEAST_SIDE = 13;
const MOST_SIDE = 30;
/** Each tile's edge lies over the next one's. */
const STACKED = 0.94;
/** How far down from the last resource the multiplier lies, their edges nested (bluefireF5ran's picture). */
const UNDER = 188 / 256;

/**
 * Tiles down the left of a hand card, in `room` (the part of it that shows, under any price) and clear of `taken` (a
 * tag that says why the card waits). They start at `from`, or higher where that leaves no room. Null when none fit.
 * `multiplied`: the resources shown over a multiplier, or null for a card without one.
 */
export function handResourceTiles(
  icons: readonly ResourceIconType[],
  multiplied: readonly ResourceIconType[] | null,
  cardWidth: number,
  room: Rect,
  from: number,
  taken: readonly Rect[],
): HandResourceTiles | null {
  if (icons.length === 0) return null;
  const oneEach = (all: readonly ResourceIconType[]) => all.map((icon) => ({ icon, count: 1 }));
  const each = oneEach(icons);
  const grouped = [...new Set(icons)].map((icon) => ({ icon, count: icons.filter((other) => other === icon).length }));
  // Down the side over what multiplies them, else without it, else along the top, else one tile for each kind with its
  // count beside it: what the card makes now is never given up for what it could make.
  const shapes = [
    ...(multiplied ? [{ stack: oneEach(multiplied), across: 0, down: STACKED, under: UNDER }] : []),
    { stack: each, across: 0, down: STACKED, under: 0 },
    ...(each.length > 1 ? [{ stack: each, across: STACKED, down: 0, under: 0 }] : []),
    ...(grouped.length < each.length ? [{ stack: grouped, across: 0, down: STACKED, under: 0 }] : []),
  ];
  for (const { stack, across, down, under } of shapes)
    for (const share of SIDES) {
      const side = Math.max(LEAST_SIDE, Math.min(MOST_SIDE, cardWidth * share));
      const more = stack.length - 1;
      const beside = stack.some(({ count }) => count > 1) ? 1 : 0;
      const spot = freeSpot(room, from, taken, side * (1 + more * across + beside), side * (1 + more * down + under));
      if (!spot) continue;
      return {
        tiles: stack.map((tile, index) => ({
          ...tile,
          at: { x: spot.x + index * side * across, y: spot.y + index * side * down, width: side, height: side },
        })),
        multiplier:
          under > 0 ? { x: spot.x, y: spot.y + side * (more * down + under), width: side, height: side } : null,
      };
    }
  return null;
}

/**
 * The tiles on the hand card at `face`, of which `shown` is in sight: under its printed cost and type, or right under
 * the cost on a card shown low, and beside an ally's printed THW and ATK, else under them. Only where nothing fits there
 * do they go beside the cost, over the card's name.
 */
export function handCardTiles(
  icons: readonly ResourceIconType[],
  multiplied: readonly ResourceIconType[] | null,
  prints: { readonly costs: boolean; readonly ally: boolean },
  face: Rect,
  shown: Rect,
  taken: readonly Rect[],
): HandResourceTiles | null {
  const below = (top: number, clearOf: readonly Rect[], right = 0): HandResourceTiles | null =>
    handResourceTiles(
      icons,
      multiplied,
      Math.min(face.width, face.height),
      { x: shown.x + right, y: top, width: shown.width - right, height: shown.y + shown.height - top },
      face.y + face.height * 0.19,
      clearOf,
    );
  if (!prints.costs) return below(face.y + 2, taken);
  const cost: Rect = { x: face.x, y: face.y, width: face.width * 0.2, height: Math.max(20, face.height * 0.12) };
  const top = cost.y + cost.height;
  if (prints.ally) {
    const stats = {
      x: face.x,
      y: face.y + face.height * STATS.from,
      width: face.width * STATS.width,
      height: face.height * (STATS.to - STATS.from),
    };
    const clear = below(top, taken, stats.x + stats.width - shown.x) ?? below(top, [...taken, stats]);
    if (clear) return clear;
  }
  return below(top, taken) ?? below(face.y + 2, [...taken, cost]);
}

/** Where an ally prints its THW and ATK, as shares of the card. */
const STATS = { from: 0.17, to: 0.55, width: 0.2 };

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
