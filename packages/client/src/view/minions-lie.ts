/**
 * How the minions lie in their place on a table whose groups fan out: at rest, fanned out, or with one of them out beside
 * what is attached to it. The drawer (`scenes/board/loose/enemies.ts`) and what shares the row out among the villain's
 * cards (`view/loose-enemies.ts`) both work from this. Pure geometry.
 */
import {
  besideOwner,
  cardsPlace,
  GROUP_HEADING,
  hostBeside,
  layGroup,
  lieOfRects,
  type GroupLie,
  type GroupMode,
} from "./card-group.js";
import { CARD_ASPECT, type Rect } from "./layout.js";
import { minionRects, type MinionLayout } from "./minion-layout.js";

/** The narrowest a minion's whole card is read at a glance. */
export const MINION_READ = 96;
/** A card attached to a minion or the villain, fanned beside it: whole at 75 wide on an 11 inch tablet's low page. */
export const ATTACHED_READ = 72;
/** How attached cards lie in their place. */
export const ATTACHED_SHAPE = {
  aspect: CARD_ASPECT,
  numbered: false,
  readable: ATTACHED_READ,
  rowShare: 0.5,
} as const;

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

export interface MinionsShown {
  readonly choice?: MinionLayout;
  /** They are fanned out. */
  readonly opened?: boolean;
  /** One of them is out with this many cards attached to it (`besideOwner`). */
  readonly host?: number;
}

/** How the minions lie: whole cards, tiles side by side, a pile that shows less of each, or slivers. */
export const STANDING: Record<GroupMode, number> = { whole: 3, fan: 3, tiles: 2, stack: 1, small: 0 };

interface ShownCard {
  readonly mode: GroupMode;
  readonly rect: Rect;
  readonly shown: Rect;
}

/** Every card in the minions' place as it is drawn there: with one out, that one, what is attached to it, and the others. */
export function minionCards(
  area: Rect,
  count: number,
  { choice = "auto", opened = false, host }: MinionsShown,
): readonly ShownCard[] {
  const cardsOf = ({ mode, cards }: GroupLie): ShownCard[] => cards.map(({ rect, shown }) => ({ mode, rect, shown }));
  if (host === undefined) return cardsOf(minionsLie(area, count, opened, choice));
  const { own, rest } = besideOwner(area, host, count - 1);
  const { card, fan } = hostBeside(own);
  return [
    { mode: "whole", rect: card, shown: card },
    ...cardsOf(layGroup(cardsPlace(fan), { ...ATTACHED_SHAPE, count: host, front: 0, opened: true })),
    ...(rest ? cardsOf(minionsLie(rest, count - 1, false, choice === "stack" ? "stack" : "auto")) : []),
  ];
}

/** What rounding may take off a card that is as large as it was. */
const ROUNDING = 0.01;

/**
 * Whether every card in `area` lies the way it does in `usual` or a better one, as large and with as much of it in sight.
 * A player who chose the pile keeps it.
 */
export function minionsKeep(area: Rect, usual: Rect, count: number, shown: MinionsShown): boolean {
  const was = minionCards(usual, count, shown);
  const better = (now: GroupMode, before: GroupMode): boolean =>
    shown.choice !== "stack" && STANDING[now] > STANDING[before];
  return minionCards(area, count, shown).every(({ mode, rect, shown: seen }, at) => {
    const before = was[at]!;
    return (
      (mode === before.mode || better(mode, before.mode)) &&
      rect.width >= before.rect.width - ROUNDING &&
      rect.height >= before.rect.height - ROUNDING &&
      seen.width >= before.shown.width - ROUNDING
    );
  });
}

/** The least width of their place at `height` in which the minions lie as they do in `usual`; all of it where none less does. */
export function minionsWidth(usual: Rect, height: number, count: number, shown: MinionsShown): number {
  if (count === 0) return 0;
  let [low, high] = [0, Math.floor(usual.width)];
  while (high - low > 1) {
    const width = Math.floor((low + high) / 2);
    if (height > GROUP_HEADING && minionsKeep({ ...usual, width, height }, usual, count, shown)) high = width;
    else low = width;
  }
  return high;
}
