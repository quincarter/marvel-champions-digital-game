import { applyCommand, type GameState } from "@mc/engine";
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
import { certainSetupCards, setupCardKey, setupCardsOf } from "./certain-setup.js";
import type { SessionConfig } from "./host.js";
import { freshGame } from "./session-core.js";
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

const nameOf = (cardId: string): string => CARDS_BY_ID.get(cardId)?.name ?? cardId;

const serviceNow = (): CampaignService =>
  new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card])) },
    engineDeps: POOL_DEPS,
  });

/** Random games per issue, with seeds the sampling never uses. */
const GAMES = 24;

/**
 * This test's own way of answering, not the sampling's: the first three games always take the choice's first, second
 * or third option (and so keep putting counters on the same card), the rest pick at random with their own generator.
 */
function play(config: SessionConfig, game: number): GameState {
  const { state: dealt, deps } = freshGame({ ...config, seed: 5_000_003 + game * 7919 });
  let state = dealt;
  let drawn = game * 2_654_435_761;
  const below = (limit: number): number => {
    drawn = (Math.imul(drawn >>> 0, 1_664_525) + 1_013_904_223) >>> 0;
    return (drawn >>> 8) % limit;
  };
  for (let step = 0; step < 200 && state.step.phase === "setup" && !state.outcome; step++) {
    const choice = state.pendingChoice;
    if (!choice) break;
    const ids = choice.options.map((option) => option.optionId);
    const fixed = [...ids.slice(game % ids.length), ...ids].slice(
      0,
      Math.max(choice.minSelections, Math.min(1, choice.maxSelections)),
    );
    const spread = Math.min(choice.maxSelections, ids.length) - choice.minSelections;
    const random = [...ids]
      .map((id) => [below(1_000_000), id] as const)
      .sort(([a], [b]) => a - b)
      .map(([, id]) => id)
      .slice(0, choice.minSelections + below(spread + 1));
    const resolve = (selectedOptionIds: readonly string[]) =>
      applyCommand(
        state,
        { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds },
        deps,
      );
    let result = resolve(game < 3 ? fixed : random);
    if (!result.ok) result = resolve(ids.slice(0, choice.minSelections));
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  }
  return state;
}

/** As many samples as a fast device takes, whatever this machine's speed, so the answer is the same on every run. */
const SAMPLE = { least: 32, most: 32, milliseconds: 0, now: () => 0 };

describe("what the Briefing tells is in play when you start", () => {
  const told = new Set<string>();

  for (const [campaignId, stops] of Object.entries(BOXES))
    test(`is there however setup is answered: ${campaignId}`, { timeout: 600_000 }, async () => {
      for (const [index, compose] of stops.entries()) {
        const service = serviceNow();
        const config = service.launchConfig(await compose(service));
        const certain = certainSetupCards(config, SAMPLE);
        for (const card of certain) told.add(nameOf(card.cardId));
        for (let game = 0; game < GAMES; game++) {
          const state = play(config, game);
          // A game lost during setup is never played.
          if (state.outcome) continue;
          const there = new Set(setupCardsOf(state).map(setupCardKey));
          const absent = certain.filter((card) => !there.has(setupCardKey(card))).map((card) => nameOf(card.cardId));
          expect(absent, `${campaignId} issue ${index + 1}, game ${game}`).toEqual([]);
        }
      }
    });

  test("leaves out an officer the setup can send away: Agents of S.H.I.E.L.D., issue #4", async () => {
    const service = serviceNow();
    const config = service.launchConfig(await seedAosComposed(service, "afterIssue3"));
    const names = certainSetupCards(config, SAMPLE).map((card) => nameOf(card.cardId));
    expect(names.length).toBeGreaterThan(0);
    expect(names).not.toContain("Chief Tactical Officer");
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
