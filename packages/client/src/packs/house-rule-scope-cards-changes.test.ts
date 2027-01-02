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
import { legalityModel, switchedOffNote } from "../scenes/deck-builder/model-deck.js";
import { checkRoomDecks, roomDeckOf } from "../live/room-deck.js";
import { withSwitchedOffReason } from "../view/campaign-briefing-model.js";
import { illegalDecksOf } from "@mc/engine";
import {
  balancedChangeDefaults,
  playersAsDealt,
  switchedOffCardsHeldBy,
  switchedOffRuleCards,
  withLoadedPacks,
} from "./game-packs.js";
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
    expect(out[0]).toEqual({ ...seats[0], deck: ["10002", "x.hulk.02"], ownList: seats[0]!.deck });
    // A list kept before (a card replaced for this game) is still the deck's own.
    const replaced = { ...seats[0]!, ownList: ["10002", "10003"] };
    expect(withoutOffCards([replaced], new Set(["x.hulk.01"]), () => undefined)[0]).toMatchObject({
      ownList: ["10002", "10003"],
    });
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
    expect(off.players[1]).toEqual({
      identityCardId: "10001a",
      deck: ["10002", "10002"],
      ownList: ["10002", "10002", "x.hulk.01"],
      aspects: ["protection"],
      deckId: "hulk-precon",
      deckName: "Hulk",
    });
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

describe("the deck as it will be dealt", () => {
  const baseDeck = (): ReturnType<typeof preconDecks>[number] => preconDecks(POOL_VERSION)[0]!;

  it("a room refuses a deck the host's switched-off cards would leave short, and says why", () => {
    const deck = roomDeckOf(baseDeck(), "Hero", [])!;
    const line = deck.cards.find((card) => card.quantity >= 1)!;
    const check = (switchedOffCards?: readonly string[]) =>
      checkRoomDecks({
        seats: [{ seat: "s1", deck }],
        allowed: [],
        loaded: [],
        basePool: POOL_CARDS,
        ...(switchedOffCards ? { switchedOffCards } : {}),
      })[0]!;
    expect(check()).toMatchObject({ ok: true });
    const refused = check([line.cardId]);
    expect(refused).toMatchObject({ ok: false, code: "illegal" });
    expect((refused as { reason: string }).reason).toMatch(/switch off .* left out at the start/);
  });

  it("the Briefing's refusal label says the switched-off cards were left out", () => {
    const record = {
      seats: [{ seatNumber: 1 }, { seatNumber: 2 }],
      attempt: { input: { seats: [{ deck: ["a", "x.hulk.01"] }, { deck: ["a"] }] } },
    } as never as CampaignRecord;
    const problems = new Map([
      [1, "Deck size"],
      [2, "Deck size"],
    ]);
    const out = withSwitchedOffReason(record, problems, new Set(["x.hulk.01"]));
    expect(out.get(1)).toMatch(/Deck size .*switched off in Mod settings/);
    expect(out.get(2)).toBe("Deck size");
    expect(withSwitchedOffReason(record, problems, new Set())).toBe(problems);
  });

  it("the deck check blocks when the dealt deck is illegal, and only notes it when it stays legal", () => {
    setLoadedPacks([hulk()]);
    const identity = POOL_CARDS.find((card) => card.id === "01001a") as never;
    const state = new BuilderState();
    state.identity = identity;
    state.deck = {
      ...newDeck(identity, POOL_CARDS, "d", POOL_VERSION, "2026-01-01"),
      cards: [{ cardId: "x.hulk.01", quantity: 1 }],
    } as never;
    state.now = () => 0;
    const legal = { value: { validation: { ok: true }, stats: {} }, fresh: true, failed: false };
    const short = {
      value: { validation: { ok: false, problems: [{ message: "The deck has 39 cards." }] }, stats: {} },
      fresh: true,
      failed: false,
    };
    state.deckRead = legal as never;
    // The default settings leave every card on: nothing is added.
    expect(legalityModel(state).text).not.toMatch(/Switched off/);
    const withOff = { ...CHECKLIST, options: CHECKLIST.options.map((o) => ({ ...o, default: false })) } as PackSetting;
    setLoadedPacks([hulk([withOff])]);
    state.dealtRead = legal as never;
    expect(legalityModel(state)).toMatchObject({
      ok: true,
      text: expect.stringMatching(/left out when the game starts/),
    });
    state.dealtRead = short as never;
    const blocked = legalityModel(state);
    expect(blocked.ok).toBe(false);
    expect(blocked.text).toMatch(/left out at the start, which leaves the deck not legal: The deck has 39 cards\./);
  });

  it("a precon seat that loses a switched-off card keeps its precon as deckId and still gets the rule's printing", () => {
    const seat = { starterDeckId: "hulk-precon" };
    const out = withoutOffCards([seat], new Set(["x.hulk.01"]), (id) => (id === "hulk-precon" ? PRECON : undefined));
    expect(out[0]).toMatchObject({ deckId: "hulk-precon", deckName: "Hulk", identityCardId: "10001a" });
    // A base starter deck id is never taken from a pack.
    expect(withoutOffCards([seat], new Set(["x.hulk.01"]), () => PRECON, new Set(["hulk-precon"]))[0]).toBe(seat);
    // With a house rule on, the converted seat is stamped with its printing by the precon's id.
    const rule = {
      ...hulk([]),
      id: "rule",
      houseRule: { description: "x", traitAdditions: [{ code: "10001a", traits: ["Tester"] }] },
      printings: [{ id: "x.rule.10001a", identityCardId: "10001a", name: "R" }],
    } as never as PackRuntime;
    setLoadedPacks([hulk(), rule]);
    const config = withLoadedPacks(
      { scenarioId: "rhino", difficulty: "standard", players: [seat], houseRules: ["rule"] } as never,
      () => ({ cards: { "01": false } }),
    );
    expect(config.players[0]).toMatchObject({ deckId: "hulk-precon", identityPrinting: "x.rule.10001a" });
  });
});

describe("table setup and the campaign deck edit see the dealt deck", () => {
  it("the real Hulk precon with its card switched off: as dealt it is a plain deck, judged by the engine", async () => {
    const { readFileSync, existsSync } = await import("node:fs");
    const dir = new URL("../../../../content-packs/community/hulk-angry-bf/", import.meta.url);
    if (!existsSync(new URL("pack.json", dir))) return;
    const read = (path: string): never => JSON.parse(readFileSync(new URL(path, dir), "utf8")) as never;
    const precon = read("decks/hulk-angry-bf-protection.json") as StarterDeck;
    const cards = ["01", "02", "03"].map((n) => read(`cards/x.hulk-angry-bf.${n}.json`));
    const pack: PackRuntime = {
      id: "hulk-angry-bf",
      version: "1",
      name: "Hulk",
      requires: [],
      cards,
      abilities: {},
      decks: [precon],
      houseRule: { description: "x" },
      settings: [
        {
          id: "cards",
          kind: "checklist",
          label: "Cards",
          effect: { kind: "houseRuleScope" },
          options: ["01", "02", "03"].map((n) => ({
            value: `c${n}`,
            label: n,
            scope: { cards: [`x.hulk-angry-bf.${n}`] },
          })),
        },
      ],
    };
    setLoadedPacks([pack]);
    const seat = { starterDeckId: precon.id as string };
    const off = { cards: { c01: false } };
    const [dealt] = playersAsDealt([seat], () => off);
    expect(dealt).toMatchObject({ deckId: precon.id, identityCardId: "10001a" });
    const deck = (dealt as unknown as { deck: string[] }).deck;
    expect(deck).not.toContain("x.hulk-angry-bf.01");
    expect(deck).toHaveLength(precon.cards.reduce((n, line) => n + line.quantity, 0) - 1);
    expect(switchedOffCardsHeldBy(seat, () => off)).toEqual(["x.hulk-angry-bf.01"]);
    expect(switchedOffCardsHeldBy(seat, () => ({}))).toEqual([]);
    // What the setup screen asks the engine: the dealt deck's verdict, with the pack's cards in the pool.
    const pool = [...POOL_CARDS, ...cards];
    const verdict = illegalDecksOf({
      players: [{ identityCardId: "10001a", aspects: ["protection"], deck } as never],
      cards: pool as never,
    });
    // The shipped precon holds 40 without the card, so it stays legal; one card fewer is refused, naming its size.
    expect(verdict).toEqual([]);
    const short = illegalDecksOf({
      players: [{ identityCardId: "10001a", aspects: ["protection"], deck: deck.slice(1) } as never],
      cards: pool as never,
    });
    expect(short[0]?.problems[0]?.message).toMatch(/39 cards/);
    expect(playersAsDealt([seat], () => ({}))[0]).toBe(seat);
  });

  it("the campaign deck edit asks the dealt verdict with the campaign's context, and checking is never Legal", () => {
    setLoadedPacks([
      hulk([{ ...CHECKLIST, options: CHECKLIST.options.map((o) => ({ ...o, default: false })) } as PackSetting]),
    ]);
    const identity = POOL_CARDS.find((card) => card.id === "01001a") as never;
    const state = new BuilderState();
    state.identity = identity;
    state.now = () => 0;
    state.deck = {
      ...newDeck(identity, POOL_CARDS, "d", POOL_VERSION, "2026-01-01"),
      cards: [{ cardId: "x.hulk.01", quantity: 1 }],
    } as never;
    state.deckRead = { value: { validation: { ok: true }, stats: {} }, fresh: true, failed: false } as never;
    // The dealt answer has not landed: the line says Checking, not Legal, and is not kept as the last verdict.
    state.dealtRead = { value: null, fresh: false, failed: false } as never;
    const pending = legalityModel(state);
    expect(pending.ok).toBe(false);
    expect(pending.text).toBe("Checking this deck…");
    expect(state.lastVerdictText).toBe("");
    // In a campaign the answer comes from the campaign op.
    state.campaign = { seatNumber: 1 } as never;
    state.campaignChecking = false;
    state.campaignModel = { validation: { ok: true }, editingDisabledReason: null, rows: [] } as never;
    state.dealtCampaignRead = {
      value: { ok: false, problems: [{ message: "The deck has 39 cards." }] },
      fresh: true,
      failed: false,
    } as never;
    const blocked = legalityModel(state);
    expect(blocked.ok).toBe(false);
    expect(blocked.text).toMatch(/not legal: The deck has 39 cards\./);
  });
});
