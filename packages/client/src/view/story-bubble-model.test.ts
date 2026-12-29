import { describe, expect, test } from "vitest";
import { hit } from "../tokens.js";
import { CHROME_HEIGHT, CHROME_TICKER_ROW, type Rect } from "./layout.js";
import {
  CARD_WEIGHT,
  coveredBy,
  coversCard,
  HARD,
  LinePlace,
  placeStory,
  StoryQueue,
  storyRowOf,
  storyShapeOf,
  storyShapeNow,
  storyTakesEscape,
  visiblePicture,
  type Queued,
  type StoryObservation,
  type Weighted,
  twoPopsAt,
  TWO_POPS_MS,
  sideHeadroom,
} from "./story-bubble-model.js";

const readingMs = 5000;
const entry = (id: string, at = 0): Queued => ({ id, at, readingMs });

/** A log's fingerprints up to `version`; from `cut` on they are another branch's. */
const marksTo = (version: number, cut = Infinity): number[] =>
  Array.from({ length: version + 1 }, (_, at) => (at < cut ? at : at + 1000));

/** A game's beats by the command that set each off; the opening is command 0. */
function seen(
  due: Readonly<Record<string, number>> = {},
  over: Partial<StoryObservation<Queued>> = {},
): StoryObservation<Queued> {
  const beats = { opening: 0, ...due };
  return {
    game: "one",
    version: 0,
    unread: true,
    marks: marksTo(over.version ?? 0),
    beats: (from, told) =>
      Object.entries(beats)
        .filter(([id, at]) => at >= from && at <= (over.version ?? 0) && !told.has(id))
        .map(([id, at]) => entry(id, at)),
    ...over,
  };
}

/** Reads the line in sight for `ms`, a frame at a time. */
function read(queue: StoryQueue, ms: number, covered = false, stays = false): void {
  for (let at = 0; at < ms; at += 50) queue.tick(50, covered, stays);
}

describe("the story lines' turn", () => {
  test("one after another, each leaving after its reading time", () => {
    const queue = new StoryQueue();
    queue.observe(seen({ scheme: 0 }));
    expect(queue.current?.id).toBe("opening");
    read(queue, readingMs);
    expect(queue.current?.id).toBe("scheme");
    expect(queue.elapsed).toBe(0);
    read(queue, readingMs);
    expect(queue.current).toBeNull();
  });

  test("another command does not take a line away before it is read", () => {
    const queue = new StoryQueue();
    queue.observe(seen());
    read(queue, 1000);
    queue.observe(seen({}, { version: 1 }));
    expect(queue.current?.id).toBe("opening");
    expect(queue.elapsed).toBe(1000);
  });

  test("waits, unread, while the table is covered, and comes back with time to read it", () => {
    const queue = new StoryQueue();
    queue.observe(seen());
    read(queue, 60_000, true);
    expect(queue.current?.id).toBe("opening");
    expect(queue.elapsed).toBe(0);
    read(queue, readingMs - 100);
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
    queue.observe(seen({ scheme: 0 }));
    queue.dismiss();
    queue.dismiss();
    queue.observe(seen({ scheme: 0 }));
    expect(queue.current).toBeNull();
    queue.observe(seen({}, { game: "two" }));
    expect(queue.current?.id).toBe("opening");
  });

  test("a game picked up in the middle tells nothing of its past, then what comes next", () => {
    const queue = new StoryQueue();
    queue.observe(seen({ scheme: 4 }, { version: 12, unread: false }));
    expect(queue.current).toBeNull();
    queue.observe(seen({ scheme: 4, wounded: 13 }, { version: 13, unread: false }));
    expect(queue.current?.id).toBe("wounded");
  });

  test("a catch-up of several commands says the newest line, and counts the rest as told", () => {
    const queue = new StoryQueue();
    queue.observe(seen());
    queue.dismiss();
    queue.observe(seen({ scheme: 2, wounded: 4 }, { version: 5 }));
    expect(queue.current?.id).toBe("wounded");
    queue.dismiss();
    queue.observe(seen({ scheme: 2, wounded: 4 }, { version: 6 }));
    expect(queue.current).toBeNull();
  });

  test("a log replaced by a longer one is read whole: what the new branch set off is told", () => {
    const queue = new StoryQueue();
    queue.observe(seen({}, { version: 10 }));
    queue.dismiss();
    // Undone to 7 and played again while this player was away: the line is at 9, before the last version seen.
    queue.observe(seen({ pad: 9 }, { version: 12, marks: marksTo(12, 8) }));
    expect(queue.current?.id).toBe("pad");
  });

  test("a log replaced by one of the same length is read again", () => {
    const queue = new StoryQueue();
    queue.observe(seen({}, { version: 10 }));
    queue.dismiss();
    queue.observe(seen({ pad: 9 }, { version: 10, marks: marksTo(10, 8) }));
    expect(queue.current?.id).toBe("pad");
  });

  test("what only the cut branch set off is untold, and can be told when it happens", () => {
    const queue = new StoryQueue();
    queue.observe(seen({}, { version: 7 }));
    queue.observe(seen({ pad: 8 }, { version: 8 }));
    queue.observe(seen({}, { version: 10, marks: marksTo(10, 8) }));
    expect(queue.current?.id).toBe("opening");
    queue.dismiss();
    expect(queue.current).toBeNull();
    queue.observe(seen({ pad: 11 }, { version: 11, marks: marksTo(11, 8) }));
    expect(queue.current?.id).toBe("pad");
  });

  test("an undo takes back what it set off, and playing it again tells it again", () => {
    const queue = new StoryQueue();
    queue.observe(seen());
    queue.observe(seen({ scheme: 3 }, { version: 3 }));
    queue.observe(seen({ scheme: 3 }, { version: 2 }));
    queue.dismiss();
    expect(queue.current).toBeNull();
    queue.observe(seen({ scheme: 3 }, { version: 3 }));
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
  });

  test("the title bar grows to a full-size target on a phone only", () => {
    expect(storyRowOf(screen(375, 667)) + CHROME_TICKER_ROW).toBe(hit.target);
    expect(storyRowOf(screen(860, 360)) + CHROME_HEIGHT.phoneLandscape).toBe(hit.target);
    expect(storyRowOf(screen(1280, 800))).toBe(0);
  });

  test("an opened line has no timer, and closing it moves on to the next", () => {
    const queue = new StoryQueue();
    queue.observe(seen({ scheme: 0 }));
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
  test("Escape backs out of a queued press or a teammate peek before the story", () => {
    const table = { idle: true, queuedPress: false, peeking: false };
    expect(storyTakesEscape(table)).toBe(true);
    expect(storyTakesEscape({ ...table, idle: false })).toBe(false);
    expect(storyTakesEscape({ ...table, queuedPress: true })).toBe(false);
    expect(storyTakesEscape({ ...table, peeking: true })).toBe(false);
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
    queue.observe(seen({ scheme: 0 }));
    expect(queue.shown({ game: "one", over: true })).toBeNull();
    expect(queue.current).toBeNull();
  });
});

describe("how a line is placed", () => {
  test("a card is the picture that can be seen of it", () => {
    const row = { x: 0, y: 100, width: 300, height: 50 };
    const art = { x: 10, y: 80, width: 60, height: 90 };
    expect(visiblePicture(row, art)).toEqual({ x: 10, y: 100, width: 60, height: 50 });
    // Behind a stack the picture's rect is the front card's, elsewhere: the band that shows is the card.
    expect(visiblePicture(row, { ...art, y: 300 })).toEqual(row);
    expect(visiblePicture(row, undefined)).toBeNull();
    expect(visiblePicture(art, undefined)).toEqual(art);
  });

  const bounds = { x: 4, y: 8, width: 460, height: 90 };
  const spot = { bounds, width: 420, parts: [bounds] };

  test("a spot holds for its screen and tab, a shape for its screen size, until the line goes", () => {
    const queue = new StoryQueue();
    queue.observe(seen({ scheme: 0 }));
    queue.place.decide("860x360", "strip");
    queue.place.keep("860x360:me", 3, spot);
    expect(queue.place.spotOn("860x360:me")).toMatchObject({ bounds, version: 3 });
    expect(queue.place.spotOn("860x360:villain")).toBeNull();
    expect(queue.place.shapeOn("860x360")).toBe("strip");
    expect(queue.place.shapeOn("360x860")).toBeNull();
    queue.dismiss();
    expect(queue.place.spotOn("860x360:me")).toBeNull();
    expect(queue.place.shapeOn("860x360")).toBeNull();
  });

  test("a spot a card has come to lie under is given up, with its shape", () => {
    const place = new LinePlace();
    place.decide("1280x800", "bubble");
    place.keep("1280x800:", 1, spot);
    const card = { x: 100, y: 40, width: 100, height: 140 };
    expect(coversCard(spot.parts, [{ rect: card, weight: CARD_WEIGHT }])).toBe(true);
    // A control under it is not a card, and nor is a hairline of overlap.
    expect(coversCard(spot.parts, [{ rect: card, weight: 1 }])).toBe(false);
    expect(coversCard(spot.parts, [{ rect: { ...card, y: 97.5 }, weight: CARD_WEIGHT }])).toBe(false);
    place.forget("1280x800");
    expect(place.spotOn("1280x800:")).toBeNull();
    expect(place.shapeOn("1280x800")).toBeNull();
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

describe("strip or bubble", () => {
  test("a strip stays one as its bar narrows, and waits once it cannot be read", () => {
    expect(storyShapeNow("strip", true, 180)).toBe("strip");
    expect(storyShapeNow("strip", true, 119)).toBe("wait");
    expect(storyShapeNow("strip", false, null)).toBe("wait");
  });

  test("a new line takes the strip on a phone with room, else the bubble", () => {
    expect(storyShapeNow(null, true, 240)).toBe("strip");
    expect(storyShapeNow(null, true, 180)).toBe("bubble");
    expect(storyShapeNow(null, true, null)).toBe("bubble");
    expect(storyShapeNow(null, false, 240)).toBeNull();
    expect(storyShapeNow("bubble", true, null)).toBe("bubble");
  });
});

describe("the two pops of a bubble", () => {
  test("the portrait comes first, past its size, and the bubble opens after it", () => {
    expect(twoPopsAt(0)).toEqual({ portrait: 0, bubble: { scale: 0.1, alpha: 0 } });
    expect(twoPopsAt(130).portrait).toBeGreaterThan(1);
    expect(twoPopsAt(130).bubble.alpha).toBe(0);
    expect(twoPopsAt(TWO_POPS_MS)).toEqual({ portrait: 1, bubble: { scale: 1, alpha: 1 } });
  });
});

describe("the room at the head of a side picture", () => {
  const side = { x: 900, y: 60, width: 320, height: 700 };

  test("ends above the character's card on the picture, so a long line leaves it clear", () => {
    const room = sideHeadroom(side, { tagFoot: 90, cardTop: 270, stackTop: 560 });
    expect(room).toEqual({ x: 900, y: 98, width: 320, height: 164 });
  });

  test("ends above the name and numbers where no card lies on the picture", () => {
    expect(sideHeadroom(side, { tagFoot: 90, cardTop: null, stackTop: 560 }).height).toBe(454);
  });

  test("is none where the card starts at the tag", () => {
    expect(sideHeadroom(side, { tagFoot: 90, cardTop: 96, stackTop: 560 }).height).toBe(0);
  });
});
