import { describe, expect, test, vi } from "vitest";
import type { BattleLine } from "./battle-story-model.js";
import { coveredBy, placeStory, readingMs, StoryQueue, type StoryObservation } from "./story-bubble-model.js";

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

describe("where the bubble stands", () => {
  const viewport = { x: 0, y: 0, width: 800, height: 600 };
  const size = { width: 200, height: 100 };
  const preferred = { x: 584, y: 388, ...size };
  const place = (soft: readonly (typeof preferred)[], hard: readonly (typeof preferred)[] = []) =>
    placeStory({
      viewport,
      ...size,
      parts: [{ x: 0, y: 0, ...size }],
      preferred,
      held: null,
      hard,
      soft,
    }).rect;

  test("the tip's spot while it is clear, else clear of the cards there", () => {
    expect(place([])).toEqual(preferred);
    const card = { x: 600, y: 380, width: 100, height: 140 };
    const moved = place([card]);
    expect(coveredBy(moved, [], [card])).toBe(0);
  });

  test("with nowhere clear, it covers a card before the hand", () => {
    const hand = { x: 0, y: 300, width: 800, height: 300 };
    const cards = { x: 0, y: 0, width: 800, height: 300 };
    const rect = place([cards], [hand]);
    expect(rect.y + rect.height).toBeLessThanOrEqual(hand.y);
  });
});
