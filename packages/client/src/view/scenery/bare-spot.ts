/**
 * Where a lasting table scenery (#1682) may stand: ground with no card, control or writing on it, and not across the
 * edge of a panel. Pure. The search reads the screen into a grid once and works outward from the anchor; `SpotKeeper`
 * spends nothing on a redraw that moved nothing.
 */
import type { Rect } from "../layout.js";

export interface SpotSize {
  readonly width: number;
  readonly height: number;
}

export interface Ground {
  readonly viewport: Rect;
  /** Cards, controls, writing and pictures: never covered. */
  readonly taken: readonly Rect[];
  /** The table's panels: a spot lies inside one or clear of it, never across its edge. */
  readonly panels: readonly Rect[];
}

export interface Spot<Size> {
  readonly rect: Rect;
  readonly size: Size;
}

const CELL = 6;
/** The room left around whatever is drawn. */
const MARGIN = 3;
/** A mark goes back towards its anchor only for a move at least this far, so it does not shiver. */
const SETTLED = 8;

const edgesOf = ({ x, y, width, height }: Rect): Rect[] => [
  { x, y, width, height: 1 },
  { x, y: y + height - 1, width, height: 1 },
  { x, y, width: 1, height },
  { x: x + width - 1, y, width: 1, height },
];

const near = (a: Rect, b: Rect, margin: number): boolean =>
  a.x < b.x + b.width + margin &&
  b.x - margin < a.x + a.width &&
  a.y < b.y + b.height + margin &&
  b.y - margin < a.y + a.height;

/** Whether `rect` is still on bare ground. Cheap: no grid. */
export function isBare(ground: Ground, rect: Rect): boolean {
  const { viewport } = ground;
  if (rect.x < viewport.x || rect.y < viewport.y) return false;
  if (rect.x + rect.width > viewport.x + viewport.width || rect.y + rect.height > viewport.y + viewport.height)
    return false;
  if (ground.taken.some((other) => near(rect, other, MARGIN))) return false;
  return !ground.panels.some((panel) => edgesOf(panel).some((edge) => near(rect, edge, 1)));
}

/** How far a spot's middle stands from the anchor. */
const reachOf = (rect: Rect, anchor: { readonly x: number; readonly y: number }): number =>
  Math.hypot(rect.x + rect.width / 2 - anchor.x, rect.y + rect.height / 2 - anchor.y);

/** The blocked cells above and left of each corner of the grid. Kept between calls: a redraw allocates nothing. */
let sums = new Int32Array(0);
let blocked = new Uint8Array(0);

function readGround(ground: Ground): { readonly columns: number; readonly rows: number } {
  const { viewport } = ground;
  const columns = Math.floor(viewport.width / CELL);
  const rows = Math.floor(viewport.height / CELL);
  if (blocked.length < columns * rows) blocked = new Uint8Array(columns * rows);
  else blocked.fill(0, 0, columns * rows);
  const block = (rect: Rect, margin: number): void => {
    const left = Math.max(0, Math.floor((rect.x - margin - viewport.x) / CELL));
    const top = Math.max(0, Math.floor((rect.y - margin - viewport.y) / CELL));
    const right = Math.min(columns, Math.ceil((rect.x + rect.width + margin - viewport.x) / CELL));
    const bottom = Math.min(rows, Math.ceil((rect.y + rect.height + margin - viewport.y) / CELL));
    if (right > left)
      for (let row = top; row < bottom; row++) blocked.fill(1, row * columns + left, row * columns + right);
  };
  for (const rect of ground.taken) block(rect, MARGIN);
  for (const panel of ground.panels) for (const edge of edgesOf(panel)) block(edge, 1);

  const stride = columns + 1;
  if (sums.length < stride * (rows + 1)) sums = new Int32Array(stride * (rows + 1));
  sums.fill(0, 0, stride);
  for (let row = 0; row < rows; row++) {
    let run = 0;
    sums[(row + 1) * stride] = 0;
    for (let column = 0; column < columns; column++) {
      run += blocked[row * columns + column]!;
      sums[(row + 1) * stride + column + 1] = sums[row * stride + column + 1]! + run;
    }
  }
  return { columns, rows };
}

/** The free spot for one size nearest `anchor`, closer to it than `reach`, on the grid as last read. */
function scan(
  viewport: Rect,
  { columns, rows }: { readonly columns: number; readonly rows: number },
  size: SpotSize,
  anchor: { readonly x: number; readonly y: number },
  reach: number,
): Rect | null {
  const stride = columns + 1;
  const wide = Math.ceil(size.width / CELL);
  const tall = Math.ceil(size.height / CELL);
  const lastColumn = columns - wide;
  const lastRow = rows - tall;
  if (lastColumn < 0 || lastRow < 0) return null;
  // Where the anchor would have this size start, in cells.
  const idealColumn = (anchor.x - size.width / 2 - viewport.x) / CELL;
  const idealRow = (anchor.y - size.height / 2 - viewport.y) / CELL;
  const column0 = Math.min(lastColumn, Math.max(0, Math.round(idealColumn)));
  const row0 = Math.min(lastRow, Math.max(0, Math.round(idealRow)));
  let best = reach * reach;
  let found: Rect | null = null;
  const look = (column: number, row: number, dy: number): boolean => {
    const top = row * stride + column;
    const bottom = top + tall * stride;
    if (sums[bottom + wide]! - sums[bottom]! - sums[top + wide]! + sums[top]! > 0) return false;
    const dx = (column - idealColumn) * CELL;
    const distance = dx * dx + dy * dy;
    if (distance < best) {
      best = distance;
      found = {
        x: viewport.x + column * CELL,
        y: viewport.y + row * CELL,
        width: size.width,
        height: size.height,
      };
    }
    return true;
  };
  // Rows outward from the anchor's, and in each the columns outward: a row ends at its first free spot.
  const row = (at: number): boolean => {
    const dy = (at - idealRow) * CELL;
    if (dy * dy >= best) return false;
    for (let step = 0; column0 - step >= 0 || column0 + step <= lastColumn; step++) {
      const dx = Math.max(0, step - 1) * CELL;
      if (dx * dx + dy * dy >= best) break;
      const left = column0 - step >= 0 && look(column0 - step, at, dy);
      const right = step > 0 && column0 + step <= lastColumn && look(column0 + step, at, dy);
      if (left || right) break;
    }
    return true;
  };
  for (let step = 0; row0 - step >= 0 || row0 + step <= lastRow; step++) {
    const above = row0 - step >= 0 && row(row0 - step);
    const below = step > 0 && row0 + step <= lastRow && row(row0 + step);
    // Both sides are already farther than the best.
    if (!above && !below && step > 0 && Math.max(0, step - 1) * CELL * (Math.max(0, step - 1) * CELL) >= best) break;
  }
  return found;
}

/**
 * The first of `sizes` (best first) with room on the ground, at its spot nearest `anchor`; null when none has.
 * `within` bounds how far from the anchor a size is worth looking for.
 */
export function bareSpot<Size extends SpotSize>(
  ground: Ground,
  sizes: readonly Size[],
  anchor: { readonly x: number; readonly y: number },
  within: (index: number) => number = () => Infinity,
): Spot<Size> | null {
  const { viewport } = ground;
  const grid = readGround(ground);
  // Where not even the narrowest width at the shortest height fits, no size does: one look instead of one a size.
  if (sizes.length > 1) {
    const least = {
      width: Math.min(...sizes.map((size) => size.width)),
      height: Math.min(...sizes.map((size) => size.height)),
    };
    if (!scan(viewport, grid, least, anchor, Infinity)) return null;
  }
  /** Sizes found to fit nowhere: nothing at least as wide and as tall fits either. */
  const failed: SpotSize[] = [];
  for (const [index, size] of sizes.entries()) {
    const reach = within(index);
    if (reach <= 0 || failed.some((other) => size.width >= other.width && size.height >= other.height)) continue;
    const found = scan(viewport, grid, size, anchor, reach);
    if (found) return { rect: found, size };
    if (reach === Infinity) failed.push(size);
  }
  return null;
}

export interface Motion {
  /** How far the table has scrolled. */
  readonly scrollY: number;
  /** True while a dock or panel is sliding. */
  readonly sliding: boolean;
  /** The phone tab showing, null where the table has no tabs. */
  readonly tab?: string | null;
}

const STILL: Motion = { scrollY: 0, sliding: false };

const numbers = (rects: readonly Rect[]): string =>
  rects.map((r) => `${r.x | 0},${r.y | 0},${r.width | 0},${r.height | 0}`).join(";");

/**
 * One mark's place from redraw to redraw. It stands at the best spot for its anchor, keeps it where nothing better
 * has appeared, goes back once what displaced it has gone, rides a table scroll with the ground it stands on, and
 * costs only a comparison when the ground is as it was. Another phone tab is another table: it starts over there.
 */
export class SpotKeeper<Size extends SpotSize> {
  /** Where it last stood, and how far the table had scrolled then. */
  #last: { readonly spot: Spot<Size>; readonly scrollY: number } | null = null;
  #key: string | null = null;
  #found: Spot<Size> | null = null;
  /** The last redraw's scroll and tab. */
  #scrollY = 0;
  #tab: string | null = null;

  /** True where the last answer only rode along with a moving table: it wants one more draw once the table rests. */
  get held(): boolean {
    return this.#found !== null && this.#key === null;
  }

  /** `ground` is null while something lies over the whole table: nothing is drawn, and the place is remembered. */
  find(
    ground: Ground | null,
    sizes: readonly Size[],
    anchor: { readonly x: number; readonly y: number },
    motion: Motion = STILL,
  ): Spot<Size> | null {
    const tab = motion.tab ?? null;
    if (tab !== this.#tab) {
      this.#tab = tab;
      this.#last = null;
      this.#key = null;
      this.#scrollY = motion.scrollY;
    }
    if (!ground) {
      // Nothing is drawn, so nothing is held and no draw is owed; `#last` still remembers the place.
      this.#key = null;
      this.#found = null;
      return null;
    }
    const moving = motion.sliding || motion.scrollY !== this.#scrollY;
    this.#scrollY = motion.scrollY;
    const key = [
      numbers([ground.viewport]),
      numbers(ground.taken),
      numbers(ground.panels),
      numbers(sizes.map((size) => ({ x: 0, y: 0, ...size }))),
      `${anchor.x | 0},${anchor.y | 0}`,
      motion.scrollY,
    ].join("|");
    if (!moving && key === this.#key) return this.#found;
    const { spot, held } = this.#search(ground, sizes, anchor, motion.scrollY, moving);
    // A spot only held while the table moved is looked at afresh once it rests, however alike the ground.
    this.#key = held ? null : key;
    this.#found = spot;
    if (spot) this.#last = { spot, scrollY: motion.scrollY };
    return spot;
  }

  #search(
    ground: Ground,
    sizes: readonly Size[],
    anchor: { readonly x: number; readonly y: number },
    scrollY: number,
    moving: boolean,
  ): { readonly spot: Spot<Size> | null; readonly held: boolean } {
    const fresh = () => ({ spot: bareSpot(ground, sizes, anchor), held: false });
    const last = this.#last;
    if (!last) return fresh();
    const { rect, size } = last.spot;
    const at = sizes.findIndex((each) => each.width === size.width && each.height === size.height);
    if (at < 0) return fresh();
    const held: Spot<Size> = { rect: { ...rect, y: rect.y - (scrollY - last.scrollY) }, size: sizes[at]! };
    if (!isBare(ground, held.rect)) return fresh();
    if (moving) return { spot: held, held: true };
    // Only a larger size, or the same nearer the anchor, is worth leaving for.
    const reach = reachOf(held.rect, anchor) - SETTLED;
    const better = bareSpot(ground, sizes.slice(0, at + 1), anchor, (index) => (index < at ? Infinity : reach));
    return { spot: better ?? held, held: false };
  }
}
