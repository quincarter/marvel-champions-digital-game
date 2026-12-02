/**
 * House rules locked to a campaign (the owner, 2026-12-02): picked when the roster is signed, kept on the run's own
 * record with a copy of each rule's pack, applied to every issue's game, and named on the cover, the Briefing bar and the roster. A run stored
 * before they existed has no field and reads as "no house rules".
 */
import { describe, expect, test } from "vitest";
import type { CampaignChoiceAnswer } from "@mc/engine";
import { POOL_CARDS, POOL_DEPS, POOL_VERSION } from "../content/pool.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../engine/campaign-storage.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import { houseRuleNamesOf, houseRulesTagOf } from "../view/house-rules.js";
import { preconDecks } from "../view/deck-list-model.js";
import { CampaignService } from "./campaign-service.js";

const POOL = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));

const deckNamed = (id: string) => {
  const deck = preconDecks(POOL_VERSION).find((candidate) => (candidate.id as string).includes(id));
  if (!deck) throw new Error(`no precon matching ${id}`);
  return deck;
};
const ROSTER = [deckNamed("groot"), deckNamed("rocket")].map((deck) => ({ identityCardId: deck.identityCardId, deck }));

/** A house-rule pack as `setupHouseRules` reads one: trait additions and no mode. */
const rule = (id: string, name: string, version = "1.0.0", requires: readonly string[] = []): PackRuntime =>
  ({
    id,
    name,
    version,
    requires,
    cards: [],
    houseRule: { description: `${name} rule`, traitAdditions: [{ cardId: "01001a", traits: ["TEST"] }] },
  }) as unknown as PackRuntime;

function service(installed: () => readonly PackRuntime[], storage = new MemoryCampaignStorage()): CampaignService {
  let ids = 0;
  return new CampaignService({
    storage,
    campaignDeps: { pool: POOL },
    engineDeps: POOL_DEPS,
    installedPacks: installed,
    now: () => 1_000,
    newId: () => `run-${++ids}`,
  });
}

const start = (campaigns: CampaignService, houseRules?: readonly string[]) =>
  campaigns.start({
    campaignId: "trors",
    seats: ROSTER,
    poolVersion: POOL_VERSION,
    seed: 7,
    ...(houseRules ? { houseRules } : {}),
  });

async function compose(campaigns: CampaignService, record: CampaignRecord): Promise<CampaignRecord> {
  const answers: CampaignChoiceAnswer[] = [];
  for (let guard = 0; guard < 48; guard++) {
    const result = await campaigns.compose(record, answers);
    if (result.kind === "done") return result.record;
    const choice = result.choice;
    answers.push({
      instructionId: choice.instructionId,
      slot: choice.slot,
      seatNumber: choice.seatNumber,
      picked: choice.options.slice(0, choice.count),
    });
  }
  throw new Error("composing asked more than 48 questions");
}

describe("signing a run with house rules", () => {
  test("keeps the installed rules asked for, each with its pack copy, and drops one that is not installed", async () => {
    const lost = rule("lost-traits", "Lost Traits");
    const campaigns = service(() => [lost, rule("other", "Other")]);
    const record = await start(campaigns, ["lost-traits", "not-installed", "lost-traits"]);
    expect(record.houseRules).toEqual(["lost-traits"]);
    expect(record.houseRulePacks?.map((pack) => pack.id)).toEqual(["lost-traits"]);
    expect(houseRuleNamesOf(record)).toEqual(["Lost Traits"]);
    expect(houseRulesTagOf(houseRuleNamesOf(record))).toBe("House rule: Lost Traits");
  });

  test("copies in what a rule requires, and a rule that adds no traits is not a house rule", async () => {
    const base = rule("base", "Base");
    const campaigns = service(() => [base, rule("needs-base", "Needs base", "1.0.0", ["base"]), rule("no-rule", "x")]);
    const record = await start(campaigns, ["needs-base"]);
    expect(record.houseRules).toEqual(["needs-base"]);
    expect(record.houseRulePacks?.map((pack) => pack.id)).toEqual(["base", "needs-base"]);
  });

  test("a run signed with none (or with nothing installed) has no field at all", async () => {
    const none = await start(service(() => [rule("lost-traits", "Lost Traits")]));
    expect(Object.hasOwn(none, "houseRules")).toBe(false);
    expect(Object.hasOwn(none, "houseRulePacks")).toBe(false);
    const missing = await start(
      service(() => []),
      ["lost-traits"],
    );
    expect(Object.hasOwn(missing, "houseRules")).toBe(false);
    expect(Object.hasOwn(missing, "houseRulePacks")).toBe(false);
  });
});

describe("a run's games play with its rules", () => {
  test("every issue's config carries the rules and the run's own pack copy, whatever is installed later", async () => {
    let installed: readonly PackRuntime[] = [rule("lost-traits", "Lost Traits", "1.0.0")];
    const campaigns = service(() => installed);
    const composed = await compose(campaigns, await start(campaigns, ["lost-traits"]));
    // Composing writes the record again: the lock survives it.
    expect(composed.houseRules).toEqual(["lost-traits"]);
    installed = [rule("lost-traits", "Lost Traits", "2.0.0")];
    const config = campaigns.launchConfig(composed);
    expect(config.houseRules).toEqual(["lost-traits"]);
    expect(config.packs?.map((pack) => `${pack.id}@${pack.version}`)).toEqual(["lost-traits@1.0.0"]);
    installed = [];
    expect(campaigns.launchConfig(composed).packs?.map((pack) => pack.id)).toEqual(["lost-traits"]);
  });

  test("a run with none launches exactly as it did before the option existed", async () => {
    const campaigns = service(() => [rule("lost-traits", "Lost Traits")]);
    const config = campaigns.launchConfig(await compose(campaigns, await start(campaigns)));
    expect(Object.hasOwn(config, "houseRules")).toBe(false);
    expect(Object.hasOwn(config, "packs")).toBe(false);
  });

  test("is kept through a save and a load", async () => {
    const storage = new MemoryCampaignStorage();
    const campaigns = service(() => [rule("lost-traits", "Lost Traits")], storage);
    const signed = await start(campaigns, ["lost-traits"]);
    const loaded = await service(() => [], storage).load(signed.id);
    expect(loaded?.houseRules).toEqual(["lost-traits"]);
    expect(loaded?.houseRulePacks?.[0]?.name).toBe("Lost Traits");
  });
});

describe("a run saved before house rules reached campaigns", () => {
  test("loads, composes and launches with no house rules,", async () => {
    // The record exactly as an older build stored it: no `houseRules`, no `houseRulePacks`, nothing about either.
    const fresh = await start(service(() => []));
    const stored = JSON.parse(JSON.stringify(fresh)) as Record<string, unknown>;
    delete stored.houseRules;
    delete stored.houseRulePacks;
    const storage = new MemoryCampaignStorage();
    await storage.create(stored as unknown as CampaignRecord);
    // A build that has house rules installed must not read them into an old run.
    const campaigns = service(() => [rule("lost-traits", "Lost Traits")], storage);
    const loaded = await campaigns.load(stored.id as string);
    expect(loaded).not.toBeNull();
    expect(loaded?.houseRules).toBeUndefined();
    expect(houseRuleNamesOf(loaded!)).toEqual([]);
    expect(houseRulesTagOf(houseRuleNamesOf(loaded!))).toBeNull();
    const composed = await compose(campaigns, loaded!);
    const config = campaigns.launchConfig(composed);
    expect(Object.hasOwn(config, "houseRules")).toBe(false);
    expect(Object.hasOwn(config, "packs")).toBe(false);
  });
});
