import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test } from "vitest";
import {
  CORE_CARDS,
  CORE_STARTER_DECKS,
  cardId,
  deckFromStarterDeck,
  deckId,
  exportDecklistText,
  parseDecklistText,
  type Deck,
} from "@mc/content";
import { roomDeckOf } from "../live/room-deck.js";
import { IdbDeckStorage } from "../engine/idb-deck-storage.js";
import { exportSaveData, importSaveData } from "../save-data/save-data.js";
import { IdbLocalSaveData } from "../sync/sync-local.js";
import { parseSaveFile } from "../save-data/save-file.js";
import { addCard, duplicateDeck, editableDeckOf, setName, startingDeckOf, touch } from "./deck-builder-model.js";
import {
  carriedInto,
  carriesOf,
  copiedAt,
  lineageOf,
  lineageOfCopy,
  listChangesOf,
  listKeyOf,
  MAX_ANCESTORS,
  redated,
  settleLineage,
  withRecordKept,
} from "./deck-lineage.js";

const starter = CORE_STARTER_DECKS[0]!;
const precon = (): Deck => deckFromStarterDeck(starter, "pool");
const DAY = 24 * 60 * 60 * 1000;
const at = (n: number): string => new Date(n).toISOString();
const line = (id: string, quantity = 1) => ({ cardId: cardId(id), quantity });
const own = (id: string, overrides: Partial<Deck> = {}): Deck => ({
  ...precon(),
  id: deckId(id),
  name: id,
  source: { kind: "userBuilt", createdAt: at(1) },
  ...overrides,
});
/** `deck` with `n` of its cards swapped for others. */
const swapped = (deck: Deck, n: number): Deck => ({
  ...deck,
  cards: [
    ...deck.cards.map((entry, i) => (i < n ? { ...entry, quantity: entry.quantity - 1 } : entry)),
    ...Array.from({ length: n }, (_, i) => line(`new-${i}`)),
  ],
});
const always =
  (...keys: string[]) =>
  (key: string) =>
    keys.includes(key);

describe("counting changed cards", () => {
  const list = (...cards: ReturnType<typeof line>[]) => ({ cards });
  test("a swap is one, an added card or copy is one, another order is none", () => {
    expect(listChangesOf(list(line("a"), line("b")), list(line("b"), line("c")))).toMatchObject({
      added: [{ cardId: "c", quantity: 1 }],
      removed: [{ cardId: "a", quantity: 1 }],
      count: 1,
    });
    expect(listChangesOf(list(line("a")), list(line("a", 2), line("b"))).count).toBe(2);
    expect(listChangesOf(list(line("a"), line("b")), list(line("b"), line("a"))).count).toBe(0);
    expect(listKeyOf(list(line("a"), line("b"), line("a")))).toBe(listKeyOf(list(line("b"), line("a", 2))));
  });
  test("the same card from another product is no change; another printing of the hero is one", () => {
    expect(listChangesOf(list(line("01066")), list(line("03012"))).count).toBe(0);
    expect(listChangesOf(list(line("a")), { ...list(line("a")), identityPrinting: "lost-traits" })).toMatchObject({
      printing: true,
      count: 1,
    });
  });
});

describe("the link a copy gets", () => {
  test("a duplicate, an edited precon and a new deck started from a precon all name where they came from", () => {
    const hero = CORE_CARDS.find((card) => card.id === starter.identityCardId)!;
    const copies = [
      duplicateDeck(own("a"), "b", at(50)),
      editableDeckOf(precon(), "b", at(50)),
      startingDeckOf(hero as never, starter, CORE_CARDS, "b", "pool", at(50)),
    ];
    expect(copies.map((copy) => lineageOf(copy)?.from.map(({ key, at: when }) => [key, when]))).toEqual([
      [["custom:a", 50]],
      [[`starter:${starter.id}`, 50]],
      [[`starter:${starter.id}`, 50]],
    ]);
  });
  test("a copy of a copy has the whole line, unless the first copy started fresh", () => {
    const b = duplicateDeck(own("a"), "b", at(50));
    expect(lineageOf(duplicateDeck(b, "c", at(60)))?.from.map((a) => a.key)).toEqual(["custom:b", "custom:a"]);
    expect(lineageOf(duplicateDeck(withRecordKept(b, false), "c", at(60)))?.from.map((a) => a.key)).toEqual([
      "custom:b",
    ]);
  });
  test("a deck with no link, a damaged one and one that names itself are read safely", () => {
    expect(lineageOf(own("a"))).toBeNull();
    for (const lineage of ["x", {}, { keep: true, from: [null, { key: "custom:z" }] }, { keep: true, from: 3 }])
      expect(lineageOf({ ...own("a"), lineage } as never)).toBeNull();
    const loop = { keep: true, from: [...lineageOfCopy(own("a"), 5).from, ...lineageOfCopy(own("b"), 6).from] };
    expect(lineageOf(own("a", { lineage: { ...loop, from: [...loop.from, ...loop.from] } }))?.from).toHaveLength(1);
  });
});

describe("keeping the record by default", () => {
  const copy = duplicateDeck(own("a"), "b", at(50));
  const kept = (deck: Deck, started = false) => lineageOf(settleLineage(deck, started))?.keep;
  test("five changed cards keep it and six do not", () => {
    expect([kept(swapped(copy, 5)), kept(swapped(copy, 6))]).toEqual([true, false]);
  });
  test("it is decided again at each save until the deck is played, then stands", () => {
    const far = settleLineage(swapped(copy, 6), false);
    expect(kept({ ...far, cards: copy.cards })).toBe(true);
    expect(kept(swapped(copy, 6), true)).toBe(true);
    expect(kept({ ...far, cards: copy.cards }, true)).toBe(false);
  });
  test("the player's answer stands, both ways", () => {
    expect(kept(withRecordKept(swapped(copy, 6), true))).toBe(true);
    expect(kept(withRecordKept(copy, false))).toBe(false);
  });
  test("another aspect starts fresh, unless the player said otherwise", () => {
    const pool = { aspects: ["pool" as never] };
    expect(kept({ ...copy, ...pool })).toBe(false);
    expect(kept({ ...withRecordKept(copy, true), ...pool })).toBe(true);
    // Once played, an aspect changed in place keeps what the deck had.
    expect(kept({ ...copy, ...pool }, true)).toBe(true);
  });
  test("an answer to start fresh outlives an aspect change and back", () => {
    const fresh = withRecordKept(copy, false);
    const away = settleLineage({ ...fresh, aspects: ["pool" as never] }, false);
    expect(kept({ ...away, aspects: copy.aspects })).toBe(false);
  });
});

describe("which games carry on", () => {
  const b = duplicateDeck(own("a"), "b", at(50));
  const into = (decks: readonly Deck[], raw: string, start: number, stored = {}, live = always("custom:a")) =>
    carriedInto(carriesOf(decks, stored, live), raw, raw, start);

  test("the parent's games started before the copy; its later ones are its alone", () => {
    expect([into([b], "custom:a", 49), into([b], "custom:a", 50)]).toEqual([["custom:b"], []]);
  });
  test("two copies of one deck both show them; a fresh start and a deck with no link show none", () => {
    const c = duplicateDeck(own("a"), "c", at(60));
    expect(into([b, c, withRecordKept(duplicateDeck(own("a"), "d", at(70)), false), own("e")], "custom:a", 10)).toEqual(
      ["custom:b", "custom:c"],
    );
  });
  test("a chain cuts each deck off where the next began, with the middle deck gone or not", () => {
    const c = duplicateDeck(b, "c", at(90));
    for (const live of [always("custom:a", "custom:b"), always()]) {
      expect(into([c], "custom:a", 49, {}, live)).toEqual(["custom:c"]);
      expect(into([c], "custom:a", 60, {}, live)).toEqual([]);
      expect(into([c], "custom:b", 60, {}, live)).toEqual(["custom:c"]);
    }
  });
  test("old games assigned to the parent come along, even once it is deleted", () => {
    const stored = { "loose:x:": { to: "custom:a", at: 1 }, "custom:a": { to: "custom:z", at: 2 } };
    expect(into([b], "loose:x:", 10, stored)).toEqual(["custom:b"]);
    expect(into([b], "loose:x:", 10, stored, always("custom:z"))).toEqual(["custom:b"]);
  });
  test("a game assigned to the copy itself is its own, never carried as well", () => {
    expect(carriedInto(carriesOf([b], {}, always("custom:b")), "custom:a", "custom:b", 10)).toEqual([]);
  });
});

describe("clocks that disagree", () => {
  test("a copy is dated after the games already here, unless a clock is more than a day out", () => {
    expect([copiedAt(100, null), copiedAt(100, 40), copiedAt(100, 160), copiedAt(100, 101 + DAY)]).toEqual([
      100, 100, 161, 100,
    ]);
    expect(lineageOf(redated(duplicateDeck(own("a"), "b", at(100)), 160))?.from[0]?.at).toBe(161);
  });
});

describe("where a deck with a link travels", () => {
  const long = (): Deck => {
    let deck = own("d0");
    for (let i = 1; i <= MAX_ANCESTORS + 3; i++) deck = duplicateDeck(deck, `d${i}`, at(i));
    return deck;
  };
  test("ten decks back is the most kept, far below sync's record limit", () => {
    const deck = long();
    expect(deck.lineage?.from).toHaveLength(MAX_ANCESTORS);
    // The Worker takes 512 KB a record (`sync-protocol.ts`).
    expect(new TextEncoder().encode(JSON.stringify(deck)).length).toBeLessThan(32 * 1024);
  });
  test("a full save file keeps it, and its parser asks nothing of it", async () => {
    const storage = { length: 0, key: () => null, getItem: () => null, setItem: () => {}, removeItem: () => {} };
    const [from, to] = [new IDBFactory(), new IDBFactory()];
    const deck = long();
    await new IdbDeckStorage(from).put(deck);
    const text = JSON.stringify(await exportSaveData({ indexedDB: from, localStorage: storage, now: () => 1 }));
    const parsed = parseSaveFile(text);
    if (!parsed.ok) throw new Error(parsed.error);
    await importSaveData(parsed.file, { indexedDB: to, localStorage: storage });
    expect(await new IdbDeckStorage(to).list()).toEqual([deck]);
  });
  test("sync hands the row over whole, and an older build's edit, which copies the deck it opened, keeps it", async () => {
    const storage = { length: 0, key: () => null, getItem: () => null, setItem: () => {}, removeItem: () => {} };
    const local = (indexedDB: IDBFactory) =>
      new IdbLocalSaveData({ indexedDB, localStorage: storage, openGameId: () => null, newId: () => "x" });
    const [from, to] = [new IDBFactory(), new IDBFactory()];
    const deck = long();
    await new IdbDeckStorage(from).put(deck);
    const records = await local(from).snapshot();
    await local(to).apply(
      records.map(({ key, value }) => ({ key, value: JSON.parse(JSON.stringify(value)) })) as never,
      [],
    );
    const [arrived] = await new IdbDeckStorage(to).list();
    expect(arrived).toEqual(deck);
    expect(touch(addCard(setName(arrived!, "Renamed"), cardId("01088")), at(99)).lineage).toEqual(deck.lineage);
  });
  test("a room and the decklist text never carry it", () => {
    const deck = duplicateDeck(own("a"), "b", at(50));
    expect(JSON.stringify(roomDeckOf(deck, "Hero", []))).not.toContain("lineage");
    const text = exportDecklistText(deck, CORE_CARDS);
    expect(JSON.stringify(parseDecklistText(text, CORE_CARDS))).not.toContain("lineage");
  });
});
