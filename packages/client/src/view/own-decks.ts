/**
 * Where a hero's form cards and second deck (Doctor Strange's Invocations) stand on a small table: before the hero's
 * closed groups, which keep the rest of the place. Pure geometry.
 */

import { alliesRead, LOWEST_GROUP } from "./card-group.js";
import type { Rect } from "./layout.js";

const GAP = 6;
/** The narrowest place the groups are left beside the decks before the decks take all of one. */
const GROUPS_LEAST_WIDTH = 113;
/** The narrowest a deck or a stack of form cards is drawn, and where the groups are short of width. */
const LEAST = 56;
const LEAST_CRAMPED = 36;
/** Two piles side by side need more, to be drawn at all (`separatePileBoxes`). */
const LEAST_WITH_DISCARD = 50;
/** The most allies the rest of a column is kept readable for, in the lowest row a group is drawn in. */
const ALLIES_KEPT = 4;

export interface OwnDecks {
  /** Stacks of form cards. */
  readonly forms: number;
  readonly decks: number;
  /** One of the decks has a discard pile beside it. */
  readonly discards: boolean;
  /** How many allies need the rest of the place. */
  readonly allies: number;
}

export interface OwnDecksPlace {
  /** The form cards' places, then one for the decks. */
  readonly parts: readonly Rect[];
  /** What is left to the groups. */
  readonly rest: Rect;
}

/** `apart`: the hero is a whole side of the table, so `whole` is one column. `fan`: how far the form cards are out, 0 to 1. */
export function ownDecksPlace(whole: Rect, apart: boolean, own: OwnDecks, fan = 0): OwnDecksPlace {
  const count = own.forms + (own.decks > 0 ? 1 : 0);
  if (count === 0) return { parts: [], rest: whole };
  const over = apart && whole.height > 130 && whole.height > whole.width * 0.7;
  const row = over ? { ...whole, height: Math.min(130, Math.round(whole.height * 0.48)) } : whole;
  const card = (row.height - 28) / 1.4;
  const share = apart && row.width * 0.45 < GROUPS_LEAST_WIDTH ? 1 : 0.55;
  const asked = Math.min((row.width * share) / count, Math.max(LEAST, own.discards ? card * 2 + 6 : card * 1.4));
  const placed = (each: number): OwnDecksPlace => {
    const closed = each * count + GAP * (count - 1);
    const width = Math.round(closed + (row.width - closed) * fan);
    const column = (width - GAP * (count - 1)) / count;
    const parts = Array.from({ length: count }, (_unused, index) => ({
      ...row,
      x: row.x + index * (column + GAP),
      width: column,
    }));
    if (over) {
      const y = row.y + row.height + GAP;
      return { parts, rest: { ...whole, y, height: whole.y + whole.height - y } };
    }
    const x = row.x + width + GAP;
    return { parts, rest: { ...row, x, width: Math.max(0, row.x + row.width - x) } };
  };
  const wide = placed(asked);
  if (!apart || over) return wide;
  // The decks give up their width a little at a time, and no more than the allies need.
  const least = own.discards ? LEAST_WITH_DISCARD : LEAST_CRAMPED;
  const allies = Math.min(own.allies, ALLIES_KEPT);
  let at = wide;
  for (let each = Math.floor(asked); each > least; at = placed(--each))
    if (allies === 0 || alliesRead({ ...at.rest, height: LOWEST_GROUP }, allies)) break;
  return at;
}
