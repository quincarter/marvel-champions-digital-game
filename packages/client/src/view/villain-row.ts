/**
 * The villain's row of a table whose groups fan out, as pure geometry: where his attached cards, his environments and the
 * minions lie with each group out, and which groups are not worth opening. The drawer (`scenes/board/loose/enemies.ts`)
 * and a table layout that trades height for a group (`table-layouts/`) both work from this, so they cannot disagree.
 */
import { environmentsInRow, type BesideContent } from "./beside-schemes.js";
import {
  broadStack,
  GROUP_GAP,
  cardsPlace,
  layGroup,
  lieOfRects,
  SCHEME_ASPECT,
  schemesPlaces,
  type GroupLie,
} from "./card-group.js";
import { endingAt } from "./ends-at.js";
import { CARD_ASPECT, type Rect } from "./layout.js";
import { looseEnemiesLayout, type LooseEnemiesInput } from "./loose-enemies.js";
import { minionRects, type MinionLayout } from "./minion-layout.js";
import { MOST_WIDE } from "./stack-fan.js";

/** The group of the villain's that is out. */
export type VillainPlace = "schemes" | "enemies" | "attached";

/** What a table's villain row and schemes hold, for a layout that must know whether opening a group is worth it. */
export interface VillainRowContent extends Pick<BesideContent, "beside" | "chips"> {
  readonly minions: number;
  /** Cards attached to the villain that lie in his row. */
  readonly attached: number;
  readonly environments: number;
  readonly mains: number;
  readonly sides: number;
}

/** The narrowest a minion's whole card is read at a glance. */
export const MINION_READ = 96;
/** A card attached to a minion or the villain, fanned beside it: whole at 75 wide on an 11 inch tablet's low page. */
export const ATTACHED_READ = 72;
/** The least width of a side scheme shown as a card, at rest and fanned out. */
export const SCHEME_CARD_READ = 130;
export const SCHEME_OPEN_READ = 200;

/** The share of the villain's row his own attachments take once opened, and the gap after them. */
const ATTACHED_OUT = 0.6;
const ATTACHED_GAP = 12;

/** What is folded small, as shares of the row's width: the attached cards' stack and each environment's tile. */
const FOLD_ATTACHED = { share: 0.16, least: 48, most: 88 } as const;
const FOLD_CARD = { share: 0.14, least: 48, most: 68 } as const;
/** The lowest an environment folds to and still show its counters, before they take a second column. */
const FOLD_LEAST = 48;

const widthOf = ({ share, least, most }: { share: number; least: number; most: number }, row: number): number =>
  Math.round(Math.max(least, Math.min(most, row * share)));

export interface FoldedAside {
  readonly attached: Rect | null;
  readonly environments: readonly Rect[];
  /** What is left for the group that is out. */
  readonly rest: Rect;
}

/**
 * What is attached to him folded at the row's head, his environments folded at its end, one over another. `atEnd`: both
 * at the right end, what is attached outermost.
 */
export function foldedAside(
  area: Rect,
  {
    attached,
    environments,
    atEnd = false,
  }: { readonly attached: boolean; readonly environments: number; readonly atEnd?: boolean },
): FoldedAside {
  const head = widthOf(FOLD_ATTACHED, area.width);
  const card = widthOf(FOLD_CARD, area.width);
  const stack = attached ? { ...area, width: head } : null;
  const x = stack ? area.x + head + GROUP_GAP : area.x;
  const rows = Math.max(1, Math.min(environments, Math.floor((area.height + GROUP_GAP) / (FOLD_LEAST + GROUP_GAP))));
  const columns = Math.ceil(environments / rows);
  const taken = columns * (card + GROUP_GAP);
  const height = Math.floor((area.height - GROUP_GAP * (rows - 1)) / rows);
  const right = area.x + area.width;
  const left = right - taken + GROUP_GAP;
  const tiles = Array.from({ length: environments }, (_unused, index) => ({
    x: left + Math.floor(index / rows) * (card + GROUP_GAP),
    y: area.y + (index % rows) * (height + GROUP_GAP),
    width: card,
    height,
  }));
  const rest = { ...area, x, width: Math.max(0, right - taken - x) };
  if (!atEnd) return { attached: stack, environments: tiles, rest };
  return {
    attached: stack && { ...stack, x: right - head },
    environments: endingAt(tiles, right - (x - area.x)),
    rest: { ...rest, x: area.x },
  };
}

/** The line over the cards attached to a villain who has a side of his own. */
const ATTACHED_CAPTION = 16;
/** What is seen of a card under the next one, at the least. */
const ATTACHED_STEP = 26;
/** An attached card is no smaller than `ATTACHED_READ` while the zone has the room, whatever else lies there. */
const ATTACHED_MIN_WIDTH = ATTACHED_READ;
/** The tallest one gets over the others in a column. */
const ATTACHED_COLUMN_MAX = 200;
/** The share of a row, or of a column's height, that the attached cards ask for, most first. */
const ROW_SHARES = [0.42, 0.34, 0.26];
const COLUMN_SHARES = [0.36, 0.3, 0.24];
const HEIGHT_SHARES = [0.88, 0.76, 0.64, 0.52];
const BLOCK_GAP = 8;

export interface AttachedBlock {
  readonly caption: Rect;
  /** One per attachment, in order: apart where there is room, else each over the one before. */
  readonly cards: readonly Rect[];
  /** What is left for everyone else. */
  readonly rest: Rect;
}

/** The same block at the right end of `rect`, with the rest on its other side or still under it. */
function blockAtEnd({ caption, cards, rest }: AttachedBlock, rect: Rect): AttachedBlock {
  const right = rect.x + rect.width;
  return { caption: endingAt([caption], right)[0]!, cards: endingAt(cards, right), rest: { ...rest, x: rect.x } };
}

/** The attached cards in `room` at the head of `rect`: beside the rest, or over it. */
function blockIn(rect: Rect, count: number, across: boolean, room: { width: number; height: number }): AttachedBlock {
  const widthAsked = Math.min(Math.floor(room.height * CARD_ASPECT), room.width - ATTACHED_STEP * (count - 1));
  const width = Math.max(20, widthAsked);
  const height = Math.floor(width / CARD_ASPECT);
  const step = count > 1 ? Math.min(width + BLOCK_GAP, (room.width - width) / (count - 1)) : 0;
  const taken = width + step * (count - 1);
  const top = rect.y + ATTACHED_CAPTION;
  return {
    caption: { x: rect.x, y: rect.y, width: across ? taken : rect.width, height: ATTACHED_CAPTION },
    cards: Array.from({ length: count }, (_unused, index) => ({ x: rect.x + step * index, y: top, width, height })),
    rest: across
      ? { ...rect, x: rect.x + taken + BLOCK_GAP * 2, width: Math.max(0, rect.width - taken - BLOCK_GAP * 2) }
      : {
          ...rect,
          y: top + height + BLOCK_GAP,
          height: Math.max(0, rect.height - ATTACHED_CAPTION - height - BLOCK_GAP),
        },
  };
}

/** Every way the attached cards may lie at the head of `rect`, always in the same order. */
function arrangements(rect: Rect, count: number): readonly AttachedBlock[] {
  const tall = rect.height - ATTACHED_CAPTION;
  const beside = ROW_SHARES.flatMap((share) =>
    HEIGHT_SHARES.map((part) => blockIn(rect, count, true, { width: rect.width * share, height: tall * part })),
  );
  const over = COLUMN_SHARES.map((share) =>
    blockIn(rect, count, false, {
      width: rect.width,
      height: Math.min(ATTACHED_COLUMN_MAX, rect.height * share - ATTACHED_CAPTION),
    }),
  );
  return [...beside, ...over];
}

/** How the minions lie: whole cards, tiles side by side, a pile that shows less of each, or slivers. */
const STANDING: Record<GroupLie["mode"], number> = { whole: 3, fan: 3, tiles: 2, stack: 1, small: 0 };
/** A player who chose the pile gets it wherever it can be had. */
const CHOSEN_STACK = Math.max(...Object.values(STANDING)) + 1;

/** What lies beside the attached cards: `LooseEnemiesInput` without the villain, and how the player lays the minions. */
export type AttachedBeside = Omit<LooseEnemiesInput, "villain" | "hasVillain"> & {
  readonly minionChoice?: MinionLayout;
};

/**
 * What is attached to a villain drawn as a side of the table, as cards at the head of `others.rect`. They lap
 * each other and shrink before they cost the minions their cards, but not past what can be read, and are otherwise about
 * the minions' own size. With nothing else there they may take all of it. `drawnIn`: the row as it is this moment, on its
 * way to `others.rect`, which alone decides how the cards lie. With `others.atEnd` they lie at the row's right end.
 */
export function attachedBlock(count: number, others: AttachedBeside, drawnIn?: Rect): AttachedBlock | null {
  if (count <= 0) return null;
  const { minionChoice = "auto", ...beside } = others;
  const { rect, minions } = beside;
  const placed = (block: AttachedBlock): AttachedBlock => (beside.atEnd ? blockAtEnd(block, drawnIn ?? rect) : block);
  if (minions + beside.environments + beside.otherVillains === 0) {
    const at = drawnIn ?? rect;
    const height = (at.height - ATTACHED_CAPTION) * HEIGHT_SHARES[0]!;
    const row = blockIn(at, count, true, { width: at.width, height });
    return placed({ ...row, caption: { ...row.caption, width: at.width } });
  }
  const choices = arrangements(rect, count);
  const widthOf = (block: AttachedBlock): number => block.cards[0]!.width;
  // Of those that can be read and leave the minions best off, the one whose smaller card, attached or minion, is
  // largest; with none that can be read, the largest.
  const worth = choices.map((block) => {
    if (widthOf(block) < ATTACHED_MIN_WIDTH) return widthOf(block) - 1000;
    const layout = looseEnemiesLayout({ ...beside, rect: block.rest, villain: null, hasVillain: false });
    const lie = minionsLie(layout.minionArea, minions, false, minionChoice);
    const minion = lie.cards.length > 0 ? front(lie).width : Infinity;
    const standing = minionChoice === "stack" && lie.mode === "stack" ? CHOSEN_STACK : STANDING[lie.mode];
    return standing * 10_000 + Math.min(widthOf(block), minion) + widthOf(block) / 1000;
  });
  const best = worth.indexOf(Math.max(...worth));
  return placed((drawnIn ? arrangements(drawnIn, count) : choices)[best]!);
}

export interface VillainRowShape {
  readonly zone: Rect;
  readonly attached: number;
  readonly out: VillainPlace | null;
  /** The table takes this row's height for the side schemes, so what else lies here folds for them too. */
  readonly foldsForSchemes?: boolean;
  /** The attached cards' block, where the drawer sized it from another zone than this one. */
  readonly block?: AttachedBlock | null;
  /** How the player lays the minions, which the attached cards are sized against. */
  readonly minionChoice?: MinionLayout;
}

/** The least width of his attached cards' part once opened, for their heading and its Close. */
const ATTACHED_OUT_LEAST = 300;

/** His opened attachments' part of a row with width to spare: what they fill at its full height. */
function attachedOutWidth(zone: Rect, attached: number): number {
  const card = Math.ceil(cardsPlace(zone).height * CARD_ASPECT) + GROUP_GAP;
  return Math.max(ATTACHED_OUT_LEAST, card / MOST_WIDE, attached * card + GROUP_GAP);
}

/** Every minion as large as one alone would lie, so nothing beside them has to fold. */
function allLieWhole(zone: Rect, area: Rect, minions: number): boolean {
  const alone = front(minionsLie(zone, 1, true)).height;
  return minionsLie(area, minions, true).cards.every(({ rect }) => rect.height >= alone - 1);
}

/** Where the villain's row lies: what folds, where his attachments fan out, and the rest laid as loose enemies. */
export function villainRow(
  { zone, attached, out, foldsForSchemes, block, minionChoice }: VillainRowShape,
  input: Omit<LooseEnemiesInput, "rect">,
) {
  const { atEnd = false, wide = false } = input;
  const sized =
    block !== undefined
      ? block
      : attachedBlock(attached, {
          rect: zone,
          otherVillains: input.otherVillains,
          minions: input.minions,
          environments: input.environments,
          ...(minionChoice ? { minionChoice } : {}),
          atEnd,
          wide,
        });
  const share = Math.round(zone.width * ATTACHED_OUT);
  const outWidth = wide ? Math.min(share, attachedOutWidth(zone, attached)) : share;
  const theirs =
    attached > 0 && out === "attached"
      ? { ...zone, x: atEnd ? zone.x + zone.width - outWidth : zone.x, width: outWidth }
      : null;
  const { standard, ...own } = input;
  const besideAll = sized?.rest ?? zone;
  const folds =
    !(wide && allLieWhole(zone, looseEnemiesLayout({ ...own, rect: besideAll }).minionArea, input.minions)) &&
    input.minions > 0 &&
    (attached > 0 || input.environments > 0) &&
    (out === "enemies" || (out === "schemes" && foldsForSchemes === true));
  const folded = folds ? foldedAside(zone, { attached: attached > 0, environments: input.environments, atEnd }) : null;
  const rect = theirs
    ? {
        ...zone,
        x: atEnd ? zone.x : theirs.x + theirs.width + ATTACHED_GAP,
        width: zone.width - theirs.width - ATTACHED_GAP,
      }
    : (folded?.rest ?? besideAll);
  const layout = looseEnemiesLayout({
    ...own,
    rect,
    ...(folded ? { environments: 0 } : standard ? { standard } : {}),
  });
  return { block: sized, theirs, folded, rect, layout };
}

/** A tile lower than this has no room for a minion's health under its numbers, nor one narrower for both beside. */
const NUMBERS_OVER_HEALTH = 33;
const LEAST_ABREAST = 40;

/**
 * A small table's closed minions as the player chose them. On Automatic, where the grid's tiles would be too low to say
 * a minion's health, they stand in one row, or in a stack with every health on its strips.
 */
export function smallMinionsLie(
  choice: Exclude<MinionLayout, "stack">,
  box: Rect,
  count: number,
  front: number,
): GroupLie {
  const grid = lieOfRects(minionRects(choice, box, count, { compact: true }));
  if (choice !== "auto" || grid.cards.every(({ rect }) => rect.height >= NUMBERS_OVER_HEALTH)) return grid;
  const width = Math.floor((box.width - GROUP_GAP * (count - 1)) / count);
  if (width >= LEAST_ABREAST && box.height >= NUMBERS_OVER_HEALTH) {
    const slots = Array.from({ length: count }, (_unused, at) => ({
      ...box,
      x: box.x + at * (width + GROUP_GAP),
      width,
    }));
    return lieOfRects({ whole: false, slots });
  }
  const shape = { count, front, aspect: CARD_ASPECT, numbered: true, readable: 0, opened: false };
  return broadStack(box, shape) ?? grid;
}

/** How `count` minions lie in their place, the heading over them. */
export function minionsLie(area: Rect, count: number, opened: boolean, choice: MinionLayout = "auto"): GroupLie {
  const under = cardsPlace(area);
  if (!opened && (choice === "row" || choice === "grid"))
    return lieOfRects(minionRects(choice, under, count, { compact: false }));
  return layGroup(under, {
    count,
    front: 0,
    aspect: CARD_ASPECT,
    numbered: true,
    readable: MINION_READ,
    opened,
    stacked: choice === "stack",
  });
}

/** The least that shows of each card, and the narrowest card, for a number on it to be read. */
const SEEN = { width: 30, height: 38 } as const;
const CARD_LEAST = 48;
/** How much larger the opened front card must be than the least seen of one at rest. */
const GAIN = 1.2;

const readable = (lie: GroupLie): boolean =>
  lie.cards.every(
    ({ rect, shown }) => shown.width >= SEEN.width && shown.height >= SEEN.height && rect.width >= CARD_LEAST,
  );
const front = (lie: GroupLie): Rect => (lie.cards.find((card) => card.front) ?? lie.cards[0]!).rect;

/** Whether fanning a group out from `rest` to `open` is worth it: all readable, none smaller, and clearly more seen. */
export function opensWell(rest: GroupLie, open: GroupLie): boolean {
  if (!readable(open)) return false;
  const was = front(rest);
  const now = front(open);
  // A stack's front card is large already: what fanning gives is the cards under it, whatever the front one does.
  if (rest.mode !== "stack" && (now.width < was.width - 1 || now.height < was.height - 1)) return false;
  const least = Math.min(...rest.cards.map(({ shown }) => shown.width * shown.height));
  return now.width * now.height >= least * GAIN;
}

interface Places {
  readonly threat: Rect;
  readonly enemies: Rect;
}

/**
 * The villain's groups a table should not fan out: opening would show no more than what lies there, or would leave a
 * minion unreadable. A press on one then reads the card, and a question marks the cards where they lie.
 */
export function groupsThatStay(
  content: VillainRowContent,
  /** The zones with each group out; null at rest. */
  zones: (out: VillainPlace | null) => Places,
  choice: MinionLayout = "auto",
  wide = false,
): readonly VillainPlace[] {
  const { minions, attached, mains, sides } = content;
  // What the schemes take beside them is not in the villain's row.
  const inRow = (out: VillainPlace | null): number => environmentsInRow(content, zones(out).threat, { across: true });
  const placeIn = (zone: Rect, out: VillainPlace | null): Rect =>
    villainRow(
      { zone, attached, out, foldsForSchemes: true, minionChoice: choice },
      { villain: null, hasVillain: false, otherVillains: 0, minions, environments: inRow(out), wide },
    ).layout.minionArea;
  const minionsIn = (out: VillainPlace | null, opened: boolean): GroupLie =>
    minionsLie(placeIn(zones(out).enemies, out), minions, opened, choice);
  const seen = (out: VillainPlace): boolean => minions === 0 || readable(minionsIn(out, false));
  const stays: VillainPlace[] = [];
  if (minions > 0 && !opensWell(minionsIn(null, false), minionsIn("enemies", true))) stays.push("enemies");
  if (attached > 0 && !seen("attached")) stays.push("attached");
  if (sides > 0) {
    const sidesIn = (opened: boolean): GroupLie => {
      const places = schemesPlaces(zones(opened ? "schemes" : null).threat, {
        mains,
        sides,
        sidesOpen: opened,
        small: false,
        low: !opened,
      });
      return layGroup(cardsPlace(places.sides!), {
        count: sides,
        front: 0,
        aspect: SCHEME_ASPECT,
        numbered: true,
        readable: opened ? SCHEME_OPEN_READ : SCHEME_CARD_READ,
        opened,
      });
    };
    if (!seen("schemes") || !opensWell(sidesIn(false), sidesIn(true))) stays.push("schemes");
  }
  return stays;
}
