/**
 * A house rule's `houseRuleScope` checklist (issue #1443, docs/custom-content-packs.md §5): the rule pack is cut once,
 * when a game or run is set up, to the identities the player left on; the engine only sees the cut copy.
 */
import { afterEach, describe, expect, it } from "vitest";
import { houseRulePrintings, type PackSetting } from "@mc/content";
import { CARDS_BY_ID, POOL_CARDS, POOL_VERSION } from "../content/pool.js";
import type { CampaignChoiceAnswer } from "@mc/engine";
import type { SessionConfig } from "../engine/host.js";
import { setOpenRunPacks } from "../campaign/run-packs.js";
import { CampaignService } from "../campaign/campaign-service.js";
import { withSeatDecksNamed } from "../campaign/seat-deck-source.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../engine/campaign-storage.js";
import { preconDecks } from "../view/deck-list-model.js";
import { defaultPrintingFor } from "../view/house-rules.js";
import { printingPickerModel } from "../scenes/deck-builder/model-printings.js";
import { BuilderState } from "../scenes/deck-builder/builder-state.js";
import type { ModelEnv } from "../scenes/deck-builder/model-env.js";
import { newDeck } from "../view/deck-builder-model.js";
import { scopedLoadedPacks, switchedOffRulePrintings, withLoadedPacks } from "./game-packs.js";
import { setLoadedPacks } from "./pack-registry.js";
import {
  cutHouseRulePrintings,
  houseRuleIdentitiesOff,
  offRulePrintings,
  scopedHouseRulePack,
  withoutCutPrintings,
  type PackRuntime,
} from "./pack-runtime.js";

const ADDITIONS = [
  { code: "01001a", traits: ["Web-Warrior"] },
  { code: "01019a", traits: ["Defender"] },
  { code: "14001b", traits: ["Mutant"] },
  { code: "01005", traits: ["Tester"] },
];
const SETTING: PackSetting = {
  id: "heroes",
  kind: "checklist",
  label: "Heroes",
  effect: { kind: "houseRuleScope" },
  options: [
    { value: "spider-man", label: "Spider-Man", scope: { identities: ["01001a"] } },
    { value: "hulk", label: "Hulk", scope: { identities: ["01019a"] } },
    { value: "quicksilver", label: "Quicksilver", default: false, scope: { identities: ["14001a"] } },
  ],
};

function lostTraits(settings: readonly PackSetting[] = [SETTING]): PackRuntime {
  return {
    id: "lost",
    version: "1.0.0",
    name: "Lost Traits",
    requires: [],
    cards: [],
    abilities: {},
    decks: [],
    houseRule: { description: "Traits.", traitAdditions: ADDITIONS },
    settings,
    printings: houseRulePrintings("lost", "Lost Traits", ADDITIONS, CARDS_BY_ID),
  };
}
const printingIds = (pack: PackRuntime) => (pack.printings ?? []).map((printing) => printing.id as string);
const codes = (pack: PackRuntime) => (pack.houseRule?.traitAdditions ?? []).map((addition) => addition.code);

afterEach(() => setLoadedPacks([]));

describe("scopedHouseRulePack", () => {
  it("derives a printing per named identity to begin with", () => {
    expect(printingIds(lostTraits())).toEqual(["x.lost.01001a", "x.lost.01019a", "x.lost.14001a"]);
  });

  it("keeps everything at the declared defaults except the option that defaults off (a b face counts under its a)", () => {
    const pack = scopedHouseRulePack(lostTraits());
    expect(codes(pack)).toEqual(["01001a", "01019a", "01005"]);
    expect(printingIds(pack)).toEqual(["x.lost.01001a", "x.lost.01019a"]);
  });

  it("cuts an identity whose option is off and keeps one it switches back on", () => {
    const pack = scopedHouseRulePack(lostTraits(), { heroes: { "spider-man": false, hulk: true, quicksilver: true } });
    expect(codes(pack)).toEqual(["01019a", "14001b", "01005"]);
    expect(printingIds(pack)).toEqual(["x.lost.01019a", "x.lost.14001a"]);
    expect(houseRuleIdentitiesOff(lostTraits(), { heroes: { "spider-man": false } })).toEqual(
      new Set(["01001a", "14001a"]),
    );
  });

  it("leaves a part no option names on, and returns the pack itself when nothing is cut or there is no scope", () => {
    const all = { heroes: { "spider-man": true, hulk: true, quicksilver: true } };
    const pack = lostTraits();
    expect(scopedHouseRulePack(pack, all)).toBe(pack);
    const none = { heroes: { "spider-man": false, hulk: false, quicksilver: false } };
    expect(codes(scopedHouseRulePack(pack, none))).toEqual(["01005"]);
    const plain = lostTraits([]);
    expect(scopedHouseRulePack(plain, none)).toBe(plain);
  });

  it("never cuts a printing the pack authored itself", () => {
    const own = { id: "x.lost.own", name: "Own", identityCardId: "01001a" } as never;
    const pack = { ...lostTraits(), printings: [...(lostTraits().printings ?? []), own] };
    const scoped = scopedHouseRulePack(pack, { heroes: { "spider-man": false } });
    expect(printingIds(scoped)).toContain("x.lost.own");
    expect(cutHouseRulePrintings(pack, scoped)).toEqual(new Set(["x.lost.01001a", "x.lost.14001a"]));
  });

  it("strips a seat's stored printing of a cut identity and nothing else", () => {
    const seats = [
      { identityCardId: "01001a", deck: [], identityPrinting: "x.lost.01001a" },
      { identityCardId: "01019a", deck: [], identityPrinting: "x.lost.01019a" },
      { starterDeckId: "starter" },
    ];
    const out = withoutCutPrintings(seats, new Set(["x.lost.01001a"]));
    expect(out[0]).toEqual({ identityCardId: "01001a", deck: [], ownPrinting: "x.lost.01001a" });
    expect(out[1]).toBe(seats[1]);
    expect(withoutCutPrintings(seats, new Set())).toBe(seats);
  });
});

describe("embedding a scoped house rule in a game", () => {
  const base = { scenarioId: "rhino", difficulty: "standard", players: [] } as unknown as SessionConfig;
  const values = (heroes: Record<string, boolean>) => () => ({ heroes });

  it("embeds the cut copy, so the engine sees only the switched-on identities", () => {
    setLoadedPacks([lostTraits()]);
    const config = withLoadedPacks(
      { ...base, houseRules: ["lost"] },
      values({ "spider-man": false, quicksilver: true }),
    );
    const embedded = config.packs?.[0] as PackRuntime;
    expect(codes(embedded)).toEqual(["01019a", "14001b", "01005"]);
    expect(printingIds(embedded)).toEqual(["x.lost.01019a", "x.lost.14001a"]);
    expect(config.houseRules).toEqual(["lost"]);
  });

  it("strips a stored printing of a switched-off hero (the deck plays the printed identity) and keeps the others", () => {
    setLoadedPacks([lostTraits()]);
    const players = [
      { identityCardId: "01001a", deck: [], identityPrinting: "x.lost.01001a" },
      { identityCardId: "01019a", deck: [], identityPrinting: "x.lost.01019a" },
    ];
    const config = withLoadedPacks(
      { ...base, players, houseRules: ["lost"] },
      values({ "spider-man": false, hulk: true }),
    );
    expect(config.players[0]).toEqual({ identityCardId: "01001a", deck: [], ownPrinting: "x.lost.01001a" });
    expect(config.players[1]).toMatchObject({ identityPrinting: "x.lost.01019a" });
  });

  it("is a rule off with nothing left on: not embedded, not listed", () => {
    const pack = { ...lostTraits(), houseRule: { description: "x", traitAdditions: ADDITIONS.slice(0, 1) } };
    setLoadedPacks([pack]);
    const config = withLoadedPacks({ ...base, houseRules: ["lost"] }, values({ "spider-man": false }));
    expect(config.houseRules).toBeUndefined();
    expect(config.packs).toBeUndefined();
  });

  it("an old save's embedded copy (no checklist in it) applies everything: scoping leaves it as it is", () => {
    const { settings: _settings, ...old } = lostTraits();
    expect(scopedHouseRulePack(old, { heroes: { "spider-man": false } })).toBe(old);
    expect(codes(old)).toEqual(ADDITIONS.map((addition) => addition.code));
  });

  it("the deck builder offers no printing for a switched-off hero, and a new deck starts on none", () => {
    setLoadedPacks([lostTraits()]);
    const off = switchedOffRulePrintings(values({ "spider-man": false, hulk: true, quicksilver: true }));
    expect(off).toEqual(new Set(["x.lost.01001a"]));
    const scoped = scopedLoadedPacks(values({ "spider-man": false }));
    expect(defaultPrintingFor({ id: "01001a" }, ["lost"], scoped)).toBeUndefined();
    expect(defaultPrintingFor({ id: "01019a" }, ["lost"], scoped)).toBe("x.lost.01019a");

    const spider = POOL_CARDS.find((card) => card.id === "01001a") as never as {
      alternatePrintings?: unknown;
    };
    const identity = {
      ...(spider as object),
      alternatePrintings: [
        { id: "x.lost.01001a", name: "Lost Traits" },
        { id: "x.lost.01001z", name: "Other" },
      ],
    } as never;
    const state = new BuilderState();
    state.identity = identity;
    state.deck = newDeck(identity, POOL_CARDS, "d", POOL_VERSION, "2026-01-01");
    const env = { heroPicture: () => ({ src: "x" }), switchedOffPrintings: () => off } as never as ModelEnv;
    const model = printingPickerModel(state, state.deck, env)!;
    expect(model.options.map((option) => option.id)).toEqual([null, "x.lost.01001z"]);
    // A printing the deck already has stays shown.
    state.deck = { ...state.deck, identityPrinting: "x.lost.01001a" } as never;
    expect(printingPickerModel(state, state.deck, env)!.options.map((option) => option.id)).toEqual([
      null,
      "x.lost.01001a",
      "x.lost.01001z",
    ]);
  });
});

describe("signing a campaign with a scoped house rule", () => {
  const deck = preconDecks(POOL_VERSION).find((candidate) => (candidate.id as string).includes("groot"))!;
  const spiderDeck = {
    ...deck,
    identityCardId: "01001a",
    identityPrinting: "x.lost.01001a",
    source: { kind: "userBuilt", createdAt: "" },
  } as never as typeof deck;

  it("carries the cut copy, drops the rule's printing for a switched-off hero and keeps the others", async () => {
    const pack = lostTraits();
    const campaigns = new CampaignService({
      storage: new MemoryCampaignStorage(),
      campaignDeps: { pool: Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card])) },
      engineDeps: {} as never,
      installedPacks: () => [pack],
      settingValuesOf: () => ({ heroes: { "spider-man": false, hulk: true, quicksilver: false } }),
      now: () => 1,
      newId: () => "run-1",
    });
    const record = await campaigns.start({
      campaignId: "trors",
      seats: [{ identityCardId: "01001a" as never, deck: spiderDeck }],
      poolVersion: POOL_VERSION,
      seed: 1,
      houseRules: ["lost"],
    });
    expect(record.houseRules).toEqual(["lost"]);
    expect(codes(record.houseRulePacks![0]!)).toEqual(["01019a", "01005"]);
    expect(printingIds(record.houseRulePacks![0]!)).toEqual(["x.lost.01019a"]);
    expect(record.seats[0]!.identityPrinting).toBeUndefined();
    // Its games still say which printing the deck has itself (#1827).
    expect(withSeatDecksNamed([{ identityCardId: "01001a", deck: [] }], record)[0]).toMatchObject({
      ownPrinting: "x.lost.01001a",
    });
  });
});

describe("a run signed with a hero switched off, who is switched back on later", () => {
  const groot = preconDecks(POOL_VERSION).find((candidate) => (candidate.id as string).includes("groot"))!;
  const rocket = preconDecks(POOL_VERSION).find((candidate) => (candidate.id as string).includes("rocket"))!;
  const additions = [
    { code: groot.identityCardId as string, traits: ["Tester"] },
    { code: rocket.identityCardId as string, traits: ["Tester"] },
  ];
  const setting: PackSetting = {
    id: "heroes",
    kind: "checklist",
    label: "Heroes",
    effect: { kind: "houseRuleScope" },
    options: [
      { value: "groot", label: "Groot", scope: { identities: [groot.identityCardId as string] } },
      { value: "rocket", label: "Rocket", scope: { identities: [rocket.identityCardId as string] } },
    ],
  };
  const pack: PackRuntime = {
    ...lostTraits([setting]),
    houseRule: { description: "x", traitAdditions: additions },
    printings: houseRulePrintings("lost", "Lost Traits", additions, CARDS_BY_ID),
  };
  const printing = `x.lost.${groot.identityCardId as string}`;

  it("never offers or keeps the printing the run's copy lacks, and drops it from the next game's seats", async () => {
    let values: Record<string, boolean> = { groot: false, rocket: true };
    const campaigns = new CampaignService({
      storage: new MemoryCampaignStorage(),
      campaignDeps: { pool: Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card])) },
      engineDeps: {} as never,
      installedPacks: () => [pack],
      settingValuesOf: () => ({ heroes: values }),
      now: () => 1,
      newId: () => "run-1",
    });
    const signed = await campaigns.start({
      campaignId: "trors",
      seats: [{ identityCardId: groot.identityCardId, deck: groot }],
      poolVersion: POOL_VERSION,
      seed: 1,
      houseRules: ["lost"],
    });
    expect(printingIds(signed.houseRulePacks![0]!)).not.toContain(printing);
    // The player switches Groot back on in Extras; the run's copy still has no printing for him.
    values = { groot: true, rocket: true };
    expect(offRulePrintings([pack], () => ({ heroes: values }), signed.houseRulePacks)).toEqual(new Set([printing]));
    expect(switchedOffRulePrintings(() => ({ heroes: values }), signed.houseRulePacks)).toEqual(new Set());
    setLoadedPacks([pack]);
    expect(switchedOffRulePrintings(() => ({ heroes: values }), signed.houseRulePacks)).toEqual(new Set([printing]));
    // A seat that stored the printing (a hero switch offered it) loses it on the next write, and in the launch config.
    const stored = { ...signed, seats: signed.seats.map((seat) => ({ ...seat, identityPrinting: printing as never })) };
    const written = await campaigns.setSeatDeck(stored, 1, groot);
    expect(written.seats[0]!.identityPrinting).toBeUndefined();
    let composed: CampaignRecord = stored;
    const answers: CampaignChoiceAnswer[] = [];
    for (let guard = 0; guard < 48 && !composed.attempt; guard++) {
      const result = await campaigns.compose(stored, answers);
      if (result.kind === "done") composed = result.record;
      else
        answers.push({
          instructionId: result.choice.instructionId,
          slot: result.choice.slot,
          seatNumber: result.choice.seatNumber,
          picked: result.choice.options.slice(0, result.choice.count),
        });
    }
    expect(composed.attempt?.input.seats[0]).toMatchObject({ identityPrinting: printing });
    expect(campaigns.launchConfig(composed).players[0]).not.toHaveProperty("identityPrinting");

    // The builder in a campaign offers what the run's copy has, whatever the settings say now.
    const identity = {
      ...(CARDS_BY_ID.get(groot.identityCardId as string) as object),
      alternatePrintings: [
        { id: printing, name: "Lost Traits" },
        { id: "x.other.1", name: "Other" },
      ],
    } as never;
    const state = new BuilderState();
    state.identity = identity;
    state.deck = newDeck(identity, POOL_CARDS, "d", POOL_VERSION, "2026-01-01");
    const env = { heroPicture: () => ({ src: "x" }) } as never as ModelEnv;
    expect(printingPickerModel(state, state.deck, env)!.options.map((option) => option.id)).toEqual([
      null,
      printing,
      "x.other.1",
    ]);
    state.campaign = { seatNumber: 1 } as BuilderState["campaign"];
    setOpenRunPacks(signed.houseRulePacks!);
    expect(printingPickerModel(state, state.deck, env)!.options.map((option) => option.id)).toEqual([
      null,
      "x.other.1",
    ]);
    setOpenRunPacks([]);
  });
});
