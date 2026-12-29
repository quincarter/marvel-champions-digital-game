/**
 * The one place that hands out room beside the schemes on a table of loose cards: the picture tiles of the
 * environments with a goal (`./goal-tiles.ts`) and the wide picture strips of the places, shows and ships, as tall as
 * the schemes where those stand in a row and under them where they stand in a column. Anything that gets no room stays
 * among the villain's other cards, never crowding the schemes out. Pure layout.
 */
import type { EnvironmentPanel } from "./board-model.js";
import { fitsGoalTile, goalTileRoom } from "./goal-tiles.js";
import type { Rect } from "./layout.js";

const GAP = 6;

/** A strip's limits, and its width as a share of a scheme's in the same row. */
export const PLACE_STRIP = { share: 0.75, widest: 340, least: 80, lowest: 40, tallest: 190 } as const;
/** In a row: what each main and each side scheme keeps. */
const ROW_KEEPS = { main: 130, side: 96 } as const;
/** In a column: a strip's height under the schemes, and the height the schemes keep over it. */
const UNDER = { share: 0.27, least: 46, most: 84, card: 260, narrow: 150, twoRows: 58 } as const;
const COLUMN_KEEPS = { main: 64, side: 44, sides: 3 } as const;

/** A strip says its counts as plates and has no room for cards on or under it: such a card stays a card. */
export const fitsPlaceStrip = (environment: EnvironmentPanel): boolean =>
  environment.goal === undefined &&
  environment.attachments.length === 0 &&
  environment.tuckedCount === 0 &&
  environment.counters.length <= 2;

export interface BesideSchemesInput {
  /** The schemes stand in one low row (`BoardLayout.schemesAcross`). */
  readonly across: boolean;
  readonly mains: number;
  readonly sides: number;
  /** Width a row must also leave for the scenario's own strip at its end. */
  readonly reserve?: number;
  /** How wide the schemes' row draws itself given `width`: the strips stand right after it, the two centred. */
  readonly rowWidth?: (width: number) => number;
  /**
   * In a column of whole cards, the side the schemes stand at: a strip lies under them there, about a card wide. Left
   * out (tiles that fill the column), the strips are centred and take its width.
   */
  readonly cardsAt?: "start" | "end";
}

export interface BesideSchemesRoom {
  /** What is left for the schemes. */
  readonly rest: Rect;
  /** A slot for each goal tile; empty where those have no room. */
  readonly tiles: readonly Rect[];
  /** A slot for each place strip; empty where those have no room. */
  readonly places: readonly Rect[];
}

const run = (from: Rect, count: number, width: number): Rect[] =>
  Array.from({ length: count }, (_unused, index) => ({ ...from, x: from.x + index * (width + GAP), width }));

/** `count` slots at the end of a row of schemes, or null where one of them or a scheme would not read. */
function inRow(area: Rect, count: number, input: BesideSchemesInput): { rest: Rect; slots: Rect[] } | null {
  const { mains, sides, reserve = 0 } = input;
  if (area.height < PLACE_STRIP.lowest) return null;
  const room = area.width - reserve;
  const units = mains + sides + count * PLACE_STRIP.share;
  const scheme = (room - GAP * (mains + sides + count - 1)) / units;
  const width = Math.floor(Math.min(PLACE_STRIP.widest, scheme * PLACE_STRIP.share));
  const taken = count * (width + GAP);
  const left = area.width - taken;
  if (width < PLACE_STRIP.least || left - reserve < mains * ROW_KEEPS.main + sides * (ROW_KEEPS.side + GAP))
    return null;
  const used = input.rowWidth ? Math.min(left, input.rowWidth(left - reserve) + reserve) : left;
  const x = area.x + Math.floor((area.width - used - taken) / 2);
  const height = Math.min(area.height, PLACE_STRIP.tallest);
  const rest = { ...area, x, width: used };
  return { rest, slots: run({ ...area, x: x + used + GAP, height }, count, width) };
}

/** `count` slots side by side under a column of schemes, or null where one of them or the schemes would not read. */
function underColumn(area: Rect, count: number, input: BesideSchemesInput): { rest: Rect; slots: Rect[] } | null {
  const widest = input.cardsAt ? UNDER.card : PLACE_STRIP.widest;
  const width = Math.floor(Math.min(widest, (area.width - GAP * (count - 1)) / count));
  const usual = Math.round(Math.max(UNDER.least, Math.min(UNDER.most, area.height * UNDER.share)));
  const keeps = input.mains * COLUMN_KEEPS.main + Math.min(input.sides, COLUMN_KEEPS.sides) * COLUMN_KEEPS.side;
  // A narrow strip says where you are and what it does on two rows: taller, where the schemes can spare it.
  const taller = width < UNDER.narrow && area.height - UNDER.twoRows - GAP >= keeps;
  const height = taller ? Math.max(usual, UNDER.twoRows) : usual;
  const rest = { ...area, height: area.height - height - GAP };
  if (width < PLACE_STRIP.least || rest.height < keeps) return null;
  const spare = area.width - count * width - GAP * (count - 1);
  const x = area.x + (input.cardsAt === "start" ? 0 : input.cardsAt === "end" ? spare : Math.floor(spare / 2));
  return { rest, slots: run({ x, y: area.y + area.height - height, width, height }, count, width) };
}

/**
 * The room for `tiles` goal tiles and `places` strips beside the schemes in `area`: all of them in one row where that
 * reads, else the goal tiles alone, as they lie on a table with no places.
 */
export function besideSchemesRoom(
  area: Rect,
  { tiles, places }: { readonly tiles: number; readonly places: number },
  input: BesideSchemesInput,
): BesideSchemesRoom {
  const count = tiles + places;
  const all = places > 0 ? (input.across ? inRow : underColumn)(area, count, input) : null;
  if (all) return { rest: all.rest, tiles: all.slots.slice(0, tiles), places: all.slots.slice(tiles) };
  const goals = goalTileRoom(area, tiles, input.across, input.mains + input.sides);
  return { rest: goals?.rest ?? area, tiles: goals?.slots ?? [], places: [] };
}

/** The environments that lie beside the schemes, by how each does. */
export const besideSchemesOf = (
  environments: readonly EnvironmentPanel[],
): { readonly goals: readonly EnvironmentPanel[]; readonly places: readonly EnvironmentPanel[] } => ({
  goals: environments.filter(fitsGoalTile),
  places: environments.filter(fitsPlaceStrip),
});
