/**
 * The one place that hands out room beside the schemes on a table of loose cards: to the wide tiles of the places,
 * shows, ships and environments with a goal, and to the scenario's own strip where it must share a row with them. In a
 * row of schemes the tiles stand at its end; under a column of schemes they stand at its foot, sharing that row with the
 * side schemes on a table of tiles that is too low for both. Where there is not room for all, the most important take
 * it and the rest stay among the villain's other cards. Pure layout.
 */
import type { EnvironmentPanel } from "./board-model.js";
import { fitsGoalTile } from "./goal-tiles.js";
import type { Rect } from "./layout.js";
import { foldRows, stripAtEnd } from "./scenario-strip.js";

const GAP = 6;

/** A wide tile's limits, and its width as a share of a scheme's in the same row. A goal tile needs more height. */
export const WIDE_TILE = { share: 0.75, widest: 340, least: 70, lowest: 40, goalLowest: 54, tallest: 190 } as const;
/** In a row: what each main and each side scheme keeps, and less on a zone narrower than `under`. */
const ROW_KEEPS = { main: 130, side: 96, under: 420, smallMain: 96, smallSide: 72 } as const;
/** In a column: a tile's height under the schemes. A narrow one stands taller, for two rows of plates. */
const UNDER = { share: 0.27, least: 46, most: 84, card: 260, narrow: 150, twoRows: 58, sharedPart: 0.6 } as const;
/** In a column: the height each scheme keeps over the tiles. */
const COLUMN_KEEPS = { main: 64, side: 44, sides: 3 } as const;
/** The least width of a side scheme's stack beside the tiles. */
const SIDE_LEAST = 56;
/** The chips at the end of the tiles' row under a narrow column: a chip's width, or less on a narrow zone. */
const CHIPS = { least: 56, share: 0.28 } as const;
/** A column too low for a tile under it may still be wide enough for one at its side. */
const AT_SIDE = { share: 0.24, least: 96, most: 230, scheme: 260 } as const;

/** A place, show or ship (`EnvironmentPanel.place`) with no cards on or under it and no more than two counters. */
export const fitsPlaceTile = (environment: EnvironmentPanel): boolean =>
  environment.place !== undefined &&
  environment.goal === undefined &&
  environment.attachments.length === 0 &&
  environment.tuckedCount === 0 &&
  environment.counters.length <= 2;

/** The environments that may lie beside the schemes. */
export const besideSchemesOf = (environments: readonly EnvironmentPanel[]): readonly EnvironmentPanel[] =>
  environments.filter((environment) => fitsGoalTile(environment) || fitsPlaceTile(environment));

export interface BesideItem {
  readonly goal: boolean;
  /** Lower takes room first. */
  readonly rank: number;
}

/** What matters now (it can be used, you stand in it, it is in play), then a goal, then where the villain is. */
export const BESIDE_RANK = { now: 0, goal: 1, villain: 2, other: 3 } as const;

export interface BesideSchemesInput {
  /** The schemes stand in one low row (`BoardLayout.schemesAcross`). */
  readonly across: boolean;
  readonly mains: number;
  readonly sides: number;
  /** A table of picture tiles: its side schemes stack, and may share the wide tiles' row in a column. */
  readonly shares?: boolean;
  /** In a column of whole cards, the side the schemes stand at: a tile lies under them there, about a card wide. */
  readonly cardsAt?: "start" | "end";
  /** The scenario strip's folded chips, which need room of their own. */
  readonly chips?: number;
}

export interface BesideSchemesRoom {
  /** What is left for the schemes. */
  readonly rest: Rect;
  /** A slot for each item, or null for one that stays a card. */
  readonly slots: readonly (Rect | null)[];
  /** Where the scenario's strip goes, folded; null where it takes its own place as ever. */
  readonly strip: Rect | null;
  /** The side schemes' place beside the tiles, where they share a row under the main scheme. */
  readonly sideRow: Rect | null;
}

interface Fit {
  readonly rest: Rect;
  readonly slots: readonly Rect[];
  readonly strip: Rect | null;
  readonly sideRow: Rect | null;
}

const run = (from: Rect, count: number, width: number): Rect[] =>
  Array.from({ length: count }, (_unused, index) => ({ ...from, x: from.x + index * (width + GAP), width }));

/** `count` tiles at the end of a row of schemes. */
function inRow(area: Rect, count: number, goal: boolean, input: BesideSchemesInput): Fit | null {
  const { mains, chips = 0 } = input;
  if (area.height < (goal ? WIDE_TILE.goalLowest : WIDE_TILE.lowest)) return null;
  const sides = input.shares ? Math.min(1, input.sides) : input.sides;
  const small = area.width < ROW_KEEPS.under;
  const keeps =
    mains * (small ? ROW_KEEPS.smallMain : ROW_KEEPS.main) +
    sides * ((small ? ROW_KEEPS.smallSide : ROW_KEEPS.side) + GAP);
  const at = chips > 0 ? stripAtEnd(area, chips) : null;
  const room = at?.schemes ?? area;
  const units = mains + sides + count * WIDE_TILE.share;
  const scheme = (room.width - GAP * (mains + sides + count - 1)) / units;
  const width = Math.floor(Math.max(WIDE_TILE.least, Math.min(WIDE_TILE.widest, scheme * WIDE_TILE.share)));
  const left = room.width - count * (width + GAP);
  if (left < keeps) return null;
  const height = Math.min(area.height, WIDE_TILE.tallest);
  const rest = { ...room, width: left };
  return {
    rest,
    slots: run({ ...room, x: room.x + left + GAP, height }, count, width),
    strip: at?.strip ?? null,
    sideRow: null,
  };
}

/** The chips at the end of a row under the main scheme, which give up width before a tile loses its place. */
function chipsAtEnd(row: Rect, chips: number): { readonly schemes: Rect; readonly strip: Rect } {
  const { strip } = stripAtEnd(row, chips);
  const width = Math.min(strip.width, Math.max(CHIPS.least, Math.floor(row.width * CHIPS.share)));
  return {
    schemes: { ...row, width: row.width - width - GAP },
    strip: { ...strip, x: row.x + row.width - width, width },
  };
}

/** `count` tiles at the foot of a column of schemes. */
function underColumn(area: Rect, count: number, goal: boolean, input: BesideSchemesInput): Fit | null {
  const { mains, sides, chips = 0, shares = false, cardsAt } = input;
  // A table of tiles has the chips at the end of the tiles' own row; elsewhere they keep their place at the foot.
  const foot = chips > 0 && !shares ? foldRows(area.width, chips).height + GAP : 0;
  const mainsKeep = mains * COLUMN_KEEPS.main + foot;
  const widest = cardsAt ? UNDER.card : WIDE_TILE.widest;
  const usual = Math.max(
    goal ? WIDE_TILE.goalLowest : UNDER.least,
    Math.round(Math.min(UNDER.most, area.height * UNDER.share)),
  );
  const narrow = (area.width - GAP * (count - 1)) / count < UNDER.narrow || (shares && sides > 0);
  const height = narrow && area.height - UNDER.twoRows - GAP >= mainsKeep ? Math.max(usual, UNDER.twoRows) : usual;
  const y = area.y + area.height - height;
  const rest = { ...area, height: area.height - height - GAP };
  const row = { ...area, y, height };
  const at = chips > 0 && shares ? chipsAtEnd(row, chips) : null;
  const along = at?.schemes ?? row;
  const fitting = Math.floor(Math.min(widest, (along.width - GAP * (count - 1)) / count));
  // Tiles under the main scheme give a side scheme under it half their room, so the main one needs twice its height.
  const sidesKeep =
    shares && sides > 0 ? mainsKeep - foot + GAP : Math.min(sides, COLUMN_KEEPS.sides) * COLUMN_KEEPS.side;
  const stacked = rest.height >= mainsKeep + sidesKeep;
  if (!stacked && !(shares && sides > 0 && rest.height >= mainsKeep)) return null;
  const part = Math.floor(((along.width - GAP * count) * UNDER.sharedPart) / count);
  const width = stacked ? fitting : Math.min(fitting, Math.max(WIDE_TILE.least, part));
  if (width < WIDE_TILE.least || (!stacked && along.width - count * (width + GAP) < SIDE_LEAST)) return null;
  const spare = along.width - count * width - GAP * (count - 1);
  const side = shares ? "start" : cardsAt;
  const x = along.x + (side === "start" ? 0 : side === "end" ? spare : Math.floor(spare / 2));
  const slots = run({ x, y, width, height }, count, width);
  const after = along.x + count * (width + GAP);
  const sideRow = stacked ? null : { x: after, y, width: along.x + along.width - after, height };
  return { rest, slots, strip: at?.strip ?? null, sideRow };
}

/** `count` tiles at the side of a column of whole cards that is low and wide. */
function atSide(area: Rect, count: number, goal: boolean, input: BesideSchemesInput): Fit | null {
  if (input.shares) return null;
  const width = Math.floor(Math.max(AT_SIDE.least, Math.min(AT_SIDE.most, area.width * AT_SIDE.share)));
  const rest = { ...area, width: area.width - count * (width + GAP) };
  const height = Math.min(area.height, WIDE_TILE.tallest);
  if (height < (goal ? WIDE_TILE.goalLowest : WIDE_TILE.lowest) || rest.width < input.mains * AT_SIDE.scheme)
    return null;
  return {
    rest,
    slots: run({ ...area, x: area.x + rest.width + GAP, height }, count, width),
    strip: null,
    sideRow: null,
  };
}

/** The room beside the schemes in `area` for `items`, the most important first where not all have any. */
export function besideSchemesRoom(
  area: Rect,
  items: readonly BesideItem[],
  input: BesideSchemesInput,
): BesideSchemesRoom {
  const order = items.map((_item, index) => index).sort((a, b) => items[a]!.rank - items[b]!.rank);
  let chosen: readonly number[] = [];
  let found: Fit | null = null;
  for (const index of order) {
    const asked = [...chosen, index].sort((a, b) => a - b);
    const goal = asked.some((each) => items[each]!.goal);
    const fit = input.across
      ? inRow(area, asked.length, goal, input)
      : (underColumn(area, asked.length, goal, input) ?? atSide(area, asked.length, goal, input));
    if (!fit) continue;
    chosen = asked;
    found = fit;
  }
  if (!found) return { rest: area, slots: items.map(() => null), strip: null, sideRow: null };
  const slots = items.map((_item, index) => found.slots[chosen.indexOf(index)] ?? null);
  return { ...found, slots };
}

/** How many of `items` the schemes take: what a layout asks before it counts the cards left in the villain's row. */
export const takenBySchemes = (area: Rect, items: readonly BesideItem[], input: BesideSchemesInput): number =>
  besideSchemesRoom(area, items, input).slots.filter((slot) => slot !== null).length;

/** The items `environments` make before anything is known of the moment: enough to say how many find room. */
export const restingItems = (environments: readonly EnvironmentPanel[]): readonly BesideItem[] =>
  besideSchemesOf(environments).map((environment) => ({
    goal: environment.goal !== undefined,
    rank: environment.goal ? BESIDE_RANK.goal : BESIDE_RANK.other,
  }));

/** A row's tiles stand right after its schemes, where those end short of the room they were left. */
export function followRow(slots: readonly (Rect | null)[], rowRight: number): readonly (Rect | null)[] {
  const first = slots.find((slot) => slot !== null);
  const shift = first ? Math.max(0, first.x - (Math.ceil(rowRight) + GAP)) : 0;
  return slots.map((slot) => slot && { ...slot, x: slot.x - shift });
}

/** What a layout is told of the villain's row and the schemes, to know which environments stay in that row. */
export interface BesideContent {
  readonly environments: number;
  readonly mains: number;
  readonly sides: number;
  /** The environments that may lie beside the schemes (`restingItems`). */
  readonly beside?: readonly BesideItem[];
  /** The scenario strip's folded chips. */
  readonly chips?: number;
}

/** The environments left in the villain's row once the schemes, in `threat`, have taken theirs. */
export function environmentsInRow(
  { environments, mains, sides, beside = [], chips = 0 }: BesideContent,
  threat: Rect,
  look: Pick<BesideSchemesInput, "across" | "shares">,
): number {
  return environments - takenBySchemes(threat, beside, { ...look, mains, sides, chips });
}
