/**
 * What a hero brings besides the cards they play (form cards, second decks with their used piles) on a table of loose
 * cards: small whole cards at the hero. Which there are, and where they lie: over the name on a side of the table, or in
 * a narrow column between the hero's card and the cards in play. A small screen's are tiles (`own-tiles.ts`). Pure.
 */
import type { InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { deckWord } from "./ability-refusal.js";
import type {
  BoardModel,
  FormCardGroup,
  FormCardView,
  SeparateDeckOutsideCard,
  SeparateDeckPile,
} from "./board-model.js";
import { characterCardSpot, type CardRoom } from "./character-card.js";
import { CARD_ASPECT, type Rect, type TableSide } from "./layout.js";
import { handSink, raisedHandTop } from "./loose-hand.js";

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

/** The card out of its deck that lies nowhere on the table itself (in the victory display), whose words are its place. */
export const unseenOutside = ({ outside }: SeparateDeckPile): SeparateDeckOutsideCard | undefined =>
  outside.find(({ where }) => where !== "in play" && where !== "attached");

const OUTSIDE_WORDS = {
  revealed: "board.ownCards.revealed",
  "in play": "board.ownCards.inPlay",
  attached: "board.ownCards.attached",
  "victory display": "board.ownCards.victoryDisplay",
} as const;

/** Where a card out of its deck is: "In play: Defeat the Hydra on Rhino". */
export const outsideWords = ({ where, name, host }: SeparateDeckOutsideCard): string =>
  t(OUTSIDE_WORDS[where], { name, host: host ?? "" });

/** "Hercules's Labor deck". */
export const ownDeckTitle = ({ ownerName, name }: Pick<SeparateDeckPile, "ownerName" | "name">): string =>
  t("board.ownCards.deckOf", { owner: ownerName, deck: deckWord(name.replace(/ deck$/i, "")) });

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

/** A finger's reach. */
const REACH = 44;

/**
 * Where each of the small cards at `places` is pressed: a finger's reach, but no farther than halfway to the next,
 * in its row or in the one over or under it.
 */
export function pressPlaces(places: readonly Rect[]): readonly Rect[] {
  return places.map((at) => {
    const [right, foot] = [at.x + at.width, at.y + at.height];
    let [left, over, after, under] = [Infinity, Infinity, Infinity, Infinity];
    for (const other of places) {
      if (other === at) continue;
      const [otherRight, otherFoot] = [other.x + other.width, other.y + other.height];
      if (other.y < foot && at.y < otherFoot) {
        if (otherRight <= at.x) left = Math.min(left, (at.x - otherRight) / 2);
        else after = Math.min(after, (other.x - right) / 2);
      } else if (otherFoot <= at.y) over = Math.min(over, (at.y - otherFoot) / 2);
      else under = Math.min(under, (other.y - foot) / 2);
    }
    const [wide, high] = [Math.max(0, REACH - at.width) / 2, Math.max(0, REACH - at.height) / 2];
    const [x, y] = [at.x - Math.min(wide, left), at.y - Math.min(high, over)];
    return { x, y, width: right + Math.min(wide, after) - x, height: foot + Math.min(high, under) - y };
  });
}

export interface HeroAside {
  /** Empty where they have no room on the side. */
  readonly own: readonly Rect[];
  readonly campaign: readonly Rect[];
  /** Where what lies over the side's words ends now. */
  readonly top: number;
  /** The height of the hero's own card, which moves up for them (`CardRoom.keeps`). */
  readonly keeps: number;
}

interface Counts {
  readonly own: number;
  readonly campaign: number;
}

/** The hero's own cards and the campaign's in one row, else the hero's own with the campaign's in a row over them. */
function rowsOver(side: TableSide, { own, campaign }: Counts, stackTop: number): Omit<HeroAside, "keeps"> {
  const all = smallRow(side, own + campaign, stackTop);
  if (all) return { own: all.cards.slice(0, own), campaign: all.cards.slice(own), top: all.top };
  const first = smallRow(side, own, stackTop);
  const over = smallRow(side, campaign, first?.top ?? stackTop);
  return { own: first?.cards ?? [], campaign: over?.cards ?? [], top: (over ?? first)?.top ?? stackTop };
}

/**
 * The room over the name on a hero's side, given out; null where there is none. A kind without the room gets none: the
 * campaign's give way first, and either to the hero's own card, which would lose its place on the side to them.
 */
export function heroAside(side: TableSide, { own, campaign }: Counts, room: CardRoom): HeroAside | null {
  const { card } = side;
  const spot = card && characterCardSpot(side, card, room);
  const keeps = spot?.rest.height ?? 0;
  for (const counts of [
    { own, campaign },
    { own, campaign: 0 },
    { own: 0, campaign },
  ]) {
    const aside = rowsOver(side, counts, room.stackTop);
    if (aside.top === room.stackTop) continue;
    const now = card && characterCardSpot(side, card, { ...room, stackTop: aside.top, keeps });
    if (now?.mode === spot?.mode) return { ...aside, keeps };
  }
  return null;
}

/** Between the column and the cards in play. */
const COLUMN_GAP = 12;
/** The lowest a card in the column is still told at, and a finger finds it; a lower place takes a second column. */
const LEAST_HEIGHT = 54;
/** How far the lowest card may lie under a raised one, sooner than a second column taking the cards' room. */
const UNDER_HAND = 14;
/** The tallest once the hand forces several columns: as wide as a finger, so they leave the cards in play their room. */
const BESIDE_HEIGHT = 62;

interface HandUnder {
  /** Its zone at the Standard card size, and its height at the one set once a sliding panel has arrived. */
  readonly hand: Rect | null;
  readonly settledHeight: number;
  readonly screenHeight: number;
  readonly cardScale: number;
  /** How much farther the table scrolls down (`BoardDrawContext.scrollsOn`). */
  readonly scrollsOn: number;
}

/**
 * The height of `place` over a card raised out of the hand, with the table scrolled to its end: the same wherever the
 * table is scrolled to, so nothing changes its size on the way.
 */
export function clearOfHand(
  place: Rect,
  { hand, settledHeight, screenHeight, cardScale, scrollsOn }: HandUnder,
): number {
  if (!hand) return place.height;
  const sink = handSink(settledHeight, hand.height, cardScale);
  return raisedHandTop(hand, screenHeight, sink) - 4 - (place.y - scrollsOn);
}

/**
 * `count` small whole cards down the left end of `area`, over its `clear` height, and what they leave of it. Where that
 * is too low for one that can be read and pressed, a raised hand card covers its foot instead.
 */
export function ownColumn(
  area: Rect,
  count: number,
  clear = area.height,
): { readonly cards: readonly Rect[]; readonly rest: Rect } {
  const room = Math.min(area.height, Math.max(clear, LEAST_HEIGHT));
  const low = Math.min(area.height, room + UNDER_HAND);
  const heightAt = (rows: number): number => {
    const height = Math.floor((room - GAP * (rows - 1)) / rows);
    return height < LEAST_HEIGHT && LEAST_HEIGHT * rows + GAP * (rows - 1) <= low ? LEAST_HEIGHT : height;
  };
  let rows = Math.max(1, count);
  while (rows > 1 && heightAt(rows) < LEAST_HEIGHT) rows -= 1;
  const beside = rows < count && clear < area.height;
  const height = Math.min(heightAt(rows), beside ? BESIDE_HEIGHT : Math.round(WIDEST / CARD_ASPECT));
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
