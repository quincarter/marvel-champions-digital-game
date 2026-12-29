/**
 * The hero's and the villain's own cards on their way to where the player has just put them
 * (`view/character-card-path.ts`): the parts each card was drawn with are moved as one, sized, turned and faded, never
 * redrawn. The slide of the table around them (`table-slide.ts`) keeps the time.
 */

import type Phaser from "phaser";
import type { CardSpot } from "../../view/character-card.js";
import {
  cardPath,
  pathMs,
  placeAt,
  restingPlace,
  type CardPath,
  type CardPlace,
} from "../../view/character-card-path.js";

/** A character's own card as a draw left it. */
export interface SideCard {
  /** Where it lies on this table; null where the player hides it. */
  readonly spot: CardSpot | null;
  /** What it was drawn as and where. Null for one that cannot be seen. A card on its way off is still drawn. */
  readonly drawn: { readonly spot: CardSpot; readonly at: CardPlace; readonly parts: readonly CardPart[] } | null;
}

/** Whether a card was only drawn to be seen going. */
export const leaves = ({ spot, drawn }: SideCard): boolean => drawn !== null && drawn.spot !== spot;

export type SideCards = ReadonlyMap<string, SideCard>;

export type CardPart = Phaser.GameObjects.GameObject & {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  alpha: number;
  depth: number;
  setDepth(depth: number): unknown;
};

/**
 * Over the table's cards while a card crosses them, as one that attacks (`loose/motion.ts`). The side it goes in under is
 * raised over it for that, and what lies over the sides (the buttons at their feet) over both.
 */
const CROSSING = 905;

interface Way {
  readonly path: CardPath;
  /** It set out from partway of one that had it over the table's cards: it stays there. */
  readonly raised: boolean;
}

interface Moving extends Way {
  readonly id: string;
  readonly at: CardPlace;
  /** Nothing of it stays on the table once it is there: only this draw still has it. */
  readonly leaves: boolean;
  /** The rest of its side. */
  readonly side: readonly CardPart[];
  readonly parts: readonly (Pick<CardPart, "x" | "y" | "scaleX" | "scaleY" | "rotation" | "alpha"> & {
    readonly part: CardPart;
  })[];
  under: boolean | null;
}

/** Whether a card leaves the place among the rest that the draw gave it: one that fades or stays under its side does not. */
const crosses = ({ path, at, raised }: Moving): boolean => raised || path.out !== null || path.from.under !== at.under;

/** Where a card lies on its table, seen or not. One still on its way off lies nowhere. */
function placeOf(card: SideCard | undefined): CardPlace | null {
  if (!card?.spot) return null;
  return card.drawn?.spot === card.spot ? card.drawn.at : restingPlace(card.spot);
}

export class CharacterCardSlide {
  #ways = new Map<string, Way>();
  #moving: Moving[] = [];
  /** What was raised, and the depth it had. */
  readonly #raised = new Map<CardPart, number>();

  /** How long the longest way takes. */
  get lasts(): number {
    return Math.max(0, ...[...this.#ways.values()].map(({ path }) => pathMs(path)));
  }

  /** Sets the cards off from `before`, or from where they are `ms` into the way they are still on. */
  start(before: SideCards, after: SideCards, ms: number | null): void {
    const under = this.#ways;
    const over = new Set(this.#moving.filter(crosses).map(({ id }) => id));
    this.#ways = new Map();
    for (const id of new Set([...before.keys(), ...after.keys()])) {
      const [was, is] = [before.get(id), after.get(id)];
      if (!was?.drawn && !is?.drawn) continue;
      const way = ms === null ? undefined : under.get(id);
      const from = way ? placeAt(way.path, ms!) : placeOf(was);
      const path = cardPath(from, placeOf(is), [is?.spot ?? null, was?.spot ?? null, was?.drawn?.spot ?? null]);
      if (path) this.#ways.set(id, { path, raised: way !== undefined && over.has(id) });
    }
  }

  /**
   * The table has been drawn: takes up what each card is drawn with now. `sides`: each side of the table as drawn, its
   * card with it. `over`: what is drawn over the sides.
   */
  take(cards: SideCards, sides: readonly (readonly CardPart[])[], over: readonly CardPart[]): void {
    this.#moving = [];
    this.#raised.clear();
    for (const [id, way] of this.#ways) {
      const card = cards.get(id);
      const drawn = card?.drawn;
      if (!drawn) continue;
      const parts = drawn.parts.map((part) => {
        const { x, y, scaleX, scaleY, rotation, alpha } = part;
        return { part, x, y, scaleX, scaleY, rotation, alpha };
      });
      const own = sides.find((side) => drawn.parts.some((part) => side.includes(part))) ?? [];
      const side = own.filter((part) => !drawn.parts.includes(part));
      this.#moving.push({ id, ...way, at: drawn.at, leaves: leaves(card), side, parts, under: null });
    }
    if (this.#moving.some(crosses)) this.#raise(over, CROSSING + 2);
  }

  pose(ms: number): void {
    for (const moving of this.#moving) {
      const now = placeAt(moving.path, ms);
      const { at, parts } = moving;
      const scale = now.height / at.height;
      const turn = now.angle - at.angle;
      const [cos, sin] = [Math.cos(turn) * scale, Math.sin(turn) * scale];
      for (const { part, x, y, scaleX, scaleY, rotation, alpha } of parts) {
        const [dx, dy] = [x - at.x, y - at.y];
        part.x = now.x + dx * cos - dy * sin;
        part.y = now.y + dx * sin + dy * cos;
        part.scaleX = scaleX * scale;
        part.scaleY = scaleY * scale;
        part.rotation = rotation + turn;
        part.alpha = alpha * now.alpha;
      }
      if (crosses(moving) && moving.under !== now.under) this.#layer(moving, now.under);
    }
  }

  #layer(moving: Moving, under: boolean): void {
    moving.under = under;
    this.#raise(
      moving.parts.map(({ part }) => part),
      CROSSING,
    );
    this.#raise(moving.side, under ? CROSSING + 1 : 0);
  }

  /** `by` over where each was drawn. */
  #raise(parts: readonly CardPart[], by: number): void {
    for (const part of parts) {
      const drawn = this.#raised.get(part) ?? part.depth;
      this.#raised.set(part, drawn);
      part.setDepth(drawn + by);
    }
  }

  /** Everything as drawn, and a card on its way off gone: the draw that leaves it out may have to wait. */
  end(): void {
    for (const { parts, leaves } of this.#moving)
      for (const { part, ...drawn } of parts) {
        Object.assign(part, drawn, leaves ? { alpha: 0 } : {});
      }
    for (const [part, depth] of this.#raised) part.setDepth(depth);
    this.#raised.clear();
    this.#moving = [];
    this.#ways = new Map();
  }
}
