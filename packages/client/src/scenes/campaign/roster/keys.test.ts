import type { Deck } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { RosterDeckOption } from "../../../view/campaign-roster-model.js";
import type { SearchDocument } from "../../../view/deck-search.js";
import { loadCardText, resetCardTextForTest } from "../../../view/card-text.js";
import { pickStopOf } from "./picker-model.js";
import { recsKeyOf } from "./recs-key.js";
import { searchKeyOf } from "./search-key.js";

const deck = (id: string, name = id, aspects: string[] = ["justice"]): Deck =>
  ({ id, name, identityCardId: `hero-${id}`, aspects, cards: [] }) as unknown as Deck;

const option = (d: Deck, blocked = false): RosterDeckOption =>
  ({
    deck: d,
    identityId: d.identityCardId,
    stamps: [],
    sourceLabel: "Precon",
    deckName: null,
    blocked,
    blockedReason: null,
  }) as unknown as RosterDeckOption;

const input = (options: readonly RosterDeckOption[], extra: Partial<Parameters<typeof recsKeyOf>[0]> = {}) => ({
  poolKey: "pool-1",
  language: "en" as "en" | "es",
  seat: 2,
  seats: [deck("a"), null, null, null] as (Deck | null)[],
  options,
  ...extra,
});

describe("a deck's picker stop", () => {
  it("is its deck id, so it names the same deck whatever order the list is in", () => {
    expect(pickStopOf("deck-9")).toBe("pick-deck:deck-9");
    const order = (decks: string[]) => decks.map(pickStopOf);
    expect(order(["x", "y", "z"]).sort()).toEqual(order(["z", "x", "y"]).sort());
  });
});

describe("the recommendations key", () => {
  const base = [option(deck("b")), option(deck("c"))];

  it("is the same for the same inputs", () => {
    expect(recsKeyOf(input(base))).toBe(recsKeyOf(input([option(deck("b")), option(deck("c"))])));
  });

  it("changes for an equal-length replacement of the candidates", () => {
    expect(recsKeyOf(input([option(deck("b")), option(deck("d"))]))).not.toBe(recsKeyOf(input(base)));
  });

  it("changes when a deck is edited in place, or a candidate's availability changes", () => {
    expect(recsKeyOf(input([option(deck("b", "Renamed")), option(deck("c"))]))).not.toBe(recsKeyOf(input(base)));
    expect(recsKeyOf(input([option(deck("b"), true), option(deck("c"))]))).not.toBe(recsKeyOf(input(base)));
  });

  it("changes with the pool revision and with the language its reasons are worded in", () => {
    expect(recsKeyOf(input(base, { poolKey: "pool-2" }))).not.toBe(recsKeyOf(input(base)));
    expect(recsKeyOf(input(base, { language: "es" }))).not.toBe(recsKeyOf(input(base)));
  });

  it("changes when the language's card text arrives, so reasons worded without it are worked out again", async () => {
    const before = recsKeyOf(input(base, { language: "es" }));
    await loadCardText("es", async () => ({}));
    expect(recsKeyOf(input(base, { language: "es" }))).not.toBe(before);
    resetCardTextForTest();
  });
});

describe("the search documents key", () => {
  const docs: SearchDocument[] = [
    { id: "a", primary: ["Spider-Man", "Spider-Man starter"], secondary: ["Justice", "Precon"] },
    { id: "b", primary: ["Captain Marvel"], secondary: ["Aggression", "Precon"] },
  ];

  it("is the same for the same words", () => {
    expect(searchKeyOf("pool-1", docs)).toBe(
      searchKeyOf(
        "pool-1",
        docs.map((doc) => ({ ...doc })),
      ),
    );
  });

  it("changes when the words are in another language (EN to ES) under the same ids", () => {
    const spanish = docs.map((doc) => ({
      ...doc,
      secondary: (doc.secondary ?? []).map((word) => (word === "Precon" ? "Precons" : word)),
    }));
    expect(searchKeyOf("pool-1", spanish)).not.toBe(searchKeyOf("pool-1", docs));
  });

  it("changes for a deck renamed under the same id, and with the pool", () => {
    const renamed = [{ ...docs[0]!, primary: ["Spider-Man", "My deck"] }, docs[1]!];
    expect(searchKeyOf("pool-1", renamed)).not.toBe(searchKeyOf("pool-1", docs));
    expect(searchKeyOf("pool-2", docs)).not.toBe(searchKeyOf("pool-1", docs));
  });
});
