/**
 * What a hero brings besides the cards they play (form cards, second decks with their used piles) on a table of loose
 * cards: small whole cards at the hero. Which there are, and where they lie: over the name on a side of the table, or in
 * a narrow column between the hero's card and the cards in play. A small screen's are tiles (`own-tiles.ts`). Pure.
 */
import type { InstanceId } from "@mc/engine";
import type {
  BoardModel,
  FormCardGroup,
  FormCardView,
  SeparateDeckOutsideCard,
  SeparateDeckPile,
} from "./board-model.js";
import { CARD_ASPECT, type BoardLayout, type Rect, type TableSide } from "./layout.js";

export type OwnCard =
  /** `single`: the only one of its kind, which turns over; the others of a set are facedown while one is in force. */
  | { readonly kind: "form"; readonly key: string; readonly card: FormCardView; readonly single: boolean }
  /** A whole set on one tile, where there is no width for each. */
  | { readonly kind: "forms"; readonly key: string; readonly group: FormCardGroup }
  | { readonly kind: "deck" | "used" | "out"; readonly key: string; readonly deck: SeparateDeckPile };

/** The form cards in printed order, then each deck, its used pile, and its cards that are out of it (a Labor in play). */
export const ownCards = ({
  formCards,
  separateDecks,
}: Pick<BoardModel, "formCards" | "separateDecks">): readonly OwnCard[] => [
  ...formCards.flatMap(({ cards }) =>
    cards.map((card): OwnCard => ({ kind: "form", key: card.instanceId, card, single: cards.length === 1 })),
  ),
  ...separateDecks.flatMap((deck): OwnCard[] => [
    { kind: "deck", key: `deck:${deck.name}`, deck },
    ...(deck.hasDiscard ? [{ kind: "used" as const, key: `used:${deck.name}`, deck }] : []),
    ...(deck.outside.length > 0 ? [{ kind: "out" as const, key: `out:${deck.name}`, deck }] : []),
  ]),
];

/** The same with each set of form cards on one tile. */
export const foldedOwnCards = (model: Pick<BoardModel, "formCards" | "separateDecks">): readonly OwnCard[] => [
  ...model.formCards.flatMap((group): readonly OwnCard[] =>
    group.cards.length > 1
      ? [{ kind: "forms", key: `forms:${group.formType}`, group }]
      : ownCards({ formCards: [group], separateDecks: [] }),
  ),
  ...ownCards({ formCards: [], separateDecks: model.separateDecks }),
];

/** Those the hero's side may lay over the name. A table of picture tiles keeps them all in its play area. */
export const ownForSide = (
  model: Pick<BoardModel, "formCards" | "separateDecks">,
  { pictureTiles }: Pick<BoardLayout, "pictureTiles">,
): readonly OwnCard[] => (pictureTiles ? [] : ownCards(model));

/** The card out of its deck that lies nowhere on the table itself (in the victory display), whose words are its place. */
export const unseenOutside = ({ outside }: SeparateDeckPile): SeparateDeckOutsideCard | undefined =>
  outside.find(({ where }) => where !== "in play" && where !== "attached");

/** The cards they are focused by, in their order. */
export const ownCardStops = (model: Pick<BoardModel, "formCards" | "separateDecks">): readonly InstanceId[] => [
  ...model.formCards.flatMap(({ cards }) => cards.map((card) => card.instanceId)),
  ...model.separateDecks.flatMap((deck) =>
    [deck.topInstanceId, deck.discardTopInstanceId, unseenOutside(deck)?.instanceId ?? null].filter(
      (id) => id !== null,
    ),
  ),
];

const GAP = 6;
/** A small card's width at most, and the least its picture is told at on a side. */
const WIDEST = 66;
const LEAST = 42;
/** The top of a side its face keeps to itself. */
const FACE_SHARE = 0.3;

interface SmallRow {
  readonly cards: readonly Rect[];
  readonly top: number;
}

/** `count` whole cards in a row on `side`, over what is written from `stackTop` down; null without the room. */
function smallRow({ rect, info, lean }: TableSide, count: number, stackTop: number): SmallRow | null {
  if (count === 0) return null;
  const width = Math.floor(Math.min(WIDEST, (info.width - GAP * (count - 1)) / count));
  if (width < LEAST) return null;
  const height = Math.round(width / CARD_ASPECT);
  const y = stackTop - GAP - height;
  if (y < rect.y + rect.height * FACE_SHARE) return null;
  const whole = width * count + GAP * (count - 1);
  const x = lean.edge === "right" ? info.x : info.x + info.width - whole;
  return {
    top: y,
    cards: Array.from({ length: count }, (_unused, index) => ({ x: x + index * (width + GAP), y, width, height })),
  };
}

export interface HeroAside {
  /** Empty where they have no room on the side. */
  readonly own: readonly Rect[];
  readonly campaign: readonly Rect[];
  /** Where what lies over the side's words ends now. */
  readonly top: number;
}

/**
 * The room over the name on a hero's side, given out: the hero's own cards and the campaign's in one row, else the
 * hero's own with the campaign's in a row over them. A kind without the room gets none, the campaign's first.
 */
export function heroAside(
  side: TableSide,
  { own, campaign }: { readonly own: number; readonly campaign: number },
  stackTop: number,
): HeroAside {
  const all = smallRow(side, own + campaign, stackTop);
  if (all) return { own: all.cards.slice(0, own), campaign: all.cards.slice(own), top: all.top };
  const first = smallRow(side, own, stackTop);
  const over = smallRow(side, campaign, first?.top ?? stackTop);
  return { own: first?.cards ?? [], campaign: over?.cards ?? [], top: (over ?? first)?.top ?? stackTop };
}

/** Between the column and the cards in play. */
const COLUMN_GAP = 12;
/** The lowest a card in the column is still told at; a lower place takes a second column. */
const LEAST_HEIGHT = 50;

/** `count` small whole cards down the left end of `area`, and what they leave of it. */
export function ownColumn(area: Rect, count: number): { readonly cards: readonly Rect[]; readonly rest: Rect } {
  const heightAt = (rows: number): number => Math.floor((area.height - GAP * (rows - 1)) / rows);
  let rows = Math.max(1, count);
  while (rows > 1 && heightAt(rows) < LEAST_HEIGHT) rows -= 1;
  const height = Math.min(heightAt(rows), Math.round(WIDEST / CARD_ASPECT));
  const width = Math.round(height * CARD_ASPECT);
  const cards = Array.from({ length: count }, (_unused, index) => ({
    x: area.x + Math.floor(index / rows) * (width + GAP),
    y: area.y + (index % rows) * (height + GAP),
    width,
    height,
  }));
  const taken = count === 0 ? 0 : cards.at(-1)!.x + width + COLUMN_GAP - area.x;
  return { cards, rest: { ...area, x: area.x + taken, width: area.width - taken } };
}
