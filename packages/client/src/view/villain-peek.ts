/**
 * Room for the villain's attachments to peek out as card edges on his left (`view/attachment-edges.ts`), on a table that
 * draws him as his card in the villain's row. His card keeps its size: it moves along, and the minions' zone beside it
 * gives up only what it can spare. Pure layout: `scenes/board/loose/enemies.ts` draws what this decides.
 */
import { EDGE_MIN_STEP, edgeStepFor } from "./attachment-edges.js";
import { ENVIRONMENT_MIN_WIDTH } from "./environment-layout.js";
import { CARD_ASPECT, type Rect } from "./layout.js";
import { MINION_READ } from "./villain-row.js";

const GAP = 8;
/** A minion's card beside the villain's, as a share of it (`view/loose-enemies.ts`). */
const MINION_OF_VILLAIN = 0.82;
/** More than these lie in rows or as a group, and need only the room to be read in. */
const FULL_SIZE_MINIONS = 2;
const MINIONS_KEPT = 4;
const OTHER_VILLAIN_WIDTH = 150;

export interface VillainPeekInput {
  /** The villain's own spot; his card lies at its right end. */
  readonly spot: Rect;
  /** The rest of his row, beside the spot on either side. */
  readonly zone: Rect;
  readonly attached: number;
  readonly minions: number;
  readonly otherVillains: number;
  readonly environments: number;
}

export interface VillainPeek {
  readonly spot: Rect;
  readonly zone: Rect;
  /** Where the edges go: against the card's left side. */
  readonly room: Rect;
}

/** What the rest of the row must keep for its own cards to lie whole. */
function keptFor(input: VillainPeekInput, cardWidth: number): number {
  const full = Math.round(cardWidth * MINION_OF_VILLAIN);
  const each = input.minions > FULL_SIZE_MINIONS ? Math.min(full, MINION_READ) : full;
  const minions = Math.min(input.minions, MINIONS_KEPT) * (each + GAP);
  const others = input.otherVillains > 0 ? OTHER_VILLAIN_WIDTH + GAP : 0;
  const environments = Math.min(input.environments, 2) * (ENVIRONMENT_MIN_WIDTH + GAP);
  return minions + others + environments;
}

/** Null with nothing attached, or with no room for even one edge: the badge says it there. */
export function villainPeek(input: VillainPeekInput): VillainPeek | null {
  const { spot, zone, attached } = input;
  if (attached <= 0) return null;
  const width = Math.min(Math.floor(spot.height * CARD_ASPECT), spot.width);
  const height = Math.min(spot.height, Math.floor(width / CARD_ASPECT));
  const free = spot.width - width;
  const wanted = attached * edgeStepFor(height);
  const spare = Math.max(0, zone.width - keptFor(input, width));
  const shift = Math.floor(Math.max(0, Math.min(wanted - free, spare)));
  const room = Math.min(wanted, free + shift);
  // With several, room for one edge and the count of the rest at the least, else the badge says more.
  if (room < EDGE_MIN_STEP * Math.min(attached, 2)) return null;
  // The row is on his right, or turned round with the mat and on his left.
  const onRight = zone.x >= spot.x;
  const moved: Rect = { ...spot, x: onRight ? spot.x : spot.x - shift, width: spot.width + shift };
  const x = moved.x + moved.width - width;
  return {
    spot: moved,
    zone: { ...zone, x: onRight ? zone.x + shift : zone.x, width: zone.width - shift },
    room: { x: x - room, y: spot.y, width: room, height },
  };
}
