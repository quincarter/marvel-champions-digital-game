/** The planned Cameo ally in the game (issue #1655), on a real game's own search. */
import { beforeAll, describe, expect, it, vi } from "vitest";
import { cardId, deckId, type Deck } from "@mc/content";
import type { PendingChoice, SealedGameState } from "@mc/engine";
import { CARDS_BY_ID, currentCardsById } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { CameoPlans } from "./cameo-plans.js";
import { cameoSeatDeckId, isCameoSearch, suggestedFirst } from "./cameo-suggestion.js";
import { collectionRows, type CollectionRow } from "./collection-search.js";
import { preconDecks } from "./deck-list-model.js";

const WONDER_MAN = "58001a";
const precon = preconDecks().find((deck) => deck.identityCardId === WONDER_MAN)!;
/** A legal Leadership Wonder Man deck with one Cameo: the identity's own cards, filled up with basic and Leadership. */
const deck: Deck = (() => {
  const all = [...currentCardsById().values()];
  const aspectOf = (card: (typeof all)[number]): string => ("aspect" in card ? String(card.aspect) : "");
  const own = precon.cards.filter((line) =>
    aspectOf(currentCardsById().get(line.cardId as string)!).startsWith("hero:"),
  );
  const lines = [...own, { cardId: cardId("58031"), quantity: 1 }];
  let count = lines.reduce((sum, line) => sum + line.quantity, 0);
  for (const card of all) {
    if (count >= 42) break;
    if (card.type !== "event" && card.type !== "upgrade" && card.type !== "resource") continue;
    if (aspectOf(card) !== "basic" || card.name === "Cameo" || "specificTo" in card) continue;
    if (card.type === "resource" || lines.some((line) => line.cardId === card.id)) continue;
    const quantity = Math.min(card.deckLimit, 42 - count);
    lines.push({ cardId: card.id, quantity });
    count += quantity;
  }
  return {
    ...precon,
    id: deckId("mine"),
    aspects: ["leadership"],
    source: { kind: "userBuilt", createdAt: "2026-12-23T00:00:00.000Z" },
    cards: lines,
  };
})();
const SEATS = [{ deckId: "mine" }];

let game: SealedGameState;
let choice: PendingChoice;
let rows: readonly CollectionRow[];

beforeAll(async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    seed: 1,
    players: [
      {
        identityCardId: WONDER_MAN,
        aspects: deck.aspects,
        deck: deck.cards.flatMap((line) => Array<string>(line.quantity).fill(line.cardId as string)),
        deckId: "mine",
      },
    ],
  } as never);
  if (!store.state.game) throw new Error(`did not start: ${store.state.error}`);
  for (let guard = 0; guard < 20 && store.state.game?.pendingChoice?.prompt.kind !== "searchCollection"; guard++) {
    const open = store.state.game!.pendingChoice;
    if (!open) throw new Error("the search never opened");
    await store.resolveChoice(open.options.slice(0, open.minSelections).map((option) => option.optionId));
  }
  game = store.state.game!;
  choice = game.pendingChoice!;
  rows = collectionRows(choice, (id) => CARDS_BY_ID.get(id))!;
}, 120_000);

const input = () => ({ game, choice, seats: SEATS, replay: false, elsewhere: false });

describe("which search takes a suggestion", () => {
  it("is Cameo's own, by the card asking", () => {
    expect(isCameoSearch(game, choice)).toBe(true);
    expect(cameoSeatDeckId(input())).toBe("mine");
  });

  it("is not another card's search with the same prompt (Reluctant Foe)", () => {
    const instances = Object.fromEntries(
      Object.entries(game.instances).map(([id, instance]) => [
        id,
        instance.cardId === "58031" ? { ...instance, cardId: cardId("50171") } : instance,
      ]),
    );
    const other = { ...game, instances } as SealedGameState;
    expect(isCameoSearch(other, choice)).toBe(false);
    expect(cameoSeatDeckId({ ...input(), game: other })).toBeNull();
  });

  it("gives none in a replay, for another player's seat, or to a seat with no saved deck", () => {
    expect(cameoSeatDeckId({ ...input(), replay: true })).toBeNull();
    expect(cameoSeatDeckId({ ...input(), elsewhere: true })).toBeNull();
    expect(cameoSeatDeckId({ ...input(), seats: [{}] })).toBeNull();
  });
});

describe("the suggested ally's order", () => {
  it("comes first and marked, the rest in the engine's order", () => {
    const planned = rows[5]!;
    const ordered = suggestedFirst(rows, planned.cardId);
    expect(ordered[0]).toEqual({ ...planned, suggested: true });
    expect(ordered.slice(1)).toEqual(rows.filter((row) => row !== planned));
    expect(ordered.filter((row) => row.suggested)).toHaveLength(1);
  });

  it("leaves the rows alone with no plan, or an ally the engine does not offer", () => {
    expect(suggestedFirst(rows, null)).toBe(rows);
    expect(suggestedFirst(rows, "no-such-card")).toBe(rows);
  });
});

describe("reading the plans from saved decks", () => {
  const read = async (saved: Deck | null | Error): Promise<{ plans: CameoPlans; arrived: () => number }> => {
    const arrived = vi.fn();
    const plans = new CameoPlans({
      read: async () => {
        if (saved instanceof Error) throw saved;
        return saved;
      },
      cardsById: currentCardsById,
      arrived,
    });
    plans.load(SEATS);
    await new Promise((resolve) => setTimeout(resolve, 0));
    return { plans, arrived: () => arrived.mock.calls.length };
  };

  it("has the ally once the deck is read", async () => {
    const { plans, arrived } = await read({ ...deck, cameoAlly: cardId("01002") });
    expect(plans.allyFor("mine")).toBe("01002");
    expect(arrived()).toBe(1);
  });

  it("has none for a missing deck, a failed read, no plan or a precon", async () => {
    for (const saved of [
      null,
      new Error("no storage"),
      deck,
      { ...precon, id: deckId("mine"), cameoAlly: cardId("01002") },
    ]) {
      const { plans, arrived } = await read(saved);
      expect(plans.allyFor("mine")).toBeNull();
      expect(arrived()).toBe(0);
    }
  });
});
