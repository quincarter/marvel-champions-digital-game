/**
 * The one place that hands out room beside the schemes on a table of loose cards: to the captive allies, to the wide
 * tiles of the places, shows, ships and environments with a goal, and to the scenario's own strip where it must share a
 * row with them. In a row of schemes the tiles stand at its end; under a column of schemes they stand at its foot,
 * sharing that row with the side schemes on a table of tiles that is too low for both. Where there is not room for all,
 * the most important take it and the rest stay among the villain's other cards; a captive always has a place. Pure
 * layout.
 */
import type { BoardModel, EnvironmentPanel } from "./board-model.js";
import {
  broadStack,
  GROUP_GAP,
  headingWidth,
  layGroup,
  lieOfRects,
  numberedStackLeast,
  type GroupLie,
  type GroupShape,
} from "./card-group.js";
import { fitsGoalTile } from "./goal-tiles.js";
import type { CardMark } from "./loose-marks.js";
import type { Rect } from "./layout.js";
import { foldRows, foldTiles, stripAtEnd } from "./scenario-strip.js";
import { schemeTiles, type SchemeTiles } from "./tile-rows.js";

const GAP = 6;

/**
 * A wide tile's limits, and its width as a share of a scheme's in the same row. A goal's bar and a captive's health need
 * more height.
 */
export const WIDE_TILE = { share: 0.75, widest: 340, least: 70, lowest: 40, goalLowest: 54, tallest: 190 } as const;
/** In a row: what each main and each side scheme keeps, and less on a zone narrower than `under`. */
const ROW_KEEPS = { main: 130, side: 96, under: 420, smallMain: 96, smallSide: 72 } as const;
/** In a column: a tile's height under the schemes. A narrow one stands taller, for two rows of plates. */
const UNDER = { share: 0.27, least: 46, most: 84, card: 260, narrow: 150, twoRows: 58, sharedPart: 0.6 } as const;
/** In a column: the height each scheme keeps over the tiles. */
const COLUMN_KEEPS = { main: 64, side: 44, sides: 3 } as const;
/** The width a side scheme's tile reads from, side by side on a table of tiles. */
const SIDE_TILE = 72;
/** Beside a row of schemes, the main one keeps its name and threat from `least`, and its plates from `usual`. */
const MAIN = { least: 96, usual: 120 } as const;

/** The least width that reads for the cards of `count` side schemes: a lone one's tile, else the numbered stack's. */
export const sideSchemesLeast = (count: number): number =>
  count === 0 ? 0 : count === 1 ? SIDE_TILE : numberedStackLeast(count);
/** What their group needs in a row this high, an upright heading included: at the least, and all side by side. */
export const sideGroupLeast = (count: number, height: number): number =>
  count === 0 ? 0 : sideSchemesLeast(count) + headingWidth({ height });
const sideGroupWide = (count: number, height: number): number =>
  count === 0 ? 0 : count * SIDE_TILE + (count - 1) * GAP + headingWidth({ height });

/** A lone row of side schemes grows no wider than this for its height. */
const SIDE_WIDEST = 2.6;

/**
 * The side schemes closed in `area`: side by side while each tile reads, else a numbered stack. No tile takes room beside
 * them that would leave them less than `sideSchemesLeast`.
 */
export function sideSchemeLie(area: Rect, shape: GroupShape): GroupLie {
  const { count } = shape;
  const width = Math.floor((area.width - GROUP_GAP * (count - 1)) / count);
  if (width >= SIDE_TILE || count === 1) {
    const each = Math.floor(Math.min(width, area.height * SIDE_WIDEST));
    const slots = Array.from({ length: count }, (_unused, at) => ({
      ...area,
      x: area.x + at * (each + GROUP_GAP),
      width: each,
    }));
    return lieOfRects({ whole: false, slots });
  }
  return broadStack(area, shape) ?? layGroup(area, shape);
}

/**
 * The main schemes and the side schemes of a table of tiles. `squeezed` is a row that tiles beside it have narrowed:
 * where that leaves either too little, the side schemes stack, with the width they stand side by side in as far as the
 * main scheme can spare it, and never under what their stack reads at. A row with no room for that either (a captive has
 * his place whatever it leaves) is laid as any other.
 */
export function tileSchemeRows(
  rect: Rect,
  mains: number,
  sides: number,
  across: boolean,
  squeezed = false,
): SchemeTiles {
  const wide = schemeTiles(rect, mains, sides, across);
  if (!squeezed || sides === 0) return wide;
  const least = sideGroupLeast(sides, rect.height);
  const all = sideGroupWide(sides, rect.height);
  const reads = wide.mains.slots[0]!.width >= MAIN.least && wide.sideArea.width >= least;
  if (reads && (sides === 1 || wide.sideArea.width >= all)) return wide;
  if (rect.width - GAP - least < mains * MAIN.least) return wide;
  const side = Math.max(least, Math.min(all, rect.width - GAP - mains * MAIN.usual));
  const main = schemeTiles({ ...rect, width: rect.width - side - GAP }, mains, 0, across);
  return { ...main, sideArea: { ...rect, x: rect.x + rect.width - side, width: side } };
}
/** The folded piles' tiles beside a column of schemes: a tile's width, and what a lone main scheme keeps beside them. */
const PILES = { tile: 44, column: 60, main: 170 } as const;

/**
 * Room for a column's folded piles as picture tiles (`foldTiles`): at the end of the side schemes' row where those
 * still stand side by side, or at the end of a lone main scheme. Null where they stay chips under the schemes.
 */
export function pileTilesBeside(
  zone: Rect,
  { mains, sides, piles }: { readonly mains: number; readonly sides: number; readonly piles: number },
): { readonly schemes: Rect; readonly sideRow: Rect | null; readonly strip: Rect } | null {
  if (mains !== 1) return null;
  const width = sides > 0 ? piles * (PILES.tile + GAP) - GAP : PILES.column;
  const row = sides > 0 ? tileSchemeRows(zone, mains, sides, false).sideArea : zone;
  const strip = { ...row, x: row.x + row.width - width, width };
  const left = { ...row, width: row.width - width - GAP };
  if (left.width < (sides > 0 ? sideGroupWide(sides, row.height) : PILES.main) || !foldTiles(strip, piles)) return null;
  if (sides === 0) {
    // A scheme is no taller than its width allows: the tiles end where it does.
    const { height } = tileSchemeRows(left, mains, 0, false).mains.slots[0]!;
    const level = { ...strip, height };
    return { schemes: left, sideRow: null, strip: foldTiles(level, piles) ? level : strip };
  }
  return { schemes: { ...zone, height: row.y - GAP - zone.y }, sideRow: left, strip };
}

/** The chips at the end of the tiles' row under a narrow column: a chip's width, or less on a narrow zone. */
const CHIPS = { least: 54, share: 0.28 } as const;
/** A column too low for a tile under it may still be wide enough for one at its side. */
const AT_SIDE = { share: 0.24, least: 96, most: 230, scheme: 260 } as const;
/** Captives under a full column: their height, and what they leave the schemes. */
const CAPTIVES_UNDER = { share: 0.22, most: 66, keep: 120 } as const;
/** A captive's tile where the schemes have no room for a wide one. */
const NARROW_CAPTIVE = 56;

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

/**
 * A captive, who has nowhere else to lie; then where you stand, what is in play and the one Location out, then a goal,
 * then where the villain is.
 */
export const BESIDE_RANK = { captive: 0, now: 1, goal: 2, villain: 3, other: 4 } as const;

const isCaptive = (item: BesideItem): boolean => item.rank === BESIDE_RANK.captive;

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

/** The chips at the end of a row of schemes, narrowed towards their least where the row has only `spare` for them. */
function chipsAtRowEnd(row: Rect, chips: number, spare: number): { readonly schemes: Rect; readonly strip: Rect } {
  const { schemes, strip } = stripAtEnd(row, chips);
  const between = strip.x - (schemes.x + schemes.width);
  const width = Math.min(strip.width, Math.max(CHIPS.least, Math.floor(spare - between)));
  const gained = strip.width - width;
  return {
    schemes: { ...schemes, width: schemes.width + gained },
    strip: { ...strip, x: strip.x + gained, width },
  };
}

/** `count` tiles at the end of a row of schemes. */
function inRow(area: Rect, count: number, goal: boolean, input: BesideSchemesInput): Fit | null {
  const { mains, chips = 0 } = input;
  if (area.height < (goal ? WIDE_TILE.goalLowest : WIDE_TILE.lowest)) return null;
  const sides = input.shares ? Math.min(1, input.sides) : input.sides;
  const small = area.width < ROW_KEEPS.under;
  const side = small ? ROW_KEEPS.smallSide : ROW_KEEPS.side;
  // A table of tiles stacks its side schemes, so it keeps what the stack of them all reads at.
  const keeps =
    mains * (small ? ROW_KEEPS.smallMain : ROW_KEEPS.main) +
    sides * ((input.shares ? Math.max(side, sideGroupLeast(input.sides, area.height)) : side) + GAP);
  // On a table of tiles the chips give up width before a tile loses its place.
  const spare = area.width - keeps - count * (WIDE_TILE.least + GAP);
  const at = chips === 0 ? null : input.shares ? chipsAtRowEnd(area, chips, spare) : stripAtEnd(area, chips);
  const room = at?.schemes ?? area;
  const units = mains + sides + count * WIDE_TILE.share;
  const scheme = (room.width - GAP * (mains + sides + count - 1)) / units;
  // Never wider than leaves the schemes what they keep.
  // Past its least, a tile takes only what the side schemes of a table of tiles do not need to stand side by side.
  const spread = input.shares
    ? Math.max(0, sideGroupWide(input.sides, area.height) + mains * MAIN.least + (mains + 1) * GAP - keeps)
    : 0;
  const open = Math.min(
    (room.width - keeps) / count - GAP,
    Math.max(WIDE_TILE.least, (room.width - keeps - spread) / count - GAP),
  );
  const width = Math.floor(Math.max(WIDE_TILE.least, Math.min(WIDE_TILE.widest, scheme * WIDE_TILE.share, open)));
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

/** The chips at the end of a row under the main scheme, which give up width before the rest of it (`need`) does. */
function chipsAtEnd(row: Rect, chips: number, need: number): { readonly schemes: Rect; readonly strip: Rect } {
  const { strip } = stripAtEnd(row, chips);
  const usual = Math.floor(row.width * CHIPS.share);
  const width = Math.min(strip.width, Math.max(CHIPS.least, Math.min(usual, row.width - GAP - need)));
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
  const need = count * (WIDE_TILE.least + GAP) + sideGroupLeast(sides, height);
  const at = chips > 0 && shares ? chipsAtEnd(row, chips, need) : null;
  const along = at?.schemes ?? row;
  const fitting = Math.floor(Math.min(widest, (along.width - GAP * (count - 1)) / count));
  // Tiles under the main scheme give a side scheme under it half their room, so the main one needs twice its height.
  const sidesKeep =
    shares && sides > 0 ? mainsKeep - foot + GAP : Math.min(sides, COLUMN_KEEPS.sides) * COLUMN_KEEPS.side;
  const stacked = rest.height >= mainsKeep + sidesKeep;
  if (!stacked && !(shares && sides > 0 && rest.height >= mainsKeep)) return null;
  // Sharing the row, the side schemes have what stands them side by side before a tile is wider than its least.
  const open = along.width - GAP * count;
  const part = Math.floor(Math.min(open * UNDER.sharedPart, open - sideGroupWide(sides, height)) / count);
  const width = stacked ? fitting : Math.min(fitting, Math.max(WIDE_TILE.least, part));
  if (width < WIDE_TILE.least || (!stacked && open - count * width < sideGroupLeast(sides, height))) return null;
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

/**
 * `count` captives at the foot of a column of schemes that a place or a goal would crowd too much: the schemes keep
 * `CAPTIVES_UNDER.keep` between them.
 */
function closeUnder(area: Rect, count: number): Fit | null {
  const { share, most, keep } = CAPTIVES_UNDER;
  const height = Math.round(Math.max(WIDE_TILE.goalLowest, Math.min(most, area.height * share)));
  const width = Math.floor(Math.min(UNDER.card, (area.width - GAP * (count - 1)) / count));
  const rest = { ...area, height: area.height - height - GAP };
  if (width < WIDE_TILE.least || rest.height < keep) return null;
  return {
    rest,
    slots: run({ ...area, y: area.y + area.height - height, height }, count, width),
    strip: null,
    sideRow: null,
  };
}

/** `count` captives in the least they take, at the end of the schemes. */
function narrowAtEnd(area: Rect, count: number): Fit {
  const width = Math.floor(Math.min(NARROW_CAPTIVE, (area.width - GAP * count) / (count + 1)));
  const rest = { ...area, width: area.width - count * (width + GAP) };
  return { rest, slots: run({ ...area, x: area.x + rest.width + GAP }, count, width), strip: null, sideRow: null };
}

/**
 * The room beside the schemes in `area` for `items`, the most important first where not all have any. The captives have
 * theirs together, and alone where they fit only closer under the schemes or narrow at their end.
 */
export function besideSchemesRoom(
  area: Rect,
  items: readonly BesideItem[],
  input: BesideSchemesInput,
): BesideSchemesRoom {
  const fitOf = (asked: readonly number[]): Fit | null => {
    const tall = asked.some((each) => items[each]!.goal || isCaptive(items[each]!));
    return input.across
      ? inRow(area, asked.length, tall, input)
      : (underColumn(area, asked.length, tall, input) ?? atSide(area, asked.length, tall, input));
  };
  const all = items.map((_item, index) => index);
  const captives = all.filter((index) => isCaptive(items[index]!));
  let chosen: readonly number[] = captives;
  let found = captives.length > 0 ? fitOf(captives) : null;
  const alone = captives.length > 0 && !found;
  if (alone) found = (input.across ? null : closeUnder(area, captives.length)) ?? narrowAtEnd(area, captives.length);
  const others = alone ? [] : all.filter((index) => !captives.includes(index));
  for (const index of others.sort((a, b) => items[a]!.rank - items[b]!.rank)) {
    const asked = [...chosen, index].sort((a, b) => a - b);
    const fit = fitOf(asked);
    if (!fit) continue;
    chosen = asked;
    found = fit;
  }
  if (!found) return { rest: area, slots: items.map(() => null), strip: null, sideRow: null };
  const { slots } = found;
  return { ...found, slots: all.map((index) => slots[chosen.indexOf(index)] ?? null) };
}

/**
 * How many environments of `items` the schemes take: what a layout asks before it counts the cards left in the villain's
 * row, where no captive ever is.
 */
export const takenBySchemes = (area: Rect, items: readonly BesideItem[], input: BesideSchemesInput): number =>
  besideSchemesRoom(area, items, input).slots.filter((slot, index) => slot !== null && !isCaptive(items[index]!))
    .length;

/** The one the table is about: you stand in it, it is in play, or it is the one Location out. */
export const mattersNow = (environment: EnvironmentPanel, marks: readonly CardMark[], locations: number): boolean =>
  marks.some((mark) => mark.kind === "yourSpot" || mark.kind === "current") ||
  (environment.place === "location" && locations === 1);

/**
 * The items a table's captives and then its environments make, for the layout and the drawer alike. The rank reads only
 * what the board says of a card, never what can be used or what is selected, so no tile swaps with a card in the middle
 * of a turn.
 */
export function besideItems(
  { captives = [], environments }: Pick<BoardModel, "captives" | "environments">,
  marks?: ReadonlyMap<string, readonly CardMark[]>,
): readonly BesideItem[] {
  const locations = environments.filter((each) => each.place === "location").length;
  const held = captives.map((): BesideItem => ({ goal: false, rank: BESIDE_RANK.captive }));
  const placed = besideSchemesOf(environments).map((environment): BesideItem => {
    const own = marks?.get(environment.instanceId) ?? [];
    const rank = mattersNow(environment, own, locations)
      ? BESIDE_RANK.now
      : environment.goal
        ? BESIDE_RANK.goal
        : own.some((mark) => mark.kind === "villainSpot")
          ? BESIDE_RANK.villain
          : BESIDE_RANK.other;
    return { goal: environment.goal !== undefined, rank };
  });
  return [...held, ...placed];
}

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
  /** The captives, and the environments that may lie beside the schemes (`besideItems`). */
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
