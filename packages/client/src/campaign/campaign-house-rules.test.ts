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
import { heroPacksForSeats, openRunPacksNow } from "./run-packs.js";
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
    decks: [],
    houseRule: { description: `${name} rule`, traitAdditions: [{ cardId: "01001a", traits: ["TEST"] }] },
  }) as unknown as PackRuntime;

function service(installed: () => readonly PackRuntime[], storage = new MemoryCampaignStorage()): CampaignService {
  let ids = 0;
  return new CampaignService({
    storage,
    campaignDeps: { pool: POOL },
    engineDeps: POOL_DEPS,
    installedPacks: installed,
    heroPacksOf: (seats) =>
      heroPacksForSeats(
        seats.filter((seat) => Array.isArray(seat.deck.cards)),
        installed(),
      ),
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

describe("a precon seat and the run's rule printing (issue #1443)", () => {
  const groot = ROSTER[0]!.identityCardId;
  const withPrinting = (): PackRuntime =>
    ({
      ...rule("lost-traits", "Lost Traits"),
      printings: [
        { id: `x.lost-traits.${groot as string}`, name: "Lost Traits", identityCardId: groot, hero: { traits: [] } },
      ],
    }) as unknown as PackRuntime;

  test("a precon seat gets the printing when the rule is on, and not when it is off", async () => {
    const campaigns = service(() => [withPrinting()]);
    const on = await start(campaigns, ["lost-traits"]);
    expect(on.seats[0]!.identityPrinting).toBe(`x.lost-traits.${groot as string}`);
    expect(on.seats[1]!.identityPrinting).toBeUndefined();
    const off = await start(campaigns);
    expect(off.seats[0]!.identityPrinting).toBeUndefined();
  });

  test("a rule pack carried only for a seat's printing (rule off) keeps just the additions its printing covers", async () => {
    const id = groot as string;
    const pack = {
      ...withPrinting(),
      houseRule: {
        description: "x",
        traitAdditions: [
          { code: id, traits: ["TEST"] },
          { code: "02002a", traits: ["OTHER"] },
        ],
      },
    } as unknown as PackRuntime;
    const campaigns = service(() => [pack]);
    const chosen = { ...ROSTER[0]!, deck: { ...ROSTER[0]!.deck, identityPrinting: `x.lost-traits.${id}` as never } };
    const off = await campaigns.start({
      campaignId: "trors",
      seats: [chosen, ROSTER[1]!],
      poolVersion: POOL_VERSION,
      seed: 7,
    });
    expect(off.heroPacks?.[0]?.houseRule?.traitAdditions?.map((one) => one.code)).toEqual([id]);
    const on = await campaigns.start({
      campaignId: "trors",
      seats: [chosen, ROSTER[1]!],
      poolVersion: POOL_VERSION,
      seed: 7,
      houseRules: ["lost-traits"],
    });
    expect(on.heroPacks?.[0]?.houseRule?.traitAdditions).toHaveLength(2);
  });

  test("a rule pack copied in after a deck edit (rule off) keeps just the additions its printing covers", async () => {
    const id = groot as string;
    const pack = {
      ...withPrinting(),
      houseRule: {
        description: "x",
        traitAdditions: [
          { code: id, traits: ["TEST"] },
          { code: "02002a", traits: ["OTHER"] },
        ],
      },
    } as unknown as PackRuntime;
    let installed: readonly PackRuntime[] = [];
    const campaigns = service(() => installed);
    const printed = { ...ROSTER[0]!.deck, identityPrinting: `x.lost-traits.${id}` as never };
    const signed = await campaigns.start({
      campaignId: "trors",
      seats: [{ ...ROSTER[0]!, deck: printed }, ROSTER[1]!],
      poolVersion: POOL_VERSION,
      seed: 7,
    });
    expect(signed.heroPacks ?? []).toEqual([]);
    installed = [pack];
    const edited = await campaigns.setSeatDeck(signed, 1, printed);
    expect(edited.heroPacks?.[0]?.houseRule?.traitAdditions?.map((one) => one.code)).toEqual([id]);
  });

  test("a seat that chose a printing, or built its own deck, keeps it", async () => {
    const campaigns = service(() => [withPrinting()]);
    const chosen = { ...ROSTER[0]!, deck: { ...ROSTER[0]!.deck, identityPrinting: "x.mine" as never } };
    const built = { ...ROSTER[0]!, deck: { ...ROSTER[0]!.deck, source: { kind: "custom" } as never } };
    const record = await campaigns.start({
      campaignId: "trors",
      seats: [chosen, built],
      poolVersion: POOL_VERSION,
      seed: 7,
      houseRules: ["lost-traits"],
    });
    expect(record.seats[0]!.identityPrinting).toBe("x.mine");
    expect(record.seats[1]!.identityPrinting).toBeUndefined();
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

describe("a deck edit never changes a locked house-rule dependency", () => {
  const withCards = (pack: PackRuntime, ...ids: string[]): PackRuntime =>
    ({ ...pack, cards: ids.map((id) => ({ id })) }) as unknown as PackRuntime;
  const editedWith = (_record: CampaignRecord, cardId: string) => {
    const deck = ROSTER[0]!.deck;
    return { ...deck, cards: [...deck.cards, { cardId, quantity: 1 }] } as typeof deck;
  };

  test("a card only the newer version has is refused, naming the pack and both versions", async () => {
    let installed: readonly PackRuntime[] = [rule("d", "D", "1.0.0"), rule("r", "R", "1.0.0", ["d"])];
    const campaigns = service(() => installed);
    const signed = await start(campaigns, ["r"]);
    installed = [withCards(rule("d", "D", "2.0.0"), "d-card"), rule("r", "R", "1.0.0", ["d"])];
    await expect(campaigns.setSeatDeck(signed, 1, editedWith(signed, "d-card"))).rejects.toThrow(
      /D 2\.0\.0.*D \(1\.0\.0/,
    );
  });

  test("the open run's packs, which the deck editor's pool reads, include the locked house-rule packs", async () => {
    const campaigns = service(() => [rule("d", "D", "1.0.0"), rule("r", "R", "1.0.0", ["d"])]);
    const signed = await start(campaigns, ["r"]);
    await campaigns.load(signed.id);
    expect(openRunPacksNow().map((pack) => `${pack.id}@${pack.version}`)).toEqual(["d@1.0.0", "r@1.0.0"]);
  });

  test("a card the run already stored does not fail a later write", async () => {
    let installed: readonly PackRuntime[] = [rule("d", "D", "1.0.0"), rule("r", "R", "1.0.0", ["d"])];
    const campaigns = service(() => installed);
    const signed = await start(campaigns, ["r"]);
    installed = [withCards(rule("d", "D", "2.0.0"), "d-card"), rule("r", "R", "1.0.0", ["d"])];
    const deck = editedWith(signed, "d-card");
    const older = {
      ...signed,
      seats: signed.seats.map((seat, index) =>
        index === 0 ? { ...seat, deck: { ...seat.deck, cards: deck.cards } } : seat,
      ),
    } as CampaignRecord;
    expect((await compose(campaigns, older)).houseRulePacks?.map((pack) => pack.version)).toEqual(["1.0.0", "1.0.0"]);
  });

  test("a hero pack the run carries is not replaced by a card only its newer version has", async () => {
    let installed: readonly PackRuntime[] = [withCards(rule("h", "H", "1.0.0"), "h-card")];
    const campaigns = service(() => installed);
    const seats = [{ ...ROSTER[0]!, deck: editedWith(undefined as never, "h-card") }, ROSTER[1]!];
    const signed = await campaigns.start({ campaignId: "trors", seats, poolVersion: POOL_VERSION, seed: 7 });
    expect(signed.heroPacks?.map((pack) => `${pack.id}@${pack.version}`)).toEqual(["h@1.0.0"]);
    installed = [withCards(rule("h", "H", "2.0.0"), "h-card", "h2-card")];
    await expect(campaigns.setSeatDeck(signed, 1, editedWith(signed, "h2-card"))).rejects.toThrow(/H 2\.0\.0/);
  });

  test("a card both versions have is accepted, the locked copy kept and nothing copied in", async () => {
    let installed: readonly PackRuntime[] = [
      withCards(rule("d", "D", "1.0.0"), "d-card"),
      rule("r", "R", "1.0.0", ["d"]),
    ];
    const campaigns = service(() => installed);
    const signed = await start(campaigns, ["r"]);
    expect(signed.houseRulePacks?.map((pack) => `${pack.id}@${pack.version}`)).toEqual(["d@1.0.0", "r@1.0.0"]);
    installed = [withCards(rule("d", "D", "2.0.0"), "d-card"), rule("r", "R", "1.0.0", ["d"])];
    const edited = await campaigns.setSeatDeck(signed, 1, editedWith(signed, "d-card"));
    expect(edited.heroPacks ?? []).toEqual([]);
    expect(edited.houseRulePacks?.map((pack) => `${pack.id}@${pack.version}`)).toEqual(["d@1.0.0", "r@1.0.0"]);
    expect(
      campaigns.launchConfig(await compose(campaigns, edited)).packs?.map((pack) => `${pack.id}@${pack.version}`),
    ).toEqual(["d@1.0.0", "r@1.0.0"]);
  });

  test("a pack that needs another version of the locked dependency is refused", async () => {
    let installed: readonly PackRuntime[] = [rule("d", "D", "1.0.0"), rule("r", "R", "1.0.0", ["d"])];
    const campaigns = service(() => installed);
    const signed = await start(campaigns, ["r"]);
    installed = [
      rule("d", "D", "2.0.0"),
      rule("r", "R", "1.0.0", ["d"]),
      withCards(rule("e", "E", "1.0.0", ["d"]), "e-card"),
    ];
    await expect(campaigns.setSeatDeck(signed, 1, editedWith(signed, "e-card"))).rejects.toThrow(
      /E needs D 2\.0\.0.*keeps D 1\.0\.0/,
    );
    expect((await campaigns.load(signed.id))?.heroPacks ?? []).toEqual([]);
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
