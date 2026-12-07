import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_UNLOCK_PREFS, NO_PROGRESS, Unlocks } from "../../progression/unlocks.js";
import type { DeckOption } from "../../view/deck-list-model.js";
import type { ActiveSeatRosterEntry } from "../../view/seat-slots.js";
import { initialSetupDraft } from "../../view/setup-draft.js";

// A fresh profile: Captain America (03001a) is locked, Spider-Man (01001a) is open (issue #1302).
const h = vi.hoisted(() => ({ current: null as Unlocks | null }));
vi.mock("../../progression/progression.js", () => ({ unlocks: () => h.current! }));

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => store.set(key, value),
  removeItem: (key: string) => store.delete(key),
});

const { setMyPacksPref } = await import("../../progression/my-packs.js");
const { SeatsBook } = await import("./seats-book.js");

const precon = (id: string, identityCardId: string, packCode: string): DeckOption =>
  ({
    deck: { id, name: id, identityCardId, aspects: [], cards: [], source: { kind: "precon", packCode } },
    identityName: id,
  }) as unknown as DeckOption;
const options = [precon("spidey", "01001a", "core"), precon("cap", "03001a", "cap")];

const shown = (activeDeckId: string | null): readonly string[] => {
  const book = new SeatsBook();
  book.draft = initialSetupDraft({ scenarioId: "rhino", seatDeckId: activeDeckId, seed: 1 });
  const active = new Map<string, ActiveSeatRosterEntry>(
    activeDeckId
      ? [[activeDeckId, { deckId: activeDeckId, seatIndex: 0, isActiveSeat: true, blockedBy: null, warning: null }]]
      : [],
  );
  return book
    .shelves(options, new Map(), active)
    .flatMap((shelf) => shelf.items.map((option) => option.deck.id as string));
};

describe("Take your seats with My packs (issue #1302)", () => {
  beforeEach(() => {
    store.clear();
    h.current = new Unlocks({ progress: NO_PROGRESS, prefs: DEFAULT_UNLOCK_PREFS });
  });

  it("hides a locked hero's decks while on, but keeps the active seat's deck", () => {
    expect(shown(null)).toEqual(expect.arrayContaining(["spidey", "cap"]));
    setMyPacksPref(true);
    expect(shown(null)).toEqual(["spidey"]);
    expect(shown("cap")).toEqual(expect.arrayContaining(["spidey", "cap"]));
  });
});
