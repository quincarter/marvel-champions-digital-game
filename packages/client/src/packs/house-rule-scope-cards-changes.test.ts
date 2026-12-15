/**
 * A checklist's `cards` and `changes` scope parts (issue #1443, docs/custom-content-packs.md §5): a switched-off option's
 * cards are not offered in the deck builder and leave every seat's deck when the game is dealt (a built seat, a precon
 * and a campaign launch alike); a GMW Fixes option that is on is the default of the run-start prompt's change.
 */
import { afterEach, describe, expect, it } from "vitest";
import type { PackSetting, StarterDeck } from "@mc/content";
import type { CampaignChoiceAnswer } from "@mc/engine";
import { POOL_CARDS, POOL_VERSION } from "../content/pool.js";
import type { SessionConfig } from "../engine/host.js";
import { CampaignService } from "../campaign/campaign-service.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../engine/campaign-storage.js";
import { preconDecks } from "../view/deck-list-model.js";
import { startingChoice } from "../view/campaign-balanced-model.js";
import { BuilderState } from "../scenes/deck-builder/builder-state.js";
import { newDeck } from "../view/deck-builder-model.js";
import { switchedOffNote } from "../scenes/deck-builder/model-deck.js";
import { balancedChangeDefaults, switchedOffRuleCards, withLoadedPacks } from "./game-packs.js";
import { setLoadedPacks } from "./pack-registry.js";
import {
  enabledModeChanges,
  houseRuleCardsOff,
  offRuleCards,
  withoutOffCards,
  type PackRuntime,
} from "./pack-runtime.js";

const CARDS = ["x.hulk.01", "x.hulk.02", "x.hulk.03"];
const CHECKLIST: PackSetting = {
  id: "cards",
  kind: "checklist",
  label: "Cards",
  effect: { kind: "houseRuleScope" },
  options: CARDS.map((id) => ({ value: id.slice(-2), label: id, scope: { cards: [id] } })),
};
const PRECON: StarterDeck = {
  id: "hulk-precon",
  name: "Hulk",
  packCode: "hulk",
  identityCardId: "10001a",
  aspects: ["protection"],
  cards: [
    { cardId: "10002", quantity: 2 },
    { cardId: "x.hulk.01", quantity: 1 },
  ],
} as never as StarterDeck;

function hulk(settings: readonly PackSetting[] = [CHECKLIST]): PackRuntime {
  return {
    id: "hulk",
    version: "1.0.0",
    name: "Hulk",
    requires: [],
    cards: CARDS.map((id) => ({ id, name: id, type: "upgrade", aspect: "hero:10001a" }) as never),
    abilities: {},
    decks: [PRECON],
    houseRule: { description: "x" },
    settings,
  };
}

const values = (on: Record<string, boolean>) => () => ({ cards: on });
afterEach(() => setLoadedPacks([]));

describe("houseRuleCardsOff", () => {
  it("is empty at the defaults, names a switched-off option's cards, and only the pack's own", () => {
    expect(houseRuleCardsOff(hulk())).toEqual(new Set());
    expect(houseRuleCardsOff(hulk(), { cards: { "01": false, "03": false } })).toEqual(
      new Set(["x.hulk.01", "x.hulk.03"]),
    );
    const stray: PackSetting = {
      ...CHECKLIST,
      options: [
        { value: "a", label: "A", default: false, scope: { cards: ["10002"] } },
        { value: "b", label: "B" },
      ],
    } as PackSetting;
    expect(houseRuleCardsOff(hulk([stray]))).toEqual(new Set());
  });

  it("is read from every loaded pack, and an old pack with no checklist cuts nothing", () => {
    const plain = hulk([]);
    expect(offRuleCards([plain], () => ({ cards: { "01": false } }))).toEqual(new Set());
    expect(offRuleCards([hulk()], () => ({ cards: { "02": false } }))).toEqual(new Set(["x.hulk.02"]));
  });
});

describe("withoutOffCards and the dealt game", () => {
  const base = { scenarioId: "rhino", difficulty: "standard", players: [] } as unknown as SessionConfig;

  it("takes a switched-off card out of a built seat's deck and leaves other seats alone", () => {
    const seats = [
      { identityCardId: "10001a", deck: ["10002", "x.hulk.01", "x.hulk.02"] },
      { identityCardId: "01001a", deck: ["01002"] },
    ];
    const out = withoutOffCards(seats, new Set(["x.hulk.01"]), () => undefined);
    expect(out[0]).toEqual({ identityCardId: "10001a", deck: ["10002", "x.hulk.02"] });
    expect(out[1]).toBe(seats[1]);
    expect(withoutOffCards(seats, new Set(), () => undefined)).toBe(seats);
  });

  it("withLoadedPacks strips them by the host's values, a precon's too, and old settings change nothing", () => {
    setLoadedPacks([hulk()]);
    const players = [
      { identityCardId: "10001a", deck: ["10002", "x.hulk.01", "x.hulk.02"] },
      { starterDeckId: "hulk-precon" },
    ];
    const off = withLoadedPacks({ ...base, players }, values({ "01": false }));
    expect((off.players[0] as { deck: readonly string[] }).deck).toEqual(["10002", "x.hulk.02"]);
    expect(off.players[1]).toEqual({ identityCardId: "10001a", deck: ["10002", "10002"], aspects: ["protection"] });
    // The pack is still carried: a card of it is left in seat one.
    expect(off.packs?.map((pack) => pack.id)).toEqual(["hulk"]);
    const on = withLoadedPacks({ ...base, players }, values({}));
    expect(on.players[0]).toEqual(players[0]);
    expect(on.players[1]).toEqual(players[1]);
  });
});

describe("the deck builder", () => {
  it("does not offer a switched-off card, keeps one the deck holds, and notes it in the deck check", () => {
    setLoadedPacks([hulk()]);
    // The player's own values come from the settings store; with nothing stored every option is on.
    expect(switchedOffRuleCards(values({ "01": false }))).toEqual(new Set(["x.hulk.01"]));
    expect(switchedOffRuleCards()).toEqual(new Set());
    expect(switchedOffNote(Object.assign(new BuilderState(), { deck: null }))).toBe("");
  });

  it("names a held switched-off card in a non-blocking line", () => {
    const hulkPack = hulk([
      { ...CHECKLIST, options: CHECKLIST.options.map((o) => ({ ...o, default: false })) } as PackSetting,
    ]);
    setLoadedPacks([hulkPack]);
    const identity = POOL_CARDS.find((card) => card.id === "01001a") as never;
    const state = new BuilderState();
    state.identity = identity;
    state.deck = {
      ...newDeck(identity, POOL_CARDS, "d", POOL_VERSION, "2026-01-01"),
      cards: [{ cardId: "x.hulk.02", quantity: 1 }],
    } as never;
    expect(switchedOffNote(state)).toMatch(/Switched off in Mod settings, left out when the game starts: x\.hulk\.02/);
  });
});

describe("a campaign launch", () => {
  const groot = preconDecks(POOL_VERSION).find((candidate) => (candidate.id as string).includes("groot"))!;

  it("leaves a switched-off card out of every seat's deck, by the host's values now", async () => {
    let on: Record<string, boolean> = { "01": false };
    const pack = hulk();
    const campaigns = new CampaignService({
      storage: new MemoryCampaignStorage(),
      campaignDeps: { pool: Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card])) },
      engineDeps: {} as never,
      installedPacks: () => [pack],
      settingValuesOf: () => ({ cards: on }),
      now: () => 1,
      newId: () => "run-1",
    });
    const stored = await campaigns.start({
      campaignId: "trors",
      seats: [{ identityCardId: groot.identityCardId, deck: groot }],
      poolVersion: POOL_VERSION,
      seed: 1,
    });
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
    const attempt = composed.attempt!;
    const holding: CampaignRecord = {
      ...composed,
      attempt: {
        ...attempt,
        input: {
          ...attempt.input,
          seats: attempt.input.seats.map((seat, index) =>
            index === 0 ? { ...seat, deck: [...seat.deck, "x.hulk.01" as never, "x.hulk.02" as never] } : seat,
          ),
        },
      },
    };
    const deckOf = (record: CampaignRecord): readonly string[] =>
      (campaigns.launchConfig(record).players[0] as { deck: readonly string[] }).deck;
    expect(deckOf(holding)).not.toContain("x.hulk.01");
    expect(deckOf(holding)).toContain("x.hulk.02");
    on = {};
    expect(deckOf(holding)).toContain("x.hulk.01");
  });
});

describe("GMW Fixes' changes become the run-start defaults", () => {
  const gmw = (settings: readonly PackSetting[]): PackRuntime => ({
    id: "gmw",
    version: "1.0.0",
    name: "GMW Fixes",
    requires: [],
    cards: [],
    abilities: {},
    decks: [],
    houseRule: { description: "x", enablesMode: "balanced" },
    settings,
  });
  const changes: PackSetting = {
    id: "balanced",
    kind: "checklist",
    label: "Optional changes",
    effect: { kind: "houseRuleScope" },
    options: [
      { value: "pirates", label: "Pirates", default: false, scope: { changes: ["spacePirates"] } },
      { value: "kree", label: "Kree", default: false, scope: { changes: ["kreeSupremacy", "trimStandard"] } },
    ],
  };

  it("are off by default, and an option that is on ticks its change", () => {
    expect(enabledModeChanges([gmw([changes])], "balanced", () => undefined)).toEqual([]);
    expect(enabledModeChanges([gmw([changes])], "balanced", () => ({ balanced: { kree: true } }))).toEqual([
      "kreeSupremacy",
      "trimStandard",
    ]);
    expect(enabledModeChanges([hulk()], "balanced", () => undefined)).toEqual([]);
  });

  it("reach the prompt's starting choice, which stays Normal and keeps every toggle changeable", () => {
    setLoadedPacks([gmw([changes])]);
    const defaults = balancedChangeDefaults(() => ({ balanced: { pirates: true, kree: true } }));
    const choice = startingChoice(defaults);
    expect(choice).toEqual({ balanced: false, toggles: ["spacePirates", "trimStandard", "kreeSupremacy"] });
    expect(startingChoice(["spacePirates", "unknown"]).toggles).toEqual(["spacePirates"]);
    expect(startingChoice()).toEqual({ balanced: false, toggles: [] });
    expect(balancedChangeDefaults(() => ({}))).toEqual([]);
  });
});
