/**
 * Decks' storage writes when storage refuses: busy is cleared, the screen says so (translated), the list is left as it
 * was, nothing rejects, and a retry goes through. A refusal after the player left touches nothing of the page.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Deck, DeckId } from "@mc/content";
import { t } from "../../i18n/translate.js";
import { lineageOfCopy } from "../../view/deck-lineage.js";
import type { ScreenHost } from "../../services/screen-host.js";
import type { CommunityOffer } from "../../view/community-decks-model.js";
import type { DecksBook } from "./decks-book.js";
import type { DecksState } from "./decks-state.js";

type Call = { resolve: (value?: unknown) => void; reject: (error: unknown) => void };
const h = vi.hoisted(() => ({
  writes: [] as Call[],
  stored: [] as unknown[],
  lists: [] as Call[],
  manualList: false,
}));
const pending = (): Promise<void> => new Promise<void>((resolve, reject) => h.writes.push({ resolve, reject } as Call));
vi.mock("../../session.js", () => ({
  deckStorage: () => ({
    remove: pending,
    put: pending,
    list: () =>
      h.manualList
        ? new Promise((resolve, reject) => h.lists.push({ resolve, reject } as Call))
        : Promise.resolve([...h.stored]),
  }),
}));
vi.mock("../../view/deck-builder-model.js", () => ({
  duplicateDeck: (deck: Deck, id: string) => ({ ...deck, id, name: `${deck.name} (copy)` }),
}));
vi.mock("../../view/community-decks-model.js", () => ({
  addCommunityDeck: () => ({
    ...{ id: "community-copy", name: "Community", source: { kind: "imported" } },
    lineage: lineageOfCopy({ ...COMMUNITY, aspects: [], cards: [], identityCardId: "spidey" } as never, 10),
  }),
  communityCredit: () => "by someone",
}));

const COMMUNITY = { id: "community:7", name: "Community", source: { kind: "imported" } };
const { addCommunityCopy, deleteSavedDeck, duplicateSavedDeck } = await import("./decks-writes.js");

const deck = { id: "d1", name: "Mine", source: { kind: "userBuilt", createdAt: "" } } as unknown as Deck;
const offer = { entry: { name: "Community", url: "u" }, option: { deck: COMMUNITY } } as unknown as CommunityOffer;

function writer() {
  let alive = true;
  let draws = 0;
  const recount = vi.fn();
  const st = { savedDecks: [deck], status: null, busy: false, selectedDeckId: null } as unknown as DecksState;
  const book = { setList: vi.fn() } as unknown as DecksBook;
  const screen = { alive: () => alive } as unknown as ScreenHost;
  return {
    w: { st, book, screen, recount, rebuild: () => void draws++ },
    draws: () => draws,
    end: () => void (alive = false),
  };
}

describe("Decks writes when storage refuses", () => {
  let errors: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    h.writes.length = 0;
    h.lists.length = 0;
    h.manualList = false;
    h.stored = [deck];
    errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => errors.mockRestore());

  test("a refused delete says so and keeps the list; a retry deletes", async () => {
    const { w, draws } = writer();
    const failed = deleteSavedDeck(w, "d1" as DeckId);
    h.writes[0]!.reject(new Error("IndexedDB said no"));
    await expect(failed).resolves.toBeUndefined();
    expect(w.st.status).toEqual({ text: t("decks.deleteFailed"), tone: "error" });
    expect(w.st.savedDecks).toEqual([deck]);
    expect(draws()).toBe(1);
    expect(w.recount).not.toHaveBeenCalled();

    h.stored = [];
    const retry = deleteSavedDeck(w, "d1" as DeckId);
    expect(w.st.status).toBeNull();
    h.writes[1]!.resolve();
    await retry;
    expect(w.st.savedDecks).toEqual([]);
    expect(draws()).toBe(2);
    // The records follow the decks there are: a copy's row counts what it carries on at once (#1827).
    expect(w.recount).toHaveBeenCalledOnce();
  });

  test("a refused duplicate clears busy and says so; a retry saves and selects the copy", async () => {
    const { w } = writer();
    const failed = duplicateSavedDeck(w, deck);
    expect(w.st.busy).toBe(true);
    // A second press while the first is out does nothing.
    await duplicateSavedDeck(w, deck);
    expect(h.writes).toHaveLength(1);
    h.writes[0]!.reject(new Error("IndexedDB said no"));
    await failed;
    expect(w.st.busy).toBe(false);
    expect(w.st.status).toEqual({ text: t("decks.duplicateFailed"), tone: "error" });
    expect(w.st.selectedDeckId).toBeNull();

    h.stored = [deck, { id: "copy" }];
    const retry = duplicateSavedDeck(w, deck);
    h.writes[1]!.resolve();
    await retry;
    expect(w.st.busy).toBe(false);
    expect(w.st.selectedDeckId).not.toBeNull();
    expect(w.st.status?.tone).toBe("success");
    expect(w.st.savedDecks).toHaveLength(2);
  });

  test("a duplicate says whose record it keeps, when there is one, and is dated after its games (#1827)", async () => {
    const { w } = writer();
    const made = duplicateSavedDeck(w, deck);
    h.writes[0]!.resolve();
    await made;
    expect(w.st.status!.text).toBe('Duplicated as "Mine (copy)".');
    const record = {
      ...{ key: { kind: "custom", deckId: "d1" }, wins: 2, losses: 1, gamesPlayed: 4, newestStart: 50 },
      carried: { wins: 1, losses: 0, gamesPlayed: 1 },
    };
    w.st.history = { decks: [record] } as unknown as DecksState["history"];
    const kept = duplicateSavedDeck(w, deck);
    h.writes[1]!.resolve();
    await kept;
    expect(w.st.status!.text).toContain("keeps the record of Mine (4 games)");
  });

  test("a copy made while the games are counted waits for them, and a second press does nothing (#1827)", async () => {
    const { w, draws } = writer();
    let counted = (): void => undefined;
    Object.assign(w.st, { counting: true, counted: () => new Promise<void>((resolve) => (counted = resolve)) });
    h.manualList = true;
    const added = addCommunityCopy(w, offer);
    await duplicateSavedDeck(w, deck);
    expect([w.st.busy, draws(), h.writes.length]).toEqual([true, 1, 0]);
    w.st.history = {
      decks: [{ key: { kind: "custom", deckId: "community:7" }, newestStart: 50 }],
    } as unknown as DecksState["history"];
    counted();
    await vi.waitFor(() => expect(h.writes).toHaveLength(1));
    h.writes[0]!.resolve();
    await vi.waitFor(() => expect(h.lists).toHaveLength(1));
    h.lists[0]!.reject(new Error("read failed"));
    await added;
    expect(w.st.savedDecks.at(-1)!.lineage!.from[0]!.at).toBe(51);
    expect(w.st.busy).toBe(false);
  });

  test("a refused community add clears busy and says so; a retry adds it", async () => {
    const { w } = writer();
    const failed = addCommunityCopy(w, offer);
    h.writes[0]!.reject(new Error("IndexedDB said no"));
    await failed;
    expect(w.st.busy).toBe(false);
    expect(w.st.status).toEqual({ text: t("decks.addFailed"), tone: "error" });

    const retry = addCommunityCopy(w, offer);
    h.writes[1]!.resolve();
    await retry;
    expect(w.st.selectedDeckId).toBe("community-copy");
    expect(w.st.status?.tone).toBe("success");
    expect(w.book.setList).toHaveBeenCalledWith(null);
  });

  test("a community copy is dated after the games played with the offer itself (#1827)", async () => {
    const { w } = writer();
    w.st.history = {
      decks: [{ key: { kind: "custom", deckId: "community:7" }, newestStart: 50 }],
    } as unknown as DecksState["history"];
    h.manualList = true;
    const added = addCommunityCopy(w, offer);
    h.writes[0]!.resolve();
    await vi.waitFor(() => expect(h.lists).toHaveLength(1));
    h.lists[0]!.reject(new Error("read failed"));
    await added;
    expect(w.st.savedDecks.at(-1)!.lineage!.from[0]!.at).toBe(51);
  });

  test("a refusal after the player left clears busy but neither says nor redraws anything", async () => {
    const { w, draws, end } = writer();
    const failed = duplicateSavedDeck(w, deck);
    end();
    h.writes[0]!.reject(new Error("IndexedDB said no"));
    await failed;
    expect(w.st.busy).toBe(false);
    expect(w.st.status).toBeNull();
    expect(draws()).toBe(0);
  });

  test("a read-back that fails after a committed delete drops the deck locally", async () => {
    const { w } = writer();
    h.manualList = true;
    const gone = deleteSavedDeck(w, "d1" as DeckId);
    h.writes[0]!.resolve();
    await vi.waitFor(() => expect(h.lists).toHaveLength(1));
    h.lists[0]!.reject(new Error("read failed"));
    await gone;
    expect(w.st.savedDecks).toEqual([]);
  });

  test("a read-back that fails after a committed duplicate shows exactly one copy", async () => {
    const { w } = writer();
    h.manualList = true;
    const first = duplicateSavedDeck(w, deck);
    h.writes[0]!.resolve();
    await vi.waitFor(() => expect(h.lists).toHaveLength(1));
    h.lists[0]!.reject(new Error("read failed"));
    await first;
    expect(w.st.savedDecks.map((d) => d.id)).toEqual(["d1", w.st.selectedDeckId]);
    expect(w.st.busy).toBe(false);
  });

  test("writes and their read-backs run one after another, so the last write has the last word", async () => {
    const { w } = writer();
    h.manualList = true;
    const del1 = deleteSavedDeck(w, "d1" as DeckId);
    const dup = duplicateSavedDeck(w, deck);
    const del2 = deleteSavedDeck(w, "d1" as DeckId);
    expect(h.writes).toHaveLength(1);
    h.writes[0]!.resolve();
    await vi.waitFor(() => expect(h.lists).toHaveLength(1));
    // The second write waits for the first read-back.
    expect(h.writes).toHaveLength(1);
    h.lists[0]!.resolve([]);
    await del1;
    await vi.waitFor(() => expect(h.writes).toHaveLength(2));
    h.writes[1]!.resolve();
    await vi.waitFor(() => expect(h.lists).toHaveLength(2));
    h.lists[1]!.resolve([{ id: "copy" }]);
    await dup;
    await vi.waitFor(() => expect(h.writes).toHaveLength(3));
    h.writes[2]!.resolve();
    await vi.waitFor(() => expect(h.lists).toHaveLength(3));
    h.lists[2]!.resolve([{ id: "copy" }]);
    await del2;
    expect(w.st.savedDecks).toEqual([{ id: "copy" }]);
  });
});
