/**
 * The pure side of the table's story bubble (#1681, `scenes/board/story-mount.ts`): which line is up, how long it
 * stays, the pop it makes and the sizes it draws at. Never an input to the game.
 */
import { stopsAt } from "./loose-motion-curve.js";
import { clampedProgress, cubicBezier } from "./motion-math.js";
import type { BattleLine } from "./battle-story-model.js";
import { hit } from "../tokens.js";
import { CHROME_HEIGHT, CHROME_TICKER_ROW, PHONE_ONE_ROW, formFactorFor, type Rect } from "./layout.js";

export type StoryShape = "strip" | "bubble";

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

/** Narrower than this even the face and the mark do not fit: a line already shown as a strip waits for the bar. */
export const STRIP_LEAST_WIDTH = 120;

/**
 * The shape a line takes on a draw, `bar` being the width of the title bar's log line (null with none). A strip never
 * becomes a bubble nobody opened: it stays a strip as the bar narrows, and `wait`s once it cannot be read at all. Null
 * leaves a new line on a larger screen to be a bubble, or a strip where no spot is clear of the cards.
 */
export function storyShapeNow(kept: StoryShape | null, phone: boolean, bar: number | null): StoryShape | "wait" | null {
  if (kept === "strip") return bar !== null && bar >= STRIP_LEAST_WIDTH ? "strip" : "wait";
  if (kept) return kept;
  return phone ? (bar !== null && stripHasRoom(bar) ? "strip" : "bubble") : null;
}

/**
 * By the screen alone, what a line is by default. A phone, either way up, has a one-line strip in the title bar that
 * opens the full bubble on a tap, so nothing on the table is covered unasked. Tablets and desktops have the room for
 * the bubble, unless it would lie over a card (`scenes/board/story-mount.ts`).
 */
export function storyShapeOf(viewport: Rect): StoryShape {
  const form = formFactorFor(viewport.width, viewport.height);
  return form === "phone" || form === "phoneLandscape" ? "strip" : "bubble";
}

/**
 * Height the title bar gains, for a whole battle that has a story, so the strip is a full-size target over nothing
 * else: an upright phone's log row grows to it, a phone held sideways, or an upright one with `oneRow`, its one bar.
 * Reserved throughout, so the table never shifts under a finger when a line comes or goes.
 */
export function storyRowOf(viewport: Rect, oneRow = false): number {
  if (storyShapeOf(viewport) !== "strip") return 0;
  const sideways = formFactorFor(viewport.width, viewport.height) === "phoneLandscape";
  return hit.target - (sideways ? CHROME_HEIGHT.phoneLandscape : oneRow ? PHONE_ONE_ROW : CHROME_TICKER_ROW);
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

/** On a table of loose cards the portrait pops first and the bubble opens after it, from the speaker's side. */
export const TWO_POPS_MS = 550;
const PORTRAIT_MS = 320;
const BUBBLE_FROM_MS = 130;
const EASE_OUT = cubicBezier(0, 0, 0.58, 1);

export function twoPopsAt(elapsed: number): {
  readonly portrait: number;
  readonly bubble: { readonly scale: number; readonly alpha: number };
} {
  const face = EASE_OUT(clampedProgress(elapsed, PORTRAIT_MS));
  const words = EASE_OUT(clampedProgress(elapsed - BUBBLE_FROM_MS, TWO_POPS_MS - BUBBLE_FROM_MS));
  return {
    portrait: stopsAt(face, [
      [0, 0],
      [0.6, 1.18],
      [1, 1],
    ]),
    bubble: {
      scale: stopsAt(words, [
        [0, 0.1],
        [0.5, 1.07],
        [0.75, 0.97],
        [1, 1],
      ]),
      alpha: stopsAt(words, [
        [0, 0],
        [0.5, 1],
      ]),
    },
  };
}

/** A line waiting its turn. */
export interface Queued {
  readonly id: string;
  /** The command count that set it off, so an undo can take it back. */
  readonly at: number;
  /** How long it takes to read, worked out from its words when it was queued. */
  readonly readingMs: number;
}

/** What one store state says about the story. */
export interface StoryObservation<T extends Queued> {
  /** One game: its save's id, or what stands in for one. */
  readonly game: string;
  readonly version: number;
  /** Nothing has been played past setup (`storyUnread`): what the battle has said so far is still to be read. */
  readonly unread: boolean;
  /** One fingerprint for each entry of the log (`logMarks`), or null with no command trail to tell them by. */
  readonly marks: readonly number[] | null;
  /** What the commands from `from` on set off, leaving out `told`; 0 is setup, with the opening. */
  readonly beats: (from: number, told: ReadonlySet<string>) => readonly T[];
}

/** Where a line's bubble stands, how wide it was laid out, and what of it is painted. */
export interface StorySpot {
  readonly bounds: Rect;
  readonly width: number;
  readonly parts: readonly Rect[];
}

/** A spot, and the command count it was last checked against the cards. */
export type KeptSpot = StorySpot & { readonly version: number };

/**
 * How the line that is up is shown, decided once: strip or bubble for each screen size, and where its bubble stands on
 * each screen (size and tab). A line being read does not wander, and the screen is searched once.
 */
export class LinePlace {
  #shapes = new Map<string, StoryShape>();
  #spot: (KeptSpot & { readonly screen: string }) | null = null;

  shapeOn(size: string): StoryShape | null {
    return this.#shapes.get(size) ?? null;
  }

  decide(size: string, shape: StoryShape): void {
    this.#shapes.set(size, shape);
  }

  spotOn(screen: string): KeptSpot | null {
    return this.#spot?.screen === screen ? this.#spot : null;
  }

  keep(screen: string, version: number, { bounds, width, parts }: StorySpot): void {
    this.#spot = { screen, version, bounds, width, parts };
  }

  /** A card lies under the spot now: the line is placed, and its shape chosen, again. */
  forget(size: string): void {
    this.#shapes.delete(size);
    this.#spot = null;
  }

  reset(): void {
    this.#shapes.clear();
    this.#spot = null;
  }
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
export class StoryQueue<T extends Queued = Queued> {
  #game: string | null = null;
  #version = 0;
  #marks: readonly number[] | null = null;
  #queue: T[] = [];
  #told = new Map<string, number>();
  #elapsed = 0;
  #covered = false;
  #opened = false;
  readonly place = new LinePlace();

  /**
   * On first sight of a game, what its past already told is marked as told (and queued only if it is unread). After
   * that only the new commands are read, and a catch-up of several says its newest line alone. A log that was taken
   * back or replaced is read whole again, and what is told and queued is made to agree with it.
   */
  observe(seen: StoryObservation<T>): void {
    const first = seen.game !== this.#game;
    const was = this.#version;
    const marks = first ? null : this.#marks;
    this.#version = seen.version;
    this.#marks = seen.marks;
    if (first) {
      this.#game = seen.game;
      this.#queue = [];
      this.#told = new Map();
      this.#restart();
      const past = seen.beats(0, new Set());
      for (const entry of past) this.#told.set(entry.id, entry.at);
      if (seen.unread) this.#queue.push(...past);
      return;
    }
    // A log that only grew keeps every entry it had.
    const replaced = marks?.some((mark, at) => at < (seen.marks?.length ?? 0) && seen.marks![at] !== mark);
    if (seen.version < was || replaced) return this.#reconcile(seen, marks);
    if (seen.version === was) return;
    const found = seen.beats(was + 1, new Set(this.#told.keys()));
    for (const entry of found) this.#told.set(entry.id, entry.at);
    this.#queue.push(...(seen.version - was > 1 ? found.slice(-1) : found));
  }

  /** What the cut branch set off never happened; what the new one set off and was not heard is said, the newest only. */
  #reconcile(seen: StoryObservation<T>, marks: readonly number[] | null): void {
    const head = this.#queue[0];
    if (seen.marks) {
      const log = seen.beats(0, new Set());
      const unheard = log.filter((entry) => !this.#told.has(entry.id));
      this.#told = new Map(log.map((entry) => [entry.id, entry.at]));
      this.#queue = this.#queue.flatMap((queued) => {
        const now = log.find((entry) => entry.id === queued.id);
        if (!now) return [];
        // Set off by the same command as before: it keeps the cast it was queued with.
        return [now.at === queued.at && marks?.[now.at] === seen.marks?.[now.at] ? queued : now];
      });
      this.#queue.push(...unheard.slice(-1));
    } else {
      // With no trail (a watched game) the past cannot be read back: only what came after this point is taken back.
      for (const [id, at] of this.#told) if (at > seen.version) this.#told.delete(id);
      this.#queue = this.#queue.filter((entry) => entry.at <= seen.version);
    }
    if (this.#queue[0]?.id !== head?.id) this.#restart();
  }

  get current(): T | null {
    return this.#queue[0] ?? null;
  }

  /** How long the current line has been in sight: the pop's clock, so a redraw never replays it. */
  get elapsed(): number {
    return this.#elapsed;
  }

  /**
   * The line that may be shown on `table`: none for another game's (a replay, one left behind), and none once the game
   * is over, which drops what was still waiting.
   */
  shown(table: StoryTable): T | null {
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
   * One frame. Time counts only while the line is in sight; with `stays` (reduced motion) it waits for the player
   * however long that is.
   */
  tick(deltaMs: number, covered: boolean, stays: boolean): void {
    const line = this.current;
    if (!line) return;
    if (covered) {
      if (!this.#covered && this.#elapsed > POP_MS) {
        this.#elapsed = Math.max(POP_MS, Math.min(this.#elapsed, line.readingMs - RETURN_MS));
      }
      this.#covered = true;
      return;
    }
    this.#covered = false;
    this.#elapsed += Math.min(deltaMs, MAX_STEP_MS);
    if (!stays && !this.#opened && this.#elapsed >= line.readingMs) this.dismiss();
  }

  dismiss(): void {
    this.#queue.shift();
    this.#restart();
  }

  #restart(): void {
    this.#elapsed = 0;
    this.#covered = false;
    this.#opened = false;
    this.place.reset();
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

export function storySizesOf(viewport: Rect, smallScreen: boolean, narrator: boolean): StoryBubbleSizes {
  const short = viewport.height < 500;
  const narrow = viewport.width < 500;
  const compact = smallScreen || short;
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

/** The weight the board gives a card among what the bubble should stand clear of; the other controls weigh less. */
export const CARD_WEIGHT = 4;

/** Whether any painted part lies over a card. */
export function coversCard(parts: readonly Rect[], obstacles: readonly Weighted[]): boolean {
  const cards = obstacles.filter((other) => other.weight >= CARD_WEIGHT);
  return parts.some((part) => coveredBy(part, cards) > SAME * CARD_WEIGHT);
}

/**
 * What of a card can be seen, from the rect that takes its tap (`hit`) and where its picture is drawn (`drawn`): the
 * part of the picture inside the tap rect, else (a card behind a stack, whose popover is sized as the front one) the tap
 * rect itself. With no picture of its own, only a rect that stands like a card is one.
 */
export function visiblePicture(hit: Rect, drawn: Rect | undefined): Rect | null {
  if (!drawn) return hit.height > hit.width ? hit : null;
  const x = Math.max(hit.x, drawn.x);
  const y = Math.max(hit.y, drawn.y);
  const width = Math.min(hit.x + hit.width, drawn.x + drawn.width) - x;
  const height = Math.min(hit.y + hit.height, drawn.y + drawn.height) - y;
  return width > 0 && height > 0 ? { x, y, width, height } : hit;
}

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

/** How far a comic box's shadow reaches past its own rect. */
export const NARRATION_SHADOW = 5;

/**
 * The free band at the head of a side picture: under its corner tag, above the character's own card where one lies on
 * the picture, and above the name and numbers. A story line said over the side keeps inside it.
 */
export function sideHeadroom(
  side: Rect,
  { tagFoot, cardTop, stackTop }: { tagFoot: number; cardTop: number | null; stackTop: number },
): Rect {
  const top = tagFoot + HEADROOM_GAP;
  const bottom = Math.min(stackTop, cardTop ?? stackTop) - HEADROOM_GAP;
  return { x: side.x, y: top, width: side.width, height: Math.max(0, bottom - top) };
}

const HEADROOM_GAP = 8;
