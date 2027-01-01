import { afterEach, describe, expect, it } from "vitest";
import type { PackLeases } from "../../../art/pack-art.js";
import { POOL_CARDS } from "../../../content/pool.js";
import { useEnglish, useSpanish } from "../../../i18n/test-language.js";
import { pendingDeckOption, preconDecks, type DeckOption } from "../../../view/deck-list-model.js";
import type { SeatInsights } from "../../../view/seat-recommendations.js";
import { initialSetupDraft, type SetupDraft } from "../../../view/setup-draft.js";
import { detailModelOf, seatModelsOf, summaryModelOf } from "../seats-table-model.js";

const leases = { image: () => null } as unknown as PackLeases;

const precon = preconDecks().find((deck) => (deck.id as string).includes("core-spider-man"))!;
const own = (name: string): DeckOption =>
  pendingDeckOption({ ...precon, name, source: { kind: "userBuilt" } } as typeof precon, POOL_CARDS);

const draftFor = (option: DeckOption): SetupDraft => ({
  ...initialSetupDraft({ scenarioId: "rhino", seatDeckId: null, seed: 1 }),
  seats: [option.deck.id as string],
  activeSeatIndex: 0,
});

const named = (option: DeckOption): (string | null | undefined)[] => [
  seatModelsOf(draftFor(option), [option], leases, 200)[0]!.deck,
  summaryModelOf(draftFor(option), option, false).deck,
];

afterEach(() => useEnglish());

describe("the seated deck's name (#1827)", () => {
  it("is a precon's product, its hero being named already, in the player's language", () => {
    const option = pendingDeckOption(precon, POOL_CARDS);
    expect(named(option)).toEqual(["Core Set starter deck", "Core Set starter deck"]);
    useSpanish();
    expect(named(option)).toEqual(["Mazo inicial de la Caja básica", "Mazo inicial de la Caja básica"]);
  });

  it("is the starter deck of a hero whose precon is titled by aspect, and a pack's own wording whole", () => {
    const domino = preconDecks().find((deck) => deck.name.startsWith("Domino / "))!;
    expect(named(pendingDeckOption(domino, POOL_CARDS))).toEqual(["Starter deck", "Starter deck"]);
    const spdr = preconDecks().find((deck) => deck.name.startsWith("SP//dr"))!;
    expect(named(pendingDeckOption(spdr, POOL_CARDS))[0]).toBe("Hero Pack starter deck");
    const worded = pendingDeckOption({ ...precon, name: "Web Warriors — Aggro" } as typeof precon, POOL_CARDS);
    expect(named(worded)[0]).toBe("Web Warriors — Aggro");
    useSpanish();
    expect(named(pendingDeckOption(domino, POOL_CARDS))[0]).toBe("Mazo inicial");
  });

  it("is a player's own name for their deck, dashes and all", () => {
    expect(named(own("Web — Warriors"))).toEqual(["Web — Warriors", "Web — Warriors"]);
  });

  it("is left out when it only repeats the hero", () => {
    expect(named(own("spider-man"))).toEqual([null, null]);
  });

  it("keeps the casing a player gave their deck", () => {
    expect(named(own("iDeck"))).toEqual(["iDeck", "iDeck"]);
  });

  it("is on the detail panel's hero too", () => {
    const option = own("Web Warriors");
    const insights = { pairs: [], analysis: new Map() } as unknown as SeatInsights;
    expect(detailModelOf(draftFor(option), [option], insights, null).hero!.deck).toBe("Web Warriors");
  });

  it("is absent on an empty seat", () => {
    const option = own("Web Warriors");
    expect(seatModelsOf(draftFor(option), [option], leases, 200)[1]!.deck).toBeNull();
  });
});
