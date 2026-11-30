import { describe, expect, test, vi } from "vitest";
import type { CardId, Deck } from "@mc/content";
import { RefusalBook, type RefusalAsker } from "./refusal-book.js";
import type { RefusalsAnswer, RefusalsArgs } from "../../view/pool-protocol.js";

const deckOf = (...ids: string[]): Deck =>
  ({ cards: ids.map((id) => ({ cardId: id, quantity: 1 })), aspects: [] }) as unknown as Deck;
const base = (deck: Deck): Omit<RefusalsArgs, "ids"> => ({
  identityId: "hero",
  deck,
  rules: { signature: "standard", copyLimits: true },
});
const id = (s: string): CardId => s as CardId;

/** An asker that answers at once (`async: false`) or only when told to. */
function asker(async: boolean, verdict: (id: string) => readonly [string | null, string | null]) {
  const asked: RefusalsArgs[] = [];
  const waiting: ((a: RefusalsAnswer) => void)[] = [];
  const out: RefusalAsker = {
    async,
    ask: (args, done) => {
      asked.push(args);
      const answer = Object.fromEntries(args.ids.map((i) => [i, verdict(i)]));
      if (async) waiting.push(() => done(answer));
      else done(answer);
    },
  };
  return { out, asked, answerAll: () => waiting.splice(0).forEach((w) => w({})) };
}

describe("RefusalBook", () => {
  test("with no worker the verdict is there on the first look", () => {
    const a = asker(false, (i) => [i === "x" ? "no more" : null, null]);
    const book = new RefusalBook(
      () => a.out,
      () => undefined,
    );
    const deck = deckOf("a");
    expect(book.lookup(base(deck), "rev", id("x"), 1)).toBe("no more");
    expect(book.lookup(base(deck), "rev", id("y"), 1)).toBeNull();
    // Asked once per card, and a card already known is not asked again.
    book.lookup(base(deck), "rev", id("x"), -1);
    expect(a.asked.map((r) => r.ids)).toEqual([["x"], ["y"]]);
  });

  test("with a worker, the cards missed in one turn go out as one request and the screen is told when it lands", async () => {
    const changed = vi.fn();
    const a = asker(true, (i) => [`no ${i}`, null]);
    const book = new RefusalBook(() => a.out, changed);
    const deck = deckOf("a");
    expect(book.lookup(base(deck), "rev", id("x"), 1)).toBeNull();
    expect(book.lookup(base(deck), "rev", id("y"), 1)).toBeNull();
    await Promise.resolve();
    expect(a.asked).toHaveLength(1);
    expect(a.asked[0]!.ids).toEqual(["x", "y"]);
    a.answerAll();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(book.lookup(base(deck), "rev", id("y"), 1)).toBe("no y");
  });

  test("a changed deck shows the last deck's verdicts until its own arrive, and asks for the deck now shown when it changes again", async () => {
    const changed = vi.fn();
    const a = asker(true, () => ["refused", null]);
    const book = new RefusalBook(() => a.out, changed);
    const first = deckOf("a");
    book.lookup(base(first), "rev", id("x"), 1);
    await Promise.resolve();
    a.answerAll();
    expect(book.lookup(base(first), "rev", id("x"), 1)).toBe("refused");
    const second = deckOf("a", "b");
    // The new deck's own answer is out; the old verdict stands in meanwhile.
    expect(book.lookup(base(second), "rev", id("x"), 1)).toBe("refused");
    book.lookup(base(second), "rev", id("z"), 1);
    // The deck changes again before the flush: the one request is for the deck now shown, and asks only what it missed.
    book.lookup(base(deckOf("c")), "rev", id("q"), 1);
    await Promise.resolve();
    expect(a.asked.at(-1)!.ids).toEqual(["q"]);
    changed.mockClear();
    a.answerAll();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(book.lookup(base(deckOf("c")), "rev", id("q"), 1)).toBe("refused");
  });

  test("drawing again while a batch is out does not ask for the same cards again", async () => {
    const a = asker(true, () => ["refused", null]);
    const book = new RefusalBook(
      () => a.out,
      () => undefined,
    );
    const deck = deckOf("a");
    book.lookup(base(deck), "rev", id("x"), 1);
    await Promise.resolve();
    expect(a.asked).toHaveLength(1);
    for (let draw = 0; draw < 3; draw++) {
      book.lookup(base(deck), "rev", id("x"), 1);
      await Promise.resolve();
    }
    expect(a.asked).toHaveLength(1);
  });

  test("a pack installed, updated or removed (a new pool revision) drops every held verdict", async () => {
    const a = asker(true, () => ["refused", null]);
    const book = new RefusalBook(
      () => a.out,
      () => undefined,
    );
    const deck = deckOf("a");
    book.lookup(base(deck), "rev-1", id("x"), 1);
    await Promise.resolve();
    a.answerAll();
    expect(book.lookup(base(deck), "rev-1", id("x"), 1)).toBe("refused");
    // Same deck, same rules, another pool: the old verdict is not carried over, and the card is asked about again.
    expect(book.lookup(base(deck), "rev-2", id("x"), 1)).toBeNull();
    await Promise.resolve();
    expect(a.asked).toHaveLength(2);
  });
});
