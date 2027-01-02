/**
 * A campaign game names the deck each seat plays, as an ordinary game does (issue #1655), so it counts in that deck's
 * stats: the deck the run was signed with, kept through an edit, replaced by a loaded deck (a hero switch: `hero-switch.test.ts`).
 */
import { describe, expect, test } from "vitest";
import { campaignDefinitionOf, type CorePlayer } from "@mc/cards";
import { deckId, type Deck } from "@mc/content";
import { withRemovedCardsOutOfDecks, type CampaignChoiceAnswer } from "@mc/engine";
import { POOL_CARDS, POOL_DEPS, POOL_VERSION } from "../content/pool.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../engine/campaign-storage.js";
import { projectedCampaignRecord } from "../live/campaign-room.js";
import type { ListedCards } from "../view/deck-lineage.js";
import { preconDecks } from "../view/deck-list-model.js";
import { filedListsOf } from "../view/deck-versions.js";
import { applyDeckSwaps, replacedIn } from "../view/name-conflicts.js";
import { CampaignService } from "./campaign-service.js";
import { seatDeckSourceOf, withSeatDeckSource } from "./seat-deck-source.js";

const POOL = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));
const precon = (id: string): Deck => preconDecks(POOL_VERSION).find((deck) => (deck.id as string).includes(id))!;
const hawkeye: Deck = {
  ...precon("hawkeye"),
  id: deckId("deck-1"),
  name: "Quiver",
  source: { kind: "userBuilt", createdAt: "2026-12-01T00:00:00.000Z" },
};
const spiderWoman = precon("spider-woman");
const starterId = (deck: Deck): string => (deck.source.kind === "precon" ? (deck.source.starterDeckId as string) : "");

const service = (names?: ReadonlyMap<string, string>): CampaignService =>
  new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: POOL },
    engineDeps: POOL_DEPS,
    now: () => 1_000,
    newId: () => "run-1",
    deckName: async (id) => {
      if (!names) throw new Error("storage is blocked");
      return names.get(id);
    },
    isPrecon: (id) => id === starterId(spiderWoman),
  });

const signed = (campaigns: CampaignService): Promise<CampaignRecord> =>
  campaigns.start({
    campaignId: "trors",
    seats: [hawkeye, spiderWoman].map((deck) => ({ identityCardId: deck.identityCardId, deck })),
    poolVersion: POOL_VERSION,
    seed: 7,
  });

/** The next issue's seats. */
async function dealt(
  campaigns: CampaignService,
  record: CampaignRecord,
  mine?: (seatNumber: number) => boolean,
): Promise<readonly CorePlayer[]> {
  const answers: CampaignChoiceAnswer[] = [];
  for (let guard = 0; guard < 48; guard++) {
    const result = await campaigns.compose(record, answers);
    if (result.kind === "done") return campaigns.launchConfig(result.record, mine).players;
    const { choice } = result;
    answers.push({
      instructionId: choice.instructionId,
      slot: choice.slot,
      seatNumber: choice.seatNumber,
      picked: choice.options.slice(0, choice.count),
    });
  }
  throw new Error("the issue never composed");
}

/** The decks they name. */
const played = async (...args: Parameters<typeof dealt>): Promise<(string | undefined)[][]> =>
  (await dealt(...args)).map((player) =>
    "starterDeckId" in player ? [] : [player.deckId, player.deckName].filter((part) => part !== undefined),
  );

describe("the deck a campaign seat plays", () => {
  test("a saved deck goes by its id and name, a precon by its starter deck id", async () => {
    expect(campaignDefinitionOf("trors")).toBeDefined();
    const campaigns = service();
    expect(await played(campaigns, await signed(campaigns))).toEqual([["deck-1", "Quiver"], [starterId(spiderWoman)]]);
  });

  test("an edit between games is still that deck; a deck loaded over it is the loaded one", async () => {
    const campaigns = service();
    const edited = await campaigns.setSeatDeck(await signed(campaigns), 1, { ...hawkeye, aspects: ["justice"] });
    expect(edited.seatDecks?.["1"]).toEqual({ deckId: "deck-1", deckName: "Quiver", printing: null });
    const other = { ...hawkeye, id: deckId("deck-2"), name: "Trick shots" };
    const loaded = await campaigns.setSeatDeck(edited, 1, other, [], undefined, seatDeckSourceOf(other));
    expect(await played(campaigns, loaded)).toEqual([["deck-2", "Trick shots"], [starterId(spiderWoman)]]);
    expect((await campaigns.load(loaded.id))?.seatDecks).toEqual(loaded.seatDecks);
  });

  test("a deck loaded over the seat's says its own printing, or that it has none, where the seat plays another", async () => {
    const campaigns = service();
    const run = await signed(campaigns);
    const printed = { ...hawkeye, id: deckId("deck-2"), identityPrinting: "x.lost" as never };
    const ownOf = async (record: CampaignRecord) => {
      const [seat] = await dealt(campaigns, record);
      return (seat as { ownPrinting?: string | null }).ownPrinting;
    };
    expect(await ownOf(run)).toBeUndefined();
    const load = (record: CampaignRecord, deck: Deck) =>
      campaigns.setSeatDeck(record, 1, deck, [], undefined, seatDeckSourceOf(deck));
    expect(await ownOf(await load(run, printed))).toBe("x.lost");
    // The seat of a run signed with that printing keeps it.
    const seats = run.seats.map((seat, at) => (at === 0 ? { ...seat, identityPrinting: "x.lost" as never } : seat));
    const signedPrinted = await campaigns.storage.put({ ...run, seats });
    expect(await ownOf(await load(signedPrinted, printed))).toBeUndefined();
    expect(await ownOf(await load(signedPrinted, hawkeye))).toBeNull();
  });

  test("a run from before decks were recorded plays with none named", async () => {
    const campaigns = service();
    const { seatDecks: _none, ...old } = await signed(campaigns);
    expect(await played(campaigns, await campaigns.storage.put(old))).toEqual([[], []]);
  });

  test("a community deck signed for a seat goes by its published name, for whoever plays it", async () => {
    const campaigns = service();
    const deck = { ...hawkeye, id: deckId("community:7"), name: "Tested" };
    const run = withSeatDeckSource(await signed(campaigns), 1, seatDeckSourceOf(deck));
    expect((await played(campaigns, run, () => false))[0]).toEqual(["community:7", "Tested"]);
  });

  test("null forgets a seat's deck, undefined leaves it", async () => {
    const record = await signed(service());
    expect(withSeatDeckSource(record, 1, undefined)).toBe(record);
    const one = withSeatDeckSource(record, 1, null);
    expect(Object.keys(one.seatDecks ?? {})).toEqual(["2"]);
    expect("seatDecks" in withSeatDeckSource(one, 2, null)).toBe(false);
  });

  test("a deck renamed during the run goes by its new name in the next game, and a deleted one by its last", async () => {
    const names = new Map([["deck-1", "Arrow"]]);
    const campaigns = service(names);
    const { id } = await signed(campaigns);
    expect((await played(campaigns, (await campaigns.load(id))!))[0]).toEqual(["deck-1", "Arrow"]);
    names.clear();
    expect((await campaigns.load(id))?.seatDecks?.["1"]?.deckName).toBe("Arrow");
  });

  test("another player's seat takes a precon or the id of a deck they sent, never the host's own deck", async () => {
    const campaigns = service();
    const run = await signed(campaigns);
    const hosted = (record: CampaignRecord) => played(campaigns, record, (seatNumber) => seatNumber === 2);
    expect(await hosted(run)).toEqual([[], [starterId(spiderWoman)]]);
    const sent = withSeatDeckSource(run, 1, { deckId: "deck-9" });
    expect(await hosted(sent)).toEqual([["deck-9"], [starterId(spiderWoman)]]);
    // They leave and the host plays both heroes: their deck is not the host's to count.
    expect(await played(campaigns, sent)).toEqual([[], [starterId(spiderWoman)]]);
  });

  test("a precon and a community deck count for whoever plays them, named by a guest or not, packs gone or not", async () => {
    const campaigns = service();
    const run = await signed(campaigns);
    const edited = await campaigns.setSeatDeck(run, 1, hawkeye, [], undefined, { deckId: "community:7" });
    const both = await campaigns.setSeatDeck(edited, 2, spiderWoman, [], undefined, { deckId: starterId(spiderWoman) });
    expect(both.seatDecks?.["2"]).toEqual({ deckId: starterId(spiderWoman), shared: true });
    // A service that knows no precon: the hero's pack was removed, and the run plays on.
    const bare = new CampaignService({
      storage: campaigns.storage,
      campaignDeps: { pool: POOL },
      engineDeps: POOL_DEPS,
    });
    for (const mine of [undefined, () => false])
      expect(await played(bare, both, mine)).toEqual([["community:7"], [starterId(spiderWoman)]]);
  });

  test("a copy of the run goes without names, and each player's own device knows their deck in it by its id", async () => {
    const signer = service(new Map([["deck-1", "Quiver"]]));
    const copy = projectedCampaignRecord(await signed(signer));
    expect(copy.seatDecks).toEqual({
      "1": { deckId: "deck-1", printing: null },
      "2": { deckId: starterId(spiderWoman), shared: true },
    });
    // Another player hosts it from here: the signer's seat still carries their deck's id, and it is never the new host's.
    const next = service(new Map());
    const taken = (await next.load((await next.storage.put(copy)).id))!;
    expect(await played(next, taken, (seatNumber) => seatNumber === 2)).toEqual([["deck-1"], [starterId(spiderWoman)]]);
    expect(await played(next, taken)).toEqual([[], [starterId(spiderWoman)]]);
    // The signer hosts it again.
    const back = (await signer.load((await signer.storage.put(copy)).id))!;
    expect(await played(signer, back)).toEqual([["deck-1", "Quiver"], [starterId(spiderWoman)]]);
  });
});

describe("a card replaced as the run is signed (#1827)", () => {
  const cardsOf = (deck: Deck): string[] =>
    deck.cards.flatMap(({ cardId, quantity }) => Array<string>(quantity).fill(cardId as string));
  const out = hawkeye.cards.find(({ quantity }) => quantity > 1)!;
  const kept = hawkeye.cards.find(({ cardId }) => cardId !== out.cardId)!;
  /** Replaced by a card the deck holds already: only the copies that came in go back. */
  const swaps = [{ deckId: hawkeye.id as string, from: out.cardId as string, to: kept.cardId as string }];
  const swapped = applyDeckSwaps(hawkeye, swaps);
  const sign = (campaigns: CampaignService): Promise<CampaignRecord> =>
    campaigns.start({
      campaignId: "trors",
      seats: [hawkeye, spiderWoman].map((deck) => ({
        identityCardId: deck.identityCardId,
        deck: applyDeckSwaps(deck, swaps),
        replaced: replacedIn(deck, swaps),
      })),
      poolVersion: POOL_VERSION,
      seed: 7,
    });
  /** Seat one's list and the deck's own, as the next issue deals them. */
  const lists = async (campaigns: CampaignService, record: CampaignRecord) => {
    const [seat, other] = (await dealt(campaigns, record)) as Extract<CorePlayer, { deck: readonly string[] }>[];
    expect(other).not.toHaveProperty("ownList");
    return { deck: [...seat!.deck].sort(), own: seat!.ownList && [...seat!.ownList].sort() };
  };

  test("leaves the deck's own list on the run's games, edited since or not, until another deck is loaded", async () => {
    const campaigns = service();
    const run = await sign(campaigns);
    const first = await lists(campaigns, run);
    expect(first.deck).toEqual(cardsOf(swapped).sort());
    expect(first.own).toEqual(cardsOf(hawkeye).sort());
    const more = { ...swapped, cards: [...swapped.cards, { cardId: "01088" as never, quantity: 1 }] };
    const edited = await campaigns.setSeatDeck(run, 1, more);
    expect((await lists(campaigns, edited)).own).toEqual([...cardsOf(hawkeye), "01088"].sort());
    const loaded = await campaigns.setSeatDeck(edited, 1, hawkeye, [], undefined, seatDeckSourceOf(hawkeye));
    expect((await lists(campaigns, loaded)).own).toBeUndefined();
  });

  test("is the deck's own still once the campaign removed its replacement, which the stats then file it by", async () => {
    const campaigns = service();
    const run = await sign(campaigns);
    const gone = { ...run, removedFromCampaign: [{ cardId: kept.cardId }] };
    const { deck, own } = await lists(campaigns, await campaigns.storage.put(withRemovedCardsOutOfDecks(gone)));
    expect(deck).not.toContain(kept.cardId);
    expect(own).toEqual(
      cardsOf(hawkeye)
        .filter((id) => id !== kept.cardId)
        .sort(),
    );
    const cards = own!.map((id) => ({ cardId: id as never, quantity: 1 }));
    const game = { list: { cards }, removed: [kept.cardId as string] };
    expect(filedListsOf<ListedCards>([game], [hawkeye])).toEqual([hawkeye]);
  });

  test("a copy the campaign gave of the card that came in stays", async () => {
    const campaigns = service();
    const run = await sign(campaigns);
    // The player took every copy out again, and the campaign gave one.
    const cards = swapped.cards.flatMap((line) => (line.cardId === kept.cardId ? [{ ...line, quantity: 1 }] : [line]));
    const grants = [{ cardId: kept.cardId, permanence: "campaign", grantedAtNodeId: "x" }];
    const seats = run.seats.map((seat, index) =>
      index === 0 ? { ...seat, deck: { ...seat.deck, cards }, grants } : seat,
    );
    const { deck, own } = await lists(campaigns, await campaigns.storage.put({ ...run, seats } as never));
    expect(deck).toContain(kept.cardId);
    expect(own).toBeUndefined();
  });
});
