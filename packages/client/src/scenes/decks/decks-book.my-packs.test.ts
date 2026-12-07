import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_UNLOCK_PREFS, NO_PROGRESS, Unlocks } from "../../progression/unlocks.js";
import type { DeckOption } from "../../view/deck-list-model.js";
import type { DecksState } from "./decks-state.js";

// A fresh profile: Captain America (03001a) is locked, Spider-Man (01001a) is open (issue #1302).
const h = vi.hoisted(() => ({ current: null as Unlocks | null }));
vi.mock("../../progression/progression.js", () => ({ unlocks: () => h.current! }));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: { showPreconDecks: true } }) }));

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => store.set(key, value),
  removeItem: (key: string) => store.delete(key),
});

const { setMyPacksPref } = await import("../../progression/my-packs.js");
const { DecksBook } = await import("./decks-book.js");

const precon = (id: string, identityCardId: string): DeckOption =>
  ({
    deck: { id, name: id, identityCardId, aspects: [], source: { kind: "precon", packCode: "core" } },
    checking: false,
    blockedReason: null,
  }) as unknown as DeckOption;
const options = [precon("spidey", "01001a"), precon("cap", "03001a")];
const labels = { precon: "Preconstructed", build: "Your decks", community: "Community" };

const shown = (selectedDeckId: string | null): readonly string[] => {
  const st = { filter: { text: "" }, deckRanking: null, deckList: null, selectedDeckId } as unknown as DecksState;
  const book = new DecksBook(st, { queueRebuild: () => undefined, rebuild: () => undefined, isActive: () => true });
  return book
    .buildRows(options, [], labels, "none")
    .flatMap((row) => (row.kind === "deck" ? [row.option.deck.id as string] : []));
};

describe("Decks & Collection with My packs (issue #1302)", () => {
  beforeEach(() => {
    store.clear();
    h.current = new Unlocks({ progress: NO_PROGRESS, prefs: DEFAULT_UNLOCK_PREFS });
  });

  it("hides a locked hero's decks while on, but keeps the selected deck", () => {
    expect(shown(null)).toEqual(["spidey", "cap"]);
    setMyPacksPref(true);
    expect(shown(null)).toEqual(["spidey"]);
    expect(shown("cap")).toEqual(["spidey", "cap"]);
  });
});
