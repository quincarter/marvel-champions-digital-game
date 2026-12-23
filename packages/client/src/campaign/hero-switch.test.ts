/**
 * A seat takes a hero switch a campaign offered (`CampaignOp offerHeroSwitch`, issue #1197): the service swaps the
 * seat's identity and deck, clears the old hero's fields, keeps the rewards the offer's `keepGrants` allows and writes the offer's record.
 */
import { expect, test } from "vitest";
import type { CampaignDefinition } from "@mc/engine";
import { POOL_CARDS, POOL_DEPS, POOL_VERSION } from "../content/pool.js";
import { MemoryCampaignStorage } from "../engine/campaign-storage.js";
import { preconDecks } from "../view/deck-list-model.js";
import { heroSwitchOfferOf } from "./hero-switch.js";
import { CampaignService } from "./campaign-service.js";
import { openRunPacksNow } from "./run-packs.js";

const CAMPAIGN = "switch-test";
const cite = "test p. 1";
const definition = {
  campaignId: CAMPAIGN,
  version: "1",
  logFields: [{ id: "hp", label: "HP", scope: "perSeat", type: { kind: "number", min: 0 }, citation: cite }],
  graph: {
    kind: "linear",
    nodes: [{ id: "one", label: "One", scenario: { kind: "fixed", scenarioId: "rhino" }, setup: [], victory: [] }],
  },
  loss: { retry: "free", retryBaseline: "nodeStart", citation: cite },
} as unknown as CampaignDefinition;

const service = () =>
  new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: POOL_CARDS as never },
    engineDeps: POOL_DEPS,
    definitionOf: (id) => (id === CAMPAIGN ? definition : undefined),
    contentOf: (id) =>
      id === CAMPAIGN
        ? ({ id: CAMPAIGN, name: "Switch test", scenarioIds: ["rhino"], campaignSetIds: [] } as never)
        : undefined,
  });

test("a seat switches hero for the rest of the campaign, with a new deck and the offer's record", async () => {
  const svc = service();
  const decks = preconDecks(POOL_VERSION);
  const spider = decks.find((deck) => (deck.identityCardId as string) === "01001a")!;
  const marvel = decks.find((deck) => (deck.identityCardId as string) === "01010a")!;
  const signed = await svc.start({
    campaignId: CAMPAIGN,
    seats: [{ identityCardId: spider.identityCardId, deck: spider }],
    poolVersion: POOL_VERSION,
    seed: 3,
  });
  await expect(svc.switchSeatHero(signed, 1, marvel)).rejects.toThrow(/no open offer/);

  const offered = await svc.storage.put({
    ...signed,
    seats: signed.seats.map((seat) => ({
      ...seat,
      heroSwitchOffers: [{ identityCardId: marvel.identityCardId, record: [{ field: "hp", value: 11 }] }],
    })),
  });
  expect(heroSwitchOfferOf({ record: offered } as never, 1)?.identityCardId).toBe("01010a");
  const switched = await svc.switchSeatHero(offered, 1, marvel);
  const [seat] = switched.seats;
  expect(seat).toMatchObject({ identityCardId: "01010a", grants: [], fields: { hp: { kind: "number", value: 11 } } });
  expect(seat!.deck.identityCardId).toBe("01010a");
  expect(seat!.heroSwitchOffers).toBeUndefined();
  // The old hero's deck is not the new hero's (issue #1655): none, or the one the switch was made with.
  expect(signed.seatDecks?.["1"]).toBeDefined();
  expect(switched.seatDecks).toBeUndefined();
  // Stored, and nothing left to take.
  const stored = await svc.load(signed.id);
  expect(stored?.seats[0]?.identityCardId).toBe("01010a");
  expect(heroSwitchOfferOf({ record: switched } as never, 1)).toBeNull();
  // A switch made from a stale read is refused and writes nothing (Codex review of PR #1204): the run already moved on.
  const packsBefore = openRunPacksNow();
  await expect(svc.switchSeatHero(offered, 1, marvel)).rejects.toThrow(/changed since/);
  expect(openRunPacksNow()).toBe(packsBefore);
  expect((await svc.load(signed.id))?.updatedAt).toBe(stored?.updatedAt);
});

test("a hero switched to with a saved deck plays that deck (issue #1655)", async () => {
  const svc = service();
  const decks = preconDecks(POOL_VERSION);
  const [spider, marvel] = ["01001a", "01010a"].map((id) => decks.find((d) => (d.identityCardId as string) === id)!);
  const signed = await svc.start({
    campaignId: CAMPAIGN,
    seats: [{ identityCardId: spider!.identityCardId, deck: spider! }],
    poolVersion: POOL_VERSION,
    seed: 3,
  });
  const offered = await svc.storage.put({
    ...signed,
    seats: signed.seats.map((seat) => ({
      ...seat,
      heroSwitchOffers: [{ identityCardId: marvel!.identityCardId, record: [] }],
    })),
  });
  const source = { deckId: "deck-9", deckName: "Higher" };
  const switched = await svc.switchSeatHero(offered, 1, marvel!, undefined, source);
  expect(switched.seatDecks).toEqual({ "1": source });
});

test("a seat is not offered a hero another seat now plays", () => {
  const offer = { identityCardId: "01010a" };
  const record = {
    seats: [
      { seatNumber: 1, identityCardId: "01010a", heroSwitchOffers: [] },
      { seatNumber: 2, identityCardId: "01001a", heroSwitchOffers: [offer] },
    ],
  };
  expect(heroSwitchOfferOf({ record } as never, 2)).toBeNull();
  const free = { seats: [{ ...record.seats[0]!, identityCardId: "01019a" }, record.seats[1]!] };
  expect(heroSwitchOfferOf({ record: free } as never, 2)?.identityCardId).toBe("01010a");
});
