/**
 * The pure side of the table's story bubble (#1681, `scenes/board/story-mount.ts`): which line is up, how long it
 * stays, the pop it makes and the sizes it draws at. Never an input to the game.
 */
import type { BattleLine } from "./battle-story-model.js";
import { hit } from "../tokens.js";
import { CHROME_HEIGHT, CHROME_TICKER_ROW, formFactorFor, type Rect } from "./layout.js";

export type StoryShape = "strip" | "bubble";

/**
 * How a phone shows a line: a one-line strip in the title bar that opens the full bubble on a tap, so nothing on the
 * table is covered unasked. The owner has not chosen yet: `"bubble"` here puts the full bubble back.
 */
export const PHONE_STORY_SHAPE: StoryShape = "strip";

/** A replay tells no story: the lines belong to the game being played. */
export function tellsStory(replay: object | null): boolean {
  return replay === null;
}

/** Escape and B back out of a mode, a press still waiting for its targets and a teammate peek before a story line. */
export function storyTakesEscape(table: { idle: boolean; queuedPress: boolean; peeking: boolean }): boolean {
  return table.idle && !table.queuedPress && !table.peeking;
}

/** Narrower than this a strip has no room for words beside the name and the mark: the bubble says the line. */
export const STRIP_MIN_WIDTH = 220;

export function stripHasRoom(width: number): boolean {
  return width >= STRIP_MIN_WIDTH;
}

/** By the screen alone, so a line never changes shape because the table did. Tablets and desktops have the room. */
export function storyShapeOf(viewport: Rect, phone: StoryShape = PHONE_STORY_SHAPE): StoryShape {
  const form = formFactorFor(viewport.width, viewport.height);
  return form === "phone" || form === "phoneLandscape" ? phone : "bubble";
}

/**
 * Height the title bar gains, for a whole battle that has a story, so the strip is a full-size target over nothing
 * else: an upright phone's log row grows to it, a phone held sideways its one bar. Reserved throughout, so the table
 * never shifts under a finger when a line comes or goes.
 */
export function storyRowOf(viewport: Rect, phone: StoryShape = PHONE_STORY_SHAPE): number {
  if (storyShapeOf(viewport, phone) !== "strip") return 0;
  const sideways = formFactorFor(viewport.width, viewport.height) === "phoneLandscape";
  return hit.target - (sideways ? CHROME_HEIGHT.phoneLandscape : CHROME_TICKER_ROW);
}

/** The Briefing bubble's own pop (`mc-briefing-speech-bubble.styles.ts`). */
export const POP_MS = 380;

const MIN_READING_MS = 5000;
const MAX_READING_MS = 10_000;
/** What is left to read, at least, when a line comes back after something covered it. */
const RETURN_MS = 3000;
/** A frame after a hidden tab must not count as minutes of reading. */
const MAX_STEP_MS = 100;

export function readingMs(line: Pick<BattleLine, "text" | "note" | "meaning">): number {
  const characters = line.text.length + (line.meaning?.length ?? 0) + (line.note?.length ?? 0);
  return Math.min(MAX_READING_MS, Math.max(MIN_READING_MS, 2500 + characters * 45));
}

/** The pop `elapsed` ms after the line appeared: scale 0.4, 1.05, 0.98, 1, each step eased as CSS eases a keyframe. */
export function popAt(elapsed: number): { readonly scale: number; readonly alpha: number } {
  const t = Math.max(0, elapsed / POP_MS);
  if (t >= 1) return { scale: 1, alpha: 1 };
  const frames = [
    [0, 0.4],
    [0.55, 1.05],
    [0.78, 0.98],
    [1, 1],
  ] as const;
  const next = frames.findIndex(([at]) => at > t);
  const [from, a] = frames[next - 1]!;
  const [to, b] = frames[next]!;
  const k = (t - from) / (to - from);
  return { scale: a + (b - a) * (k * k * (3 - 2 * k)), alpha: Math.min(1, t / 0.55) };
}

/** What one store state says about the story. The line getters are only called when their lines can be due. */
export interface StoryObservation {
  /** One game: its save's id, or what stands in for one. */
  readonly game: string;
  readonly version: number;
  /** A game that has only just been dealt: not resumed, not already past its first round. */
  readonly isNew: boolean;
  readonly opening: () => readonly BattleLine[];
  readonly lines: (told: ReadonlySet<string>) => readonly BattleLine[];
}

interface Entry {
  readonly line: BattleLine;
  /** The command count that set it off, so an undo can take it back. */
  readonly at: number;
}

/** Where a line's bubble stands, and how wide it was laid out. */
export interface StorySpot {
  readonly bounds: Rect;
  readonly width: number;
}

/** The game on the table now: its key, and whether it is over. */
export interface StoryTable {
  readonly game: string | null;
  readonly over: boolean;
}

/**
 * The lines waiting to be told in the game on the table, first in first out. It outlives the Board scene (a player
 * who leaves and comes back keeps what was not read, and hears nothing twice).
 */
export class StoryQueue {
  #game: string | null = null;
  #version = 0;
  #queue: Entry[] = [];
  #told = new Map<string, number>();
  #elapsed = 0;
  #covered = false;
  #opened = false;
  #spot: (StorySpot & { readonly screen: string }) | null = null;

  observe(seen: StoryObservation): void {
    const first = seen.game !== this.#game;
    if (first) {
      this.#game = seen.game;
      this.#queue = [];
      this.#told = new Map();
      this.#restart();
    } else if (seen.version < this.#version) {
      // Undone: what those commands set off never happened, and may be told again.
      const head = this.#queue[0];
      for (const [id, at] of this.#told) if (at > seen.version) this.#told.delete(id);
      this.#queue = this.#queue.filter((entry) => entry.at <= seen.version);
      if (this.#queue[0] !== head) this.#restart();
    }
    this.#version = seen.version;
    if (first && seen.isNew) this.#add(seen.opening(), seen.version);
    this.#add(seen.lines(new Set(this.#told.keys())), seen.version);
  }

  #add(lines: readonly BattleLine[], at: number): void {
    for (const line of lines) {
      if (this.#told.has(line.id)) continue;
      this.#told.set(line.id, at);
      this.#queue.push({ line, at });
    }
  }

  get current(): BattleLine | null {
    return this.#queue[0]?.line ?? null;
  }

  /** How long the current line has been in sight: the pop's clock, so a redraw never replays it. */
  get elapsed(): number {
    return this.#elapsed;
  }

  /**
   * The line that may be shown on `table`: none for another game's (a replay, one left behind), and none once the game
   * is over, which drops what was still waiting.
   */
  shown(table: StoryTable): BattleLine | null {
    if (table.game !== this.#game) return null;
    if (table.over && this.#queue.length > 0) {
      this.#queue = [];
      this.#restart();
    }
    return this.current;
  }

  /** True once the player has asked for the line in full: it then stays until they close it. */
  get opened(): boolean {
    return this.#opened;
  }

  open(): void {
    if (!this.current || this.#opened) return;
    this.#restart();
    this.#opened = true;
  }

  /**
   * Where the current line was put on this `screen` (its size and tab). It stands there for as long as it is up, so a
   * line being read does not wander and the screen is searched once.
   */
  spot(screen: string): StorySpot | null {
    return this.#spot?.screen === screen ? this.#spot : null;
  }

  keep(screen: string, spot: StorySpot): void {
    this.#spot = { screen, bounds: spot.bounds, width: spot.width };
  }

  /**
   * One frame. Time counts only while the line is in sight; with `stays` (reduced motion) it waits for the player
   * however long that is.
   */
  tick(deltaMs: number, covered: boolean, stays: boolean): void {
    const line = this.current;
    if (!line) return;
    if (covered) {
      if (!this.#covered && this.#elapsed > POP_MS) {
        this.#elapsed = Math.max(POP_MS, Math.min(this.#elapsed, readingMs(line) - RETURN_MS));
      }
      this.#covered = true;
      return;
    }
    this.#covered = false;
    this.#elapsed += Math.min(deltaMs, MAX_STEP_MS);
    if (!stays && !this.#opened && this.#elapsed >= readingMs(line)) this.dismiss();
  }

  dismiss(): void {
    this.#queue.shift();
    this.#restart();
  }

  #restart(): void {
    this.#elapsed = 0;
    this.#covered = false;
    this.#opened = false;
    this.#spot = null;
  }
}

export interface StoryBubbleSizes {
  readonly portrait: number;
  /** From the portrait to the bubble: the tail's room. */
  readonly gap: number;
  readonly bubbleWidth: number;
  /** A shorter, wider bubble, for a table whose only clear patch is a low strip. */
  readonly wideWidth: number;
  readonly textSize: number;
  readonly noteSize: number;
}

export function storySizesOf(viewport: Rect, tabbed: boolean, narrator: boolean): StoryBubbleSizes {
  const short = viewport.height < 500;
  const narrow = viewport.width < 500;
  const compact = tabbed || short;
  // A tablet held sideways has no empty patch as wide as a desktop's.
  const slim = !compact && viewport.width < 1100;
  const portrait = narrator ? 0 : narrow || short ? 44 : compact || slim ? 52 : 68;
  const gap = narrator ? 0 : 18;
  // The margins either side match `tipToastRectOf`'s gutter; 5 is the print shadow.
  const room = viewport.width - 32 - portrait - gap - 5;
  return {
    portrait,
    gap,
    bubbleWidth: Math.min(room, slim ? 272 : compact ? 300 : 340),
    wideWidth: Math.min(room, 460),
    textSize: narrow || short ? 13 : 15,
    noteSize: narrow || short ? 11 : 12,
  };
}

/** The margin the bubble keeps from the screen's edges, and the grid the search for a clear spot works on. */
const EDGE = 8;
const STEP = 8;
/** Overlaps this close (px²) count as equal: a hairline over a border must not send the bubble across the table. */
export const SAME = 64;
/** A control, the hand or the bar covered counts this many times over a card or a line of text. */
export const HARD = 20;

/** Something on the table, and how much covering it costs for each px². */
export interface Weighted {
  readonly rect: Rect;
  readonly weight: number;
}

const overlap = (a: Rect, b: Rect): number =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

export function coveredBy(rect: Rect, obstacles: readonly Weighted[]): number {
  let total = 0;
  for (const other of obstacles) total += overlap(rect, other.rect) * other.weight;
  return total;
}

/**
 * The table's cost on an 8 px grid, summed so that any rectangle's is read in four lookups: the search then costs the
 * same however many things are drawn. A rectangle is rounded out to whole cells.
 */
function fieldOf(viewport: Rect, obstacles: readonly Weighted[]): (rect: Rect) => number {
  const columns = Math.ceil(viewport.width / STEP);
  const rows = Math.ceil(viewport.height / STEP);
  const stride = columns + 1;
  const sums = new Float64Array(stride * (rows + 1));
  const column = (x: number): number => Math.min(columns, Math.max(0, x / STEP));
  const row = (y: number): number => Math.min(rows, Math.max(0, y / STEP));
  for (const { rect, weight } of obstacles) {
    const left = column(rect.x - viewport.x);
    const right = column(rect.x + rect.width - viewport.x);
    const top = row(rect.y - viewport.y);
    const bottom = row(rect.y + rect.height - viewport.y);
    const price = weight * STEP * STEP;
    for (let y = Math.floor(top); y < bottom; y++) {
      const high = Math.min(bottom, y + 1) - Math.max(top, y);
      for (let x = Math.floor(left); x < right; x++) {
        sums[(y + 1) * stride + x + 1]! += price * high * (Math.min(right, x + 1) - Math.max(left, x));
      }
    }
  }
  for (let y = 1; y <= rows; y++) {
    let across = 0;
    for (let x = 1; x <= columns; x++) {
      const at = y * stride + x;
      across += sums[at]!;
      sums[at] = sums[at - stride]! + across;
    }
  }
  return (rect) => {
    const left = Math.floor(column(rect.x - viewport.x));
    const right = Math.ceil(column(rect.x + rect.width - viewport.x));
    const top = Math.floor(row(rect.y - viewport.y)) * stride;
    const bottom = Math.ceil(row(rect.y + rect.height - viewport.y)) * stride;
    return sums[bottom + right]! - sums[bottom + left]! - sums[top + right]! + sums[top + left]!;
  };
}

export interface PlaceInput {
  readonly viewport: Rect;
  readonly width: number;
  readonly height: number;
  /**
   * What is painted, from the whole box's top left corner: the portrait and the bubble. Only these cover anything, so
   * the empty corner under a portrait may stand over a badge.
   */
  readonly parts: readonly Rect[];
  /** The tip's own spot (`tipToastRectOf`): taken whenever it covers nothing. */
  readonly preferred: Rect;
  /** The hand, the bars, cards, pictures, words: each with its price. */
  readonly obstacles: readonly Weighted[];
}

/** The spot that covers least: the tip's when it is clear, else the clearest one nearest the tip's. */
export function placeStory(input: PlaceInput): { readonly rect: Rect; readonly cost: number } {
  const { viewport, width, height, preferred, obstacles, parts } = input;
  const total = (at: Rect, of: (rect: Rect) => number): number =>
    parts.reduce((sum, part) => sum + of({ ...part, x: at.x + part.x, y: at.y + part.y }), 0);
  const exact = total(preferred, (rect) => coveredBy(rect, obstacles));
  if (exact <= SAME) return { rect: preferred, cost: exact };
  const field = fieldOf(viewport, obstacles);
  let best = preferred;
  let cost = total(preferred, field);
  let far = 0;
  const maxX = viewport.x + viewport.width - EDGE - width;
  const maxY = viewport.y + viewport.height - EDGE - height;
  for (let y = viewport.y + EDGE; y <= maxY; y += STEP) {
    for (let x = viewport.x + EDGE; x <= maxX; x += STEP) {
      const rect = { x, y, width, height };
      const next = total(rect, field);
      const distance = Math.hypot(x - preferred.x, y - preferred.y);
      if (next < cost - SAME || (next <= cost + SAME && distance < far)) {
        best = rect;
        cost = next;
        far = distance;
      }
    }
  }
  return { rect: best, cost };
}
