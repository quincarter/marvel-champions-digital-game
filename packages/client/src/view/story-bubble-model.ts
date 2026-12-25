/**
 * The pure side of the table's story bubble (#1681, `scenes/board/story-mount.ts`): which line is up, how long it
 * stays, the pop it makes and the sizes it draws at. Never an input to the game.
 */
import type { BattleLine } from "./battle-story-model.js";
import type { Rect } from "./layout.js";

/** The Briefing bubble's own pop (`mc-briefing-speech-bubble.styles.ts`). */
export const POP_MS = 380;

const MIN_READING_MS = 5000;
const MAX_READING_MS = 10_000;
/** What is left to read, at least, when a line comes back after something covered it. */
const RETURN_MS = 3000;
/** A frame after a hidden tab must not count as minutes of reading. */
const MAX_STEP_MS = 100;

export function readingMs(line: Pick<BattleLine, "text" | "note">): number {
  const characters = line.text.length + (line.note?.length ?? 0);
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
    if (!stays && this.#elapsed >= readingMs(line)) this.dismiss();
  }

  dismiss(): void {
    this.#queue.shift();
    this.#restart();
  }

  #restart(): void {
    this.#elapsed = 0;
    this.#covered = false;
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

/** The margin the bubble keeps from the screen's edges, and the step the search for a clear spot moves by. */
const EDGE = 8;
const STEP = 8;
/** Overlaps this close (px²) count as equal: a hairline over a border must not send the bubble across the table. */
export const SAME = 64;
/** A control, the hand or the bar covered counts this many times over a card or a line of text. */
const HARD = 20;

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
  /** Where this line already stands, kept unless somewhere else is clearer: a line being read does not wander. */
  readonly held: Rect | null;
  /** Never to be covered while anywhere else will do: the hand, the bars, controls. */
  readonly hard: readonly Rect[];
  /** What else is drawn on the table: cards, pictures, words. */
  readonly soft: readonly Rect[];
}

const overlap = (a: Rect, b: Rect): number =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

export function coveredBy(rect: Rect, hard: readonly Rect[], soft: readonly Rect[]): number {
  let total = 0;
  for (const other of hard) total += overlap(rect, other) * HARD;
  for (const other of soft) total += overlap(rect, other);
  return total;
}

/** The spot that covers least: the held one, else the tip's, else the clearest one nearest the tip's. */
export function placeStory(input: PlaceInput): { readonly rect: Rect; readonly cost: number } {
  const { viewport, width, height, preferred, held, hard, soft } = input;
  const distance = (rect: Rect): number => Math.hypot(rect.x - preferred.x, rect.y - preferred.y);
  const costAt = (at: Rect): number =>
    input.parts.reduce((sum, part) => sum + coveredBy({ ...part, x: at.x + part.x, y: at.y + part.y }, hard, soft), 0);
  let best = held ?? preferred;
  let cost = costAt(best);
  let far = held ? -1 : 0;
  if (cost <= SAME) return { rect: best, cost };
  const consider = (rect: Rect): void => {
    const next = costAt(rect);
    const d = distance(rect);
    if (next < cost - SAME || (next <= cost + SAME && d < far)) {
      best = rect;
      cost = next;
      far = d;
    }
  };
  if (held) consider(preferred);
  const maxX = viewport.x + viewport.width - EDGE - width;
  const maxY = viewport.y + viewport.height - EDGE - height;
  for (let y = viewport.y + EDGE; y <= maxY; y += STEP) {
    for (let x = viewport.x + EDGE; x <= maxX; x += STEP) consider({ x, y, width, height });
  }
  return { rect: best, cost };
}
