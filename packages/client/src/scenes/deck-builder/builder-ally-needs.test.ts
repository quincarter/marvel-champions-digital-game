/** The builder's deck lines and legality lines say what an ally looks for and the deck lacks (#1827, #1664). */
import { describe, expect, test, vi } from "vitest";
import { cardId, type Deck } from "@mc/content";
import { POOL_CARDS, POOL_VERSION } from "../../content/pool.js";
import { identityOptions, newDeck } from "../../view/deck-builder-model.js";
import type { PoolCancel } from "../../view/pool-channel.js";
import type { PoolTransport } from "../../view/pool-client.js";
import type { PoolAnswer, PoolArgs, PoolOpName } from "../../view/pool-protocol.js";
import { BuilderState } from "./builder-state.js";
import { deckListModel, legalityModel } from "./model-deck.js";

class ManualTransport implements PoolTransport {
  usesWorker = true;
  readonly done: ((answer: never) => void)[] = [];
  buildsDocuments = () => true;
  setPoolSpec(): void {}
  setBlob(): number {
    return 1;
  }
  askPool<K extends PoolOpName>(
    _op: K,
    _args: PoolArgs<K>,
    _local: () => PoolAnswer<K>,
    done: (answer: PoolAnswer<K>) => void,
  ): PoolCancel {
    this.done.push(done as never);
    return () => {};
  }
}

vi.mock("../../session.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../session.js")>()),
  appSession: () => ({ settings: { deckSignatureCards: "free", deckCopyLimits: false } }),
}));

const builderWith = (heroName: string, allies: readonly string[]): { state: BuilderState; deck: Deck } => {
  const hero = identityOptions(POOL_CARDS).find((c) => c.name === heroName)!;
  const state = new BuilderState();
  state.identity = hero;
  state.poolClient = state.makeClient(new ManualTransport());
  const empty = newDeck(hero, POOL_CARDS, "d", POOL_VERSION, "2027-01-01");
  const deck = { ...empty, cards: [...empty.cards, ...allies.map((id) => ({ cardId: cardId(id), quantity: 1 }))] };
  state.deck = deck;
  return { state, deck };
};

const needOf = (state: BuilderState, deck: Deck, id: string): string | null | undefined =>
  deckListModel(state, deck, false)
    .groups.flatMap((group) => group.lines)
    .find((line) => line.cardId === id)!.need;

describe("an ally the deck cannot fully use", () => {
  test("is marked on its line and said with the deck's verdict, without making the deck illegal", () => {
    const { state, deck } = builderWith("Nebula", ["43003"]);
    expect(needOf(state, deck, "43003")).toBe("Not in this deck: X-23");
    const legality = legalityModel(state);
    expect(legality.warnings).toEqual([
      "Honey Badger looks for X-23, who isn't in this deck. That part of the card works only if X-23 is at the table.",
    ]);
    // A note only: nothing about it reads as a problem with the deck.
    expect(legality.text).not.toContain("X-23");
  });

  test("is not mentioned in its own hero's deck", () => {
    const { state, deck } = builderWith("X-23", ["43003"]);
    expect(needOf(state, deck, "43003")).toBeNull();
    expect(legalityModel(state).warnings).toBeUndefined();
  });
});
