import { describe, expect, test, vi } from "vitest";
import type { CardId, Deck, DeckId } from "@mc/content";
import type { DeckHistory, DeckVersion } from "../../view/deck-history.js";
import type { DeckView } from "../../view/player-stats-model.js";

vi.mock("../../content/pool.js", () => ({ POOL_VERSION: "p1" }));

const { deckOfVersion, historyModelOf } = await import("./deck-history-panel.js");
const { lineageOfCopy, withRecordKept } = await import("../../view/deck-lineage.js");

const listOf = (...ids: string[]) => ids.map((id) => ({ cardId: id as CardId, quantity: 1 }));
const parent = {
  id: "p" as DeckId,
  name: "Webs",
  identityCardId: "spidey" as CardId,
  aspects: ["justice"],
  cards: listOf("a", "b"),
  source: { kind: "userBuilt", createdAt: "" },
} as unknown as Deck;
const copy: Deck = { ...parent, id: "c" as DeckId, name: "Tempo", cards: listOf("a", "x") };
const kept: Deck = { ...copy, lineage: lineageOfCopy(parent, 5) };
const view = { id: "custom:c", name: "Tempo", identityCardId: "spidey" } as unknown as DeckView;

const version = (over: Partial<DeckVersion>): DeckVersion => ({
  id: "v",
  list: { cards: parent.cards, aspects: ["justice"] },
  games: 0,
  wins: 0,
  carried: 0,
  campaign: 0,
  playedFrom: null,
  playedTo: null,
  current: false,
  parent: false,
  published: false,
  changes: null,
  ...over,
});
const DAY = Date.UTC(2027, 0, 1, 12);
const history: DeckHistory = {
  started: true,
  parentNewestStart: 1,
  own: { games: 2, wins: 2 },
  carried: { games: 2, wins: 0 },
  versions: [
    version({ id: "1", games: 2, carried: 2, parent: true, playedFrom: DAY, playedTo: DAY }),
    version({
      id: "2",
      list: { cards: copy.cards, aspects: ["justice"] },
      games: 2,
      wins: 2,
      campaign: 1,
      current: true,
      changes: { added: listOf("x"), removed: listOf("b"), printing: false, count: 1, aspectsFrom: null },
    }),
  ],
};
const env = {
  lang: "en" as const,
  showcase: true,
  isCard: () => true,
  cardName: (id: string) => id.toUpperCase(),
  cardPicture: () => null,
};
const read = { history, parentName: "Webs" };

describe("a deck's History panel (#1827)", () => {
  test("totals every version, says whose games are shared, and names the cards in and out", () => {
    const model = historyModelOf({ view, deck: kept, read }, env);
    expect(model.total).toBe("All together: 4 games · 50% won");
    expect(model.notes[1]).toContain("2 games were played with Webs");
    expect(model.keep).toEqual({
      label: "Keep the record of Webs (2 games)",
      detail: "1 card changed",
      checked: true,
    });
    const [first, now] = model.versions;
    expect(first).toMatchObject({ title: "Version 1", result: "2 games · 0% won", added: [], removed: [] });
    expect(first!.notes).toEqual(["Jan 1, 2027", "2 games with Webs", "Copied from Webs"]);
    expect(now).toMatchObject({ title: "Version 2 · now", notes: ["1 game in a campaign"] });
    expect(now!.added.map((c) => [c.value, c.detail])).toEqual([["+1", "X"]]);
    expect(now!.removed.map((c) => [c.value, c.detail])).toEqual([["−1", "B"]]);
  });

  test("a record started fresh totals its own games alone, with the switch still there", () => {
    const model = historyModelOf({ view, deck: withRecordKept(kept, false), read }, env);
    expect(model.total).toBe("All together: 2 games · 100% won");
    expect(model.keep!.checked).toBe(false);
    expect(model.notes).toHaveLength(1);
  });

  test("no switch on a deck that is no copy, nor with no games to carry", () => {
    expect(historyModelOf({ view, deck: copy, read }, env).keep).toBeNull();
    const none = { ...read, history: { ...history, carried: { games: 0, wins: 0 } } };
    expect(historyModelOf({ view, deck: kept, read: none }, env).keep).toBeNull();
  });

  test("says it is counting, that the games can't be read, and that a choice was not saved", () => {
    expect(historyModelOf({ view, deck: kept, read: null }, env)).toMatchObject({ failed: false, versions: [] });
    expect(historyModelOf({ view, deck: kept, read: null, failed: true }, env)).toMatchObject({
      message: "Your saved games could not be read.",
      failed: true,
    });
    const unsaved = historyModelOf({ view, deck: kept, read, saveFailed: true }, env);
    expect([unsaved.failed, unsaved.notes.at(-1)]).toEqual([true, "This device could not save the choice."]);
  });

  test("an old version's Showcase is its own list; the one it has now is the deck itself", () => {
    const state = { view, deck: kept, read };
    expect(deckOfVersion(state, history.versions[0]!, () => true)!.cards).toEqual(parent.cards);
    expect(deckOfVersion(state, history.versions[1]!, () => true)).toBe(kept);
    // A card of it is in a pack that is gone: no button, as the picture could not be drawn.
    const model = historyModelOf(state, { ...env, isCard: (id) => id !== "b" });
    expect(model.versions.map((v) => v.showcase !== null)).toEqual([false, true]);
    expect(historyModelOf(state, { ...env, showcase: false }).versions.every((v) => v.showcase === null)).toBe(true);
  });
});
