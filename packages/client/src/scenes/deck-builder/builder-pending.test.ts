import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Deck } from "@mc/content";
import { POOL_CARDS, POOL_VERSION } from "../../content/pool.js";
import { addCard, identityOptions, newDeck } from "../../view/deck-builder-model.js";
import type { PoolCancel } from "../../view/pool-channel.js";
import type { PoolTransport } from "../../view/pool-client.js";
import { readGames } from "../../view/pool-games.js";
import type { PoolAnswer, PoolArgs, PoolOpName } from "../../view/pool-protocol.js";
import { BuilderState } from "./builder-state.js";
import { legalityModel, saveModel } from "./model-deck.js";

interface Sent {
  readonly op: PoolOpName;
  readonly args: unknown;
  readonly done: (answer: never) => void;
  cancelled: boolean;
}
class ManualTransport implements PoolTransport {
  usesWorker = true;
  readonly sent: Sent[] = [];
  readonly #ids = new Map<unknown, number>();
  buildsDocuments = () => true;
  setPoolSpec(): void {}
  setBlob(_name: string, value: unknown): number {
    let id = this.#ids.get(value);
    if (!id) this.#ids.set(value, (id = this.#ids.size + 1));
    return id;
  }
  askPool<K extends PoolOpName>(
    op: K,
    args: PoolArgs<K>,
    _local: () => PoolAnswer<K>,
    done: (answer: PoolAnswer<K>) => void,
  ): PoolCancel {
    const entry: Sent = { op, args, done: done as never, cancelled: false };
    this.sent.push(entry);
    return () => {
      entry.cancelled = true;
    };
  }
  of(op: PoolOpName): Sent[] {
    return this.sent.filter((s) => s.op === op);
  }
}

// The rule settings come from the app session, which would start the engine worker: a plain stand-in is enough here.
vi.mock("../../session.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../session.js")>()),
  appSession: () => ({ settings: { deckSignatureCards: "free", deckCopyLimits: false } }),
}));

const hero = identityOptions(POOL_CARDS).find((c) => c.name === "Spider-Man")!;
const base = { ...newDeck(hero, POOL_CARDS, "d1", POOL_VERSION, "2026-01-01"), aspects: ["justice" as const] };
const anyCard = POOL_CARDS.find((c) => c.type === "event" && "aspect" in c && c.aspect === "justice")!;

function open(): { state: BuilderState; transport: ManualTransport } {
  const state = new BuilderState();
  const transport = new ManualTransport();
  state.identity = hero;
  state.deck = base;
  state.poolClient = state.makeClient(transport);
  return { state, transport };
}
const legal = { validation: { ok: true }, stats: { countedCards: 40, totalCards: 40, costCurve: [] } };
const illegal = {
  validation: { ok: false, problems: [{ message: "Too few." }] },
  stats: { countedCards: 12, totalCards: 12, costCurve: [] },
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("the deck's verdict is its own question, whatever the search is doing", () => {
  test("editing the deck while a search is pending still asks for the new deck, and says Checking until it is answered", () => {
    const { state, transport } = open();
    state.poolSearch = { pending: true, ranking: null, filterFor: (f: unknown) => f } as never;
    state.readDeckState(base);
    transport.of("deckState")[0]!.done(legal as never);
    state.readDeckState(base);
    expect(legalityModel(state).ok).toBe(true);
    const edited = addCard(base, anyCard.id);
    state.readDeckState(edited);
    // The search has not answered, yet the edited deck was asked about.
    expect(state.browsable(edited, hero)).toEqual([]);
    expect(transport.of("deckState")).toHaveLength(2);
    expect(transport.of("builder")).toHaveLength(0);
    // Never legal for the edited deck; quiet at first, "Checking" once the grace has passed.
    expect(legalityModel(state).ok).toBe(false);
    vi.advanceTimersByTime(300);
    const line = legalityModel(state);
    expect(line.ok).toBe(false);
    expect(line.text).toBe("Checking this deck…");
  });

  test("legal to illegal: the old legal verdict is never shown for the new deck", () => {
    const { state, transport } = open();
    state.readDeckState(base);
    transport.of("deckState")[0]!.done(legal as never);
    const edited = addCard(base, anyCard.id);
    state.readDeckState(edited);
    expect(legalityModel(state).ok).toBe(false);
    vi.advanceTimersByTime(300);
    const checking = legalityModel(state);
    expect(checking.ok).toBe(false);
    expect(checking.text).toContain("Checking");
    transport.of("deckState")[1]!.done(illegal as never);
    state.readDeckState(edited);
    const verdict = legalityModel(state);
    expect(verdict.ok).toBe(false);
    expect(verdict.text).toContain("Too few.");
  });

  test("another hero's card pool is not listed while this one's is on its way", () => {
    const { state, transport } = open();
    state.browsable(base, hero);
    transport.of("builder")[0]!.done({ ids: [anyCard.id as string], outside: [] } as never);
    expect(state.browsable(base, hero).map((c) => c.id)).toEqual([anyCard.id]);
    const other = identityOptions(POOL_CARDS).find((c) => c.name !== "Spider-Man")!;
    expect(state.browsable({ ...base, identityCardId: other.id }, other)).toEqual([]);
    expect(state.listLoading).toBe(true);
    // The same hero re-sorting keeps its list while the new order is out.
    state.sort = { primary: "name", secondary: null };
    expect(state.browsable(base, hero).map((c) => c.id)).toEqual([anyCard.id]);
  });
});

describe("filter choices are answered in turn, against the state they were pressed in", () => {
  test("rapid presses are worked out one after another, each against the filter as it stands", () => {
    const { state, transport } = open();
    const applied: string[] = [];
    state.withChoices(base, () => applied.push("first"));
    state.withChoices(base, () => applied.push("second"));
    expect(transport.of("choices")).toHaveLength(1);
    state.filter = { ...state.filter };
    // The first answer is for a filter that has since changed: asked again, not applied.
    transport.of("choices")[0]!.done({ traits: [], packs: [], cycles: [] } as never);
    expect(applied).toEqual([]);
    expect(transport.of("choices")).toHaveLength(2);
    transport.of("choices")[1]!.done({ traits: [], packs: [], cycles: [] } as never);
    expect(applied).toEqual(["first"]);
    transport.of("choices")[2]!.done({ traits: [], packs: [], cycles: [] } as never);
    expect(applied).toEqual(["first", "second"]);
  });

  test("an answer that arrives after the aspects changed is dropped, and so is what waited behind it", () => {
    const { state, transport } = open();
    const applied = vi.fn();
    state.withChoices(base, applied);
    state.withChoices(base, applied);
    state.deck = { ...base, aspects: ["aggression"] };
    transport.of("choices")[0]!.done({ traits: [], packs: [], cycles: [] } as never);
    expect(applied).not.toHaveBeenCalled();
    expect(transport.of("choices")).toHaveLength(1);
  });
});

describe("recommendations are about a source and a villain", () => {
  const insights = { heroes: {}, decks: {}, villains: {} };
  const global = { heroes: {}, decks: {}, villains: { Rhino: { wins: 1, losses: 0 } } } as never;
  const read = (
    client: ReturnType<BuilderState["client"]>,
    villain: string | null,
    theirs: unknown,
    deck: Deck = base,
  ) =>
    readGames(client, {
      slot: "games",
      insights,
      identityId: hero.id as string,
      deck,
      villain,
      global: theirs as never,
      listed: false,
      byDeck: false,
    });

  test("Yours to Everyone never shows personal recommendations, and a deck edit keeps them only with the buttons shut", () => {
    const { state, transport } = open();
    const client = state.client();
    read(client, "Rhino", null);
    transport.of("games")[0]!.done({ view: { cut: [] }, against: null, listed: null } as never);
    expect(read(client, "Rhino", null).fresh).toBe(true);
    // Switching the source is a new context: nothing of Yours is returned.
    const everyone = read(client, "Rhino", global);
    expect(everyone.value).toBeNull();
    // Another villain, same source: also invalidated.
    expect(read(client, "Klaw", null).value).toBeNull();
    // Back to Yours/Rhino: the held answer is fresh again (A, B, A).
    expect(read(client, "Rhino", null).fresh).toBe(true);
    // A deck edit: same context, retained, not fresh (the builder shuts the buttons on `fresh`).
    const edited = read(client, "Rhino", null, addCard(base, anyCard.id));
    expect(edited.value).not.toBeNull();
    expect(edited.fresh).toBe(false);
  });
});

describe("the legality line after an edit", () => {
  const settle = (state: BuilderState, transport: ManualTransport, deck: Deck): void => {
    state.readDeckState(deck);
    transport
      .of("deckState")
      .at(-1)!
      .done(legal as never);
    state.readDeckState(deck);
  };

  test("a fast answer never shows Checking: the last words stay, dimmed and neutral, then the new verdict", () => {
    const { state, transport } = open();
    const shown: string[] = [];
    const seen = (): void => void shown.push(legalityModel(state).text);
    settle(state, transport, base);
    seen();
    const edited = addCard(base, anyCard.id);
    state.readDeckState(edited);
    const quiet = legalityModel(state);
    shown.push(quiet.text);
    expect(quiet.neutral).toBe(true);
    expect(quiet.ok).toBe(false);
    expect(quiet.text).toBe(shown[0]);
    expect(saveModel(state, false).save.disabled).toBe(true);
    vi.advanceTimersByTime(100);
    transport
      .of("deckState")
      .at(-1)!
      .done(legal as never);
    state.readDeckState(edited);
    const now = legalityModel(state);
    shown.push(now.text);
    expect(now.neutral).toBeUndefined();
    expect(now.ok).toBe(true);
    expect(saveModel(state, false).save.disabled).toBeNull();
    // The grace timer is gone: nothing redraws later and Checking was never on the line.
    const redraw = vi.fn();
    state.onAnswer = redraw;
    vi.advanceTimersByTime(1000);
    expect(redraw).not.toHaveBeenCalled();
    expect(shown.some((text) => text.includes("Checking"))).toBe(false);
  });

  test("a slow answer says Checking once the grace has passed, and the page is drawn again to say so", () => {
    const { state, transport } = open();
    settle(state, transport, base);
    const redraw = vi.fn();
    state.onAnswer = redraw;
    const edited = addCard(base, anyCard.id);
    state.readDeckState(edited);
    expect(legalityModel(state).neutral).toBe(true);
    vi.advanceTimersByTime(249);
    expect(redraw).not.toHaveBeenCalled();
    expect(legalityModel(state).neutral).toBe(true);
    vi.advanceTimersByTime(2);
    expect(redraw).toHaveBeenCalledTimes(1);
    const slow = legalityModel(state);
    expect(slow.text).toBe("Checking this deck…");
    expect(slow.neutral).toBeUndefined();
    expect(slow.ok).toBe(false);
    expect(saveModel(state, false).save.disabled).toBe(true);
  });
});
