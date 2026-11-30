import type { Deck } from "@mc/content";
import { describe, expect, it } from "vitest";
import { SavedDecks } from "./saved-decks.js";

const deck = (id: string): Deck => ({ id }) as unknown as Deck;

describe("SavedDecks", () => {
  it("says it is reading until an answer comes, then holds the decks", () => {
    const saved = new SavedDecks();
    expect(saved.status).toBe("loading");
    saved.ready([deck("a")]);
    expect(saved.status).toBe("ready");
    expect(saved.decks.map((d) => d.id)).toEqual(["a"]);
  });

  it("shows none of the last visit's decks once reset for a new visit, whatever the new list turns out to be", () => {
    const saved = new SavedDecks();
    saved.ready([deck("old-a"), deck("old-b")]);
    saved.reset();
    expect(saved.decks).toEqual([]);
    expect(saved.status).toBe("loading");
    saved.ready([deck("new")]);
    expect(saved.decks.map((d) => d.id)).toEqual(["new"]);
  });

  it("keeps no stale decks after a failed read, and a retry that works clears the failure", () => {
    const saved = new SavedDecks();
    saved.ready([deck("old")]);
    saved.reset();
    saved.fail();
    expect(saved.status).toBe("failed");
    expect(saved.decks).toEqual([]);
    saved.reset();
    saved.ready([deck("a")]);
    expect(saved.status).toBe("ready");
  });
});
