import { describe, expect, test } from "vitest";
import {
  seedAoaComposed,
  seedAosComposed,
  seedComposedAfter,
  seedFneComposed,
  seedFneRun,
  seedFreshRun,
  seedGmwComposed,
  seedGmwRun,
  seedMojoComposed,
  seedNextEvolRun,
  seedShadowlandComposed,
  seedSmComposed,
  seedTrorsComposed,
} from "../campaign/dev-fixtures.js";
import { CampaignService } from "../campaign/campaign-service.js";
import { CARDS_BY_ID, POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { certainSetupCards, setUpGame, setupCardKey, setupCardsOf } from "./certain-setup.js";
import { MemoryCampaignStorage } from "./campaign-storage.js";

const issues = ["fresh", "afterIssue1", "afterIssue2", "afterIssue3", "afterIssue4"] as const;
const early = ["fresh", "afterIssue1", "afterIssue2"] as const;
const wins = [0, 1, 2, 3, 4];

/** Every issue of every bundled box, composed. */
const BOXES: Record<string, ((service: CampaignService) => ReturnType<typeof seedSmComposed>)[]> = {
  trors: issues.map((stop) => (service) => seedTrorsComposed(service, stop)),
  gmw: issues.map((stop) => async (service) => seedGmwComposed(service, await seedGmwRun(service, stop))),
  mts: wins.map((n) => async (service) => seedComposedAfter(service, await seedFreshRun(service, "mts"), n)),
  sm: issues.map((stop) => (service) => seedSmComposed(service, stop)),
  mut_gen: wins.map((n) => async (service) => seedComposedAfter(service, await seedFreshRun(service, "mut_gen"), n)),
  next_evol: wins.map((n) => async (service) => seedComposedAfter(service, await seedNextEvolRun(service, "fresh"), n)),
  aoa: issues.map((stop) => (service) => seedAoaComposed(service, stop)),
  aos: issues.map((stop) => (service) => seedAosComposed(service, stop)),
  mojo: early.map((stop) => (service) => seedMojoComposed(service, stop)),
  shadowland: early.map((stop) => (service) => seedShadowlandComposed(service, stop)),
  fne: [
    ...wins
      .slice(0, 4)
      .map(
        (n) => async (service: CampaignService) => seedComposedAfter(service, await seedFneRun(service, "fresh"), n),
      ),
    (service) => seedFneComposed(service, { node: "kingpin" }),
  ],
};

/** Seeds the sampling never uses, each with its own way of answering. */
const OTHER_SEEDS = [5, 6007, 8675309, 24601];

const nameOf = (cardId: string): string => CARDS_BY_ID.get(cardId)?.name ?? cardId;

describe("what the Briefing tells is in play when you start", () => {
  const told = new Set<string>();

  for (const [campaignId, stops] of Object.entries(BOXES))
    test(`is there for any seed: ${campaignId}`, { timeout: 600_000 }, async () => {
      for (const [index, compose] of stops.entries()) {
        const service = new CampaignService({
          storage: new MemoryCampaignStorage(),
          campaignDeps: { pool: Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card])) },
          engineDeps: POOL_DEPS,
        });
        const record = await compose(service);
        const config = service.launchConfig(record);
        const certain = certainSetupCards(config);
        for (const card of certain) told.add(nameOf(card.cardId));
        for (const [way, seed] of OTHER_SEEDS.entries()) {
          const there = new Set(setupCardsOf(setUpGame(config, seed, way)).map(setupCardKey));
          const absent = certain.filter((card) => !there.has(setupCardKey(card))).map((card) => nameOf(card.cardId));
          expect(absent, `${campaignId} issue ${index + 1}, seed ${seed}`).toEqual([]);
        }
      }
    });

  test("includes what setup only deals after its first choice", () => {
    expect([...told]).toEqual(
      expect.arrayContaining([
        "Secure the Landing Pad",
        "Save the Shawarma Place",
        "Public Outcry",
        "Find the Prisoners",
        "Surprise Attack",
        "Mission Prep",
      ]),
    );
  });
});
