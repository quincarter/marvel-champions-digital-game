import { describe, expect, test, vi } from "vitest";
import type { BattleLine } from "./battle-story-model.js";
import { hit } from "../tokens.js";
import { CHROME_HEIGHT, CHROME_TICKER_ROW, type Rect } from "./layout.js";
import {
  coveredBy,
  HARD,
  placeStory,
  readingMs,
  StoryQueue,
  storyRowOf,
  storyShapeOf,
  storyTakesEscape,
  stripHasRoom,
  tellsStory,
  type StoryObservation,
  type Weighted,
} from "./story-bubble-model.js";

const line = (id: string): BattleLine => ({
  id,
  voice: "narrator",
  speaker: null,
  text: "The landing pad is clear.",
  note: null,
  citation: null,
});

const seen = (over: Partial<StoryObservation> & { readonly due?: readonly string[] } = {}): StoryObservation => ({
  game: "one",
  version: 0,
  isNew: true,
  opening: () => [line("opening")],
  lines: (told) => (over.due ?? []).filter((id) => !told.has(id)).map(line),
  ...over,
});

/** Reads the line in sight for `ms`, a frame at a time. */
function read(queue: StoryQueue, ms: number, covered = false, stays = false): void {
  for (let at = 0; at < ms; at += 50) queue.tick(50, covered, stays);
}

describe("the story lines' turn", () => {
  test("one after another, each leaving after its reading time", () => {
    const queue = new StoryQueue();
    queue.observe(seen({ due: ["scheme"] }));
    expect(queue.current?.id).toBe("opening");
    read(queue, readingMs(line("opening")));
    expect(queue.current?.id).toBe("scheme");
    expect(queue.elapsed).toBe(0);
    read(queue, readingMs(line("scheme")));
    expect(queue.current).toBeNull();
  });

  test("another command does not take a line away before it is read", () => {
    const queue = new StoryQueue();
    queue.observe(seen());
    read(queue, 1000);
    queue.observe(seen({ version: 1 }));
    expect(queue.current?.id).toBe("opening");
    expect(queue.elapsed).toBe(1000);
  });

  test("waits, unread, while the table is covered, and comes back with time to read it", () => {
    const queue = new StoryQueue();
    queue.observe(seen());
    read(queue, 60_000, true);
    expect(queue.current?.id).toBe("opening");
    expect(queue.elapsed).toBe(0);
    read(queue, readingMs(line("opening")) - 100);
    read(queue, 1000, true);
    read(queue, 2500);
    expect(queue.current?.id).toBe("opening");
  });

  test("under reduced motion it stays until the player closes it", () => {
    const queue = new StoryQueue();
    queue.observe(seen());
    read(queue, 60_000, false, true);
    expect(queue.current?.id).toBe("opening");
    queue.dismiss();
    expect(queue.current).toBeNull();
  });

  test("once a game: the Board coming back says nothing again, another game starts over", () => {
    const queue = new StoryQueue();
    queue.observe(seen({ due: ["scheme"] }));
    queue.dismiss();
    queue.dismiss();
    queue.observe(seen({ due: ["scheme"] }));
    expect(queue.current).toBeNull();
    queue.observe(seen({ game: "two" }));
    expect(queue.current?.id).toBe("opening");
  });

  test("a resumed game has no opening, then or later", () => {
    const queue = new StoryQueue();
    const opening = vi.fn(() => [line("opening")]);
    queue.observe(seen({ isNew: false, version: 12, opening }));
    queue.observe(seen({ isNew: true, version: 13, opening }));
    expect(opening).not.toHaveBeenCalled();
    expect(queue.current).toBeNull();
  });

  test("an undo takes back what it set off, and playing it again tells it again", () => {
    const queue = new StoryQueue();
    queue.observe(seen());
    queue.observe(seen({ version: 3, due: ["scheme"] }));
    queue.observe(seen({ version: 2 }));
    queue.dismiss();
    expect(queue.current).toBeNull();
    queue.observe(seen({ version: 3, due: ["scheme"] }));
    expect(queue.current?.id).toBe("scheme");
  });
});

describe("the strip and the opened line", () => {
  const phones = [
    [375, 667],
    [412, 924],
    [860, 360],
  ] as const;
  const larger = [
    [768, 1024],
    [1024, 768],
    [1280, 800],
  ] as const;
  const screen = (width: number, height: number) => ({ x: 0, y: 0, width, height });

  test("a strip on a phone either way up, the bubble on anything larger", () => {
    for (const [width, height] of phones) expect(storyShapeOf(screen(width, height))).toBe("strip");
    for (const [width, height] of larger) expect(storyShapeOf(screen(width, height))).toBe("bubble");
    for (const [width, height] of phones) expect(storyShapeOf(screen(width, height), "bubble")).toBe("bubble");
  });

  test("the title bar grows to a full-size target on a phone only", () => {
    expect(storyRowOf(screen(375, 667)) + CHROME_TICKER_ROW).toBe(hit.target);
    expect(storyRowOf(screen(860, 360)) + CHROME_HEIGHT.phoneLandscape).toBe(hit.target);
    expect(storyRowOf(screen(1280, 800))).toBe(0);
    expect(storyRowOf(screen(375, 667), "bubble")).toBe(0);
  });

  test("an opened line has no timer, and closing it moves on to the next", () => {
    const queue = new StoryQueue();
    queue.observe(seen({ due: ["scheme"] }));
    read(queue, 2000);
    queue.open();
    read(queue, 60_000);
    expect(queue.current?.id).toBe("opening");
    expect(queue.opened).toBe(true);
    queue.dismiss();
    expect(queue.current?.id).toBe("scheme");
    expect(queue.opened).toBe(false);
  });
});

describe("what may be shown", () => {
  test("no story over a replay", () => {
    expect(tellsStory(null)).toBe(true);
    expect(tellsStory({ position: 0 })).toBe(false);
  });

  test("Escape backs out of a queued press or a teammate peek before the story", () => {
    const table = { idle: true, queuedPress: false, peeking: false };
    expect(storyTakesEscape(table)).toBe(true);
    expect(storyTakesEscape({ ...table, idle: false })).toBe(false);
    expect(storyTakesEscape({ ...table, queuedPress: true })).toBe(false);
    expect(storyTakesEscape({ ...table, peeking: true })).toBe(false);
  });

  test("a bar too narrow for a strip's words has the bubble instead", () => {
    expect(stripHasRoom(271)).toBe(true);
    expect(stripHasRoom(219)).toBe(false);
  });

  test("nothing over another game, such as a replay", () => {
    const queue = new StoryQueue();
    queue.observe(seen());
    expect(queue.shown({ game: "a-replay", over: false })).toBeNull();
    expect(queue.shown({ game: null, over: false })).toBeNull();
    expect(queue.shown({ game: "one", over: false })?.id).toBe("opening");
  });

  test("nothing once the game is over, and what was waiting is dropped", () => {
    const queue = new StoryQueue();
    queue.observe(seen({ due: ["scheme"] }));
    expect(queue.shown({ game: "one", over: true })).toBeNull();
    expect(queue.current).toBeNull();
  });

  test("a line keeps its spot and width until the line, the screen or the tab changes", () => {
    const queue = new StoryQueue();
    queue.observe(seen({ due: ["scheme"] }));
    const spot = { bounds: { x: 4, y: 8, width: 460, height: 90 }, width: 420 };
    queue.keep("375x667:me", spot);
    expect(queue.spot("375x667:me")).toMatchObject(spot);
    expect(queue.spot("667x375:me")).toBeNull();
    expect(queue.spot("375x667:villain")).toBeNull();
    queue.dismiss();
    expect(queue.spot("375x667:me")).toBeNull();
  });
});

describe("where the bubble stands", () => {
  const viewport = { x: 0, y: 0, width: 800, height: 600 };
  const size = { width: 200, height: 100 };
  const preferred = { x: 584, y: 488, ...size };
  const at = (rect: Rect, weight = 1): Weighted => ({ rect, weight });
  const place = (obstacles: readonly Weighted[]) =>
    placeStory({ viewport, ...size, parts: [{ x: 0, y: 0, ...size }], preferred, obstacles }).rect;

  test("the tip's spot while it is clear, else clear of the cards there", () => {
    expect(place([])).toEqual(preferred);
    const card = { x: 600, y: 480, width: 100, height: 140 };
    expect(coveredBy(place([at(card)]), [at(card)])).toBe(0);
  });

  test("with nowhere clear, it covers a card before the hand", () => {
    const hand = { x: 0, y: 300, width: 800, height: 300 };
    const cards = { x: 0, y: 0, width: 800, height: 300 };
    const rect = place([at(cards), at(hand, HARD)]);
    expect(rect.y + rect.height).toBeLessThanOrEqual(hand.y);
  });
});
