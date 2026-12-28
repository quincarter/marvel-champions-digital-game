/**
 * The villain's row of a table whose groups fan out, as pure geometry: where his attached cards, his environments and the
 * minions lie with each group out, and which groups are not worth opening. The drawer (`scenes/board/loose/enemies.ts`)
 * and a table layout that trades height for a group (`table-layouts/`) both work from this, so they cannot disagree.
 */
import {
  GROUP_GAP,
  GROUP_HEADING,
  layGroup,
  lieOfRects,
  SCHEME_ASPECT,
  schemesPlaces,
  type GroupLie,
} from "./card-group.js";
import { CARD_ASPECT, type Rect } from "./layout.js";
import { attachedBlock, looseEnemiesLayout, type AttachedBlock, type LooseEnemiesInput } from "./loose-enemies.js";
import { minionRects, type MinionLayout } from "./minion-layout.js";

/** The group of the villain's that is out. */
export type VillainPlace = "schemes" | "enemies" | "attached";

/** What a table's villain row and schemes hold, for a layout that must know whether opening a group is worth it. */
export interface VillainRowContent {
  readonly minions: number;
  /** Cards attached to the villain that lie in his row. */
  readonly attached: number;
  readonly environments: number;
  readonly mains: number;
  readonly sides: number;
}

/** The narrowest a minion's whole card is read at a glance. */
export const MINION_READ = 96;
/** A card attached to a minion or the villain, fanned beside it. */
export const ATTACHED_READ = 76;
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

/** What is attached to him folded at the row's head, his environments folded at its end, one over another. */
export function foldedAside(
  area: Rect,
  { attached, environments }: { readonly attached: boolean; readonly environments: number },
): FoldedAside {
  const head = widthOf(FOLD_ATTACHED, area.width);
  const card = widthOf(FOLD_CARD, area.width);
  const stack = attached ? { ...area, width: head } : null;
  const x = stack ? area.x + head + GROUP_GAP : area.x;
  const rows = Math.max(1, Math.min(environments, Math.floor((area.height + GROUP_GAP) / (FOLD_LEAST + GROUP_GAP))));
  const columns = Math.ceil(environments / rows);
  const taken = columns * (card + GROUP_GAP);
  const height = Math.floor((area.height - GROUP_GAP * (rows - 1)) / rows);
  const left = area.x + area.width - taken + GROUP_GAP;
  return {
    attached: stack,
    environments: Array.from({ length: environments }, (_unused, index) => ({
      x: left + Math.floor(index / rows) * (card + GROUP_GAP),
      y: area.y + (index % rows) * (height + GROUP_GAP),
      width: card,
      height,
    })),
    rest: { ...area, x, width: Math.max(0, area.x + area.width - taken - x) },
  };
}

export interface VillainRowShape {
  readonly zone: Rect;
  readonly attached: number;
  /** A table of groups: what is attached is a group, and the row folds for another that is out. */
  readonly grouped: boolean;
  readonly out: VillainPlace | null;
  /** The table takes this row's height for the side schemes, so what else lies here folds for them too. */
  readonly foldsForSchemes?: boolean;
  /** The attached cards' block, where the drawer sized it from another zone than this one. */
  readonly block?: AttachedBlock | null;
}

/** Where the villain's row lies: what folds, where his attachments fan out, and the rest laid as loose enemies. */
export function villainRow(
  { zone, attached, grouped, out, foldsForSchemes, block }: VillainRowShape,
  input: Omit<LooseEnemiesInput, "rect">,
) {
  const sized =
    block !== undefined
      ? block
      : attachedBlock(attached, {
          rect: zone,
          otherVillains: input.otherVillains,
          otherCards: input.otherCards === true,
          minions: input.minions,
          environments: input.environments,
          chipRoom: 0,
        });
  const theirs =
    grouped && attached > 0 && out === "attached" ? { ...zone, width: Math.round(zone.width * ATTACHED_OUT) } : null;
  const folds =
    grouped &&
    input.minions > 0 &&
    (attached > 0 || input.environments > 0) &&
    (out === "enemies" || (out === "schemes" && foldsForSchemes === true));
  const folded = folds ? foldedAside(zone, { attached: attached > 0, environments: input.environments }) : null;
  const rect = theirs
    ? { ...zone, x: theirs.x + theirs.width + ATTACHED_GAP, width: zone.width - theirs.width - ATTACHED_GAP }
    : (folded?.rest ?? sized?.rest ?? zone);
  const { standard, ...own } = input;
  const layout = looseEnemiesLayout({
    ...own,
    rect,
    ...(folded ? { environments: 0 } : standard ? { standard } : {}),
  });
  return { block: sized, theirs, folded, rect, layout };
}

/** The room under a group's heading. */
export const underGroupHeading = (area: Rect): Rect => ({
  ...area,
  y: area.y + GROUP_HEADING,
  height: area.height - GROUP_HEADING,
});

/** How `count` minions lie in their place, the heading over them. */
export function minionsLie(area: Rect, count: number, opened: boolean, choice: MinionLayout = "auto"): GroupLie {
  const under = underGroupHeading(area);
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
): readonly VillainPlace[] {
  const { minions, attached, environments, mains, sides } = content;
  const placeIn = (zone: Rect, out: VillainPlace | null): Rect =>
    villainRow(
      { zone, attached, grouped: true, out, foldsForSchemes: true },
      { villain: null, hasVillain: false, otherVillains: 0, minions, environments, attachments: 0, chipRoom: 0 },
    ).layout.minionArea;
  const minionsIn = (out: VillainPlace | null, opened: boolean): GroupLie =>
    minionsLie(placeIn(zones(out).enemies, out), minions, opened, choice);
  const seen = (out: VillainPlace): boolean => minions === 0 || readable(minionsIn(out, false));
  const stays: VillainPlace[] = [];
  if (minions > 1 && !opensWell(minionsIn(null, false), minionsIn("enemies", true))) stays.push("enemies");
  if (attached > 0 && !seen("attached")) stays.push("attached");
  if (sides > 1) {
    const sidesIn = (opened: boolean): GroupLie => {
      const places = schemesPlaces(zones(opened ? "schemes" : null).threat, {
        mains,
        sides,
        sidesOpen: opened,
        small: false,
        low: !opened,
      });
      return layGroup(underGroupHeading(places.sides!), {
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
