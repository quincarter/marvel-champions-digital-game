import { beforeEach, expect, test, vi } from "vitest";
import type { CardId, Deck, DeckId } from "@mc/content";
import type { BuilderHost } from "./builder-host.js";
import type { RecordFacts } from "./builder-state.js";
import { t } from "../../i18n/translate.js";

const put = vi.hoisted(() => vi.fn<(deck: Deck) => Promise<void>>(() => Promise.resolve()));
vi.mock("../../session.js", async (original) => ({
  ...(await original<typeof import("../../session.js")>()),
  deckStorage: () => ({ put }),
  appSession: () => ({ settings: { houseRulesDefault: [] } }),
}));
vi.mock("../../progression/deck-feats.js", () => ({ noteDeckFeat: () => false }));

const { goBack, saveDeck } = await import("./builder-flows.js");
const { keepRecordModel } = await import("./model-deck.js");
const { BuilderActions } = await import("./builder-actions.js");
const { BuilderState } = await import("./builder-state.js");
const { lineageOfCopy } = await import("../../view/deck-lineage.js");

const A = ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8"];
const deckOf = (id: string, cards: readonly string[], extra: Partial<Deck> = {}): Deck =>
  ({
    id: id as DeckId,
    name: id,
    identityCardId: "spidey" as CardId,
    aspects: ["justice"],
    cards: cards.map((cardId) => ({ cardId: cardId as CardId, quantity: 1 })),
    source: { kind: "userBuilt", createdAt: "" },
    ...extra,
  }) as Deck;
/** A copy with `changed` cards of its parent's swapped. */
const copyOf = (changed: number): Deck =>
  deckOf("copy", [...A.slice(changed), ...A.slice(0, changed).map((id) => `x${id}`)], {
    lineage: lineageOfCopy(deckOf("parent", A), 100),
  });
const FACTS: RecordFacts = { started: false, carried: 7, parentName: "Webs", parentNewestStart: null };

function hostOf(deck: Deck, facts: RecordFacts | null = FACTS) {
  const state = new BuilderState();
  state.deck = deck;
  state.recordFacts = facts;
  const readRecordFacts = vi.fn();
  const host = {
    state,
    readRecordFacts,
    resetPool: () => undefined,
    compose: () => undefined,
    overlayUp: () => false,
    setDeck: (next: Deck) => void (state.deck = next),
  } as unknown as BuilderHost;
  return { state, host, readRecordFacts };
}
beforeEach(() => put.mockClear());

test("a few changed cards keep the record, and the row says whose and how many", async () => {
  const { state, host } = hostOf(copyOf(5));
  expect(keepRecordModel(state, state.deck!)).toEqual({
    label: "Keep the record (7 games)",
    detail: "5 cards changed from Webs",
    keep: true,
  });
  await saveDeck(host);
  expect(put.mock.calls[0]![0].lineage!.keep).toBe(true);
});

test("more start it fresh, unless the player ticks the row", async () => {
  const { state, host } = hostOf(copyOf(6));
  expect(keepRecordModel(state, state.deck!)!.keep).toBe(false);
  new BuilderActions(host).handle({ type: "keep-record", keep: true });
  expect(keepRecordModel(state, state.deck!)!.keep).toBe(true);
  await saveDeck(host);
  expect(put.mock.calls[0]![0].lineage).toMatchObject({ keep: true, chosen: true });
});

test("once it was played, more changes leave the answer as it is", async () => {
  const { state, host } = hostOf(copyOf(8), { ...FACTS, started: true });
  state.savedDeck = copyOf(2);
  await saveDeck(host);
  expect(put.mock.calls[0]![0].lineage!.keep).toBe(true);
});

test("turning it off on a saved deck is an unsaved change", () => {
  const { state, host } = hostOf(copyOf(2));
  state.savedDeck = state.deck;
  state.identity = {} as never;
  expect(state.isDirty()).toBe(false);
  new BuilderActions(host).handle({ type: "keep-record", keep: false });
  expect(state.isDirty()).toBe(true);
});

test("giving the answer the count gives already is an unsaved change, and holds past later ones", async () => {
  const { state, host } = hostOf(copyOf(2));
  state.savedDeck = state.deck;
  state.identity = {} as never;
  const actions = new BuilderActions(host);
  actions.handle({ type: "keep-record", keep: false });
  actions.handle({ type: "keep-record", keep: true });
  expect(state.isDirty()).toBe(true);
  await saveDeck(host);
  expect(state.isDirty()).toBe(false);
  state.deck = { ...copyOf(8), lineage: state.savedDeck!.lineage! };
  await saveDeck(host);
  expect(put.mock.calls[1]![0].lineage!.keep).toBe(true);
});

test("a Save pressed before the games are read waits for them", async () => {
  const { state, host } = hostOf(copyOf(8), null);
  state.recordFactsRead = Promise.resolve().then(() => void (state.recordFacts = { ...FACTS, parentNewestStart: 500 }));
  await saveDeck(host);
  expect(put.mock.calls[0]![0].lineage).toMatchObject({ keep: false, from: [{ at: 501 }] });
});

test("a Save waiting for the games holds Back, and takes the newest count of them", async () => {
  const { state, host } = hostOf(copyOf(8), null);
  const leave = vi.fn();
  Object.assign(host, { screen: { leave } });
  let older = (): void => undefined;
  state.recordFactsRead = new Promise((resolve) => (older = resolve));
  const saving = saveDeck(host);
  goBack(host);
  goBack(host);
  expect(leave).not.toHaveBeenCalled();
  // A newer read began, so the older one's answer was dropped: the Save waits for the newer.
  state.recordFactsRead = new Promise<void>((resolve) => setTimeout(resolve)).then(
    () => void (state.recordFacts = { ...FACTS, parentNewestStart: 500 }),
  );
  older();
  await saving;
  expect(put.mock.calls[0]![0].lineage).toMatchObject({ from: [{ at: 501 }] });
  goBack(host);
  expect(leave).toHaveBeenCalledOnce();
});

test("a Save storage refuses says so, and Save and Back work again", async () => {
  const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const { state, host } = hostOf(copyOf(2));
  const leave = vi.fn();
  Object.assign(host, { screen: { leave } });
  put.mockRejectedValueOnce(new Error("disk full"));
  await saveDeck(host);
  expect(state).toMatchObject({ busy: false, savedDeck: null, status: t("deckBuilder.saveFailed") });
  await saveDeck(host);
  expect(state.savedDeck).not.toBeNull();
  goBack(host);
  expect(leave).toHaveBeenCalledOnce();
  errors.mockRestore();
});

test("with no card changed the row says what it was copied from, or that the printing is another", () => {
  const detailOf = (deck: Deck) => keepRecordModel(hostOf(deck).state, deck)!.detail;
  expect(detailOf(copyOf(0))).toBe("Copied from Webs");
  const printed = { identityPrinting: "x.lost" as never };
  expect(detailOf({ ...copyOf(0), ...printed })).toBe("Another printing of the hero · Webs");
  expect(detailOf({ ...copyOf(1), ...printed })).toBe("1 card changed from Webs");
});

test("the row is there again after it was turned off on a played copy of another aspect", () => {
  const { state, host } = hostOf({ ...copyOf(2), aspects: ["aggression"] }, { ...FACTS, started: true });
  expect(keepRecordModel(state, state.deck!)!.keep).toBe(true);
  new BuilderActions(host).handle({ type: "keep-record", keep: false });
  expect(keepRecordModel(state, state.deck!)!.keep).toBe(false);
});

test("a new deck from a precon reads its facts as it begins, and follows the changes past its first Save", async () => {
  const { state, host, readRecordFacts } = hostOf(copyOf(2), { ...FACTS, started: true });
  const actions = new BuilderActions(host);
  actions.handle({ type: "pick-hero", id: "01001a" } as never);
  actions.handle({ type: "start", id: "core-spider-man-justice" } as never);
  expect(readRecordFacts).toHaveBeenCalledOnce();
  // The facts of whatever deck was there before are not this one's.
  expect(state.recordFacts).toBeNull();
  await saveDeck(host);
  expect(put.mock.calls[0]![0].lineage!.keep).toBe(true);
  // Saved, but never played: seven cards out later it is another deck, even with the games unread.
  state.deck = { ...state.deck!, cards: state.deck!.cards.slice(7) };
  await saveDeck(host);
  expect(put.mock.calls[1]![0].lineage!.keep).toBe(false);
});

test("no row without games to carry on, or on a deck that is no copy", () => {
  const { state } = hostOf(copyOf(1), { ...FACTS, carried: 0 });
  expect(keepRecordModel(state, state.deck!)).toBeNull();
  expect(keepRecordModel(hostOf(deckOf("d", A)).state, deckOf("d", A))).toBeNull();
});
