import { afterEach, describe, expect, test } from "vitest";
import { validateDeck, type CampaignDeckContext } from "@mc/engine";
import type { AnyCard } from "@mc/content";
import { POOL_CARDS, POOL_DEPS, POOL_PACKS, POOL_VERSION, currentPool } from "../content/pool.js";
import { campaignPool } from "../content/campaign-pool.js";
import { setOpenRunPacks } from "../campaign/run-packs.js";
import { setLoadedPacks } from "../packs/pack-registry.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import {
  DEFAULT_POOL_SORT,
  browsablePool,
  identityOptions,
  legalityOf,
  newDeck,
  packFilterChoices,
  traitFilterChoices,
} from "./deck-builder-model.js";
import { againstVillainOf, fromYourGamesOf, type DeckInsights } from "./deck-insights.js";
import { verdictOf } from "./deck-list-model.js";
import { deckStatsOf } from "./deck-stats.js";
import { PoolHost, sourceOfSpec } from "./pool-host.js";
import { POOL_STATS_NAMES } from "./player-stats-names.js";
import { loadSpanishSearch } from "./spanish-search.js";

const base = { cards: () => POOL_CARDS, deps: () => POOL_DEPS };
const hero = identityOptions(POOL_CARDS).find((c) => c.name === "Spider-Man")!;
const deck = { ...newDeck(hero, POOL_CARDS, "d1", POOL_VERSION, "2026-01-01"), aspects: ["justice" as const] };
const idOf = (card: AnyCard): string => card.id as string;

describe("PoolHost answers what the screens used to work out", () => {
  const host = new PoolHost(base);

  test("decksPool: a pack term reads the pack's name, in Spanish too", async () => {
    expect(await loadSpanishSearch("es")).toBe(true);
    const packs = POOL_PACKS.map((pack) => ({
      code: pack.code as string,
      name: pack.name,
      cycleId: pack.cycleId as string,
      cycleName: pack.cycleId as string,
    }));
    const listed = (value: string) =>
      host.run("decksPool", {
        identityId: hero.id as string,
        deck,
        filter: { lang: "es", clauses: [{ field: "pack", op: ":", values: [value] }] },
        packs,
        ranking: null,
        deckListOnly: false,
        byCost: false,
      }).ids;
    expect(listed("most wanted").length).toBeGreaterThan(0);
    expect(listed("buscados")).toEqual(listed("most wanted"));
    expect(listed("básica")).toEqual(listed("core set"));
  });

  test("decksPool: the deck pool, filtered, ranked and sorted by cost", () => {
    const filter = { aspect: "justice" as const };
    const plain = host.run("decksPool", {
      identityId: hero.id as string,
      deck,
      filter,
      packs: [],
      ranking: null,
      deckListOnly: false,
      byCost: false,
    });
    expect(plain.ids).toEqual(browsablePool(POOL_CARDS, hero, deck.aspects, filter).map(idOf));
    const inDeck = host.run("decksPool", {
      identityId: hero.id as string,
      deck,
      filter: {},
      packs: [],
      ranking: null,
      deckListOnly: true,
      byCost: false,
    });
    const held = new Set(deck.cards.map((line) => line.cardId as string));
    expect(inDeck.ids.every((id) => held.has(id))).toBe(true);
    const byCost = host.run("decksPool", {
      identityId: hero.id as string,
      deck,
      filter,
      packs: [],
      ranking: null,
      deckListOnly: false,
      byCost: true,
    });
    const cost = (id: string): number => {
      const card = POOL_CARDS.find((c) => idOf(c) === id)! as unknown as { cost?: number };
      return card.cost ?? Number.POSITIVE_INFINITY;
    };
    const costs = byCost.ids.map(cost);
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
    expect([...byCost.ids].sort()).toEqual([...plain.ids].sort());
  });

  test("games: the suggestions and the deck's listed ids equal the functions they replaced", () => {
    const insights: DeckInsights = { heroes: {}, decks: {}, villains: {} };
    const own = new PoolHost(base);
    own.setBlob("insights", insights, 1);
    const held = deck.cards.map((line) => line.cardId as string);
    const answer = own.run("games", {
      insights: 1,
      identityId: hero.id as string,
      deck,
      against: { villain: "Rhino", own: true },
      againstInsights: null,
      listed: true,
    });
    expect(answer.view).toEqual(fromYourGamesOf(insights, hero.id as string, held, deck.aspects, POOL_STATS_NAMES));
    expect(answer.against).toEqual(
      againstVillainOf(insights, "Rhino", hero.id as string, held, deck.aspects, POOL_STATS_NAMES),
    );
    expect(answer.listed).toEqual(browsablePool(POOL_CARDS, hero, deck.aspects, {}).map(idOf));
  });

  test("stats, campaign, verdicts and choices equal deckStatsOf, validateDeck, verdictOf and the filter choices", () => {
    expect(host.run("deckState", { deck })).toEqual({
      validation: legalityOf(deck, POOL_CARDS),
      stats: deckStatsOf(deck, POOL_CARDS),
    });
    const context = { grantedCardIds: [], optionalGrantCardIds: [] } as unknown as CampaignDeckContext;
    expect(host.run("campaign", { deck, context })).toEqual(validateDeck(deck, POOL_CARDS, { campaign: context }));
    expect(host.run("verdicts", { decks: [deck] })).toEqual([verdictOf(deck, POOL_CARDS, POOL_VERSION, POOL_DEPS)]);
    const filter = { type: "event" as const };
    const choices = host.run("choices", { identityId: hero.id as string, aspects: deck.aspects, filter, packs: [] });
    expect(choices.traits).toEqual(traitFilterChoices(POOL_CARDS, hero, deck.aspects, filter, []));
    expect({ packs: choices.packs, cycles: choices.cycles }).toEqual(
      (({ packs, cycles }) => ({ packs, cycles }))(packFilterChoices(POOL_CARDS, hero, deck.aspects, filter, [])),
    );
    expect(host.run("builder", { ...builderArgs(), filter }).ids).toEqual(
      browsablePool(POOL_CARDS, hero, deck.aspects, filter, DEFAULT_POOL_SORT, [], new Set()).map(idOf),
    );
  });

  test("a refusal cache is per pool: the same deck against another pool is asked again", () => {
    const args = { identityId: hero.id as string, deck, rules: { signature: "standard" as const, copyLimits: false } };
    const id = deck.cards[0]!.cardId as string;
    const a = new PoolHost(base).run("refusals", { ...args, ids: [id] });
    const other = [...POOL_CARDS];
    const b = new PoolHost({ cards: () => other, deps: () => POOL_DEPS }).run("refusals", { ...args, ids: [id] });
    expect(b).toEqual(a);
  });
});

function builderArgs() {
  return {
    identityId: hero.id as string,
    deck,
    filter: {},
    sort: DEFAULT_POOL_SORT,
    packs: [],
    held: [],
    hideSignature: false,
    searched: false,
    ranking: null,
    removed: null,
    prohibited: null,
  };
}

const card = (id: string, name = id): AnyCard => ({ id, name, type: "event" }) as unknown as AnyCard;
const pack = (id: string, cards: readonly AnyCard[], version = "1.0.0"): PackRuntime =>
  ({ id, version, name: id, requires: [], cards, abilities: {}, decks: [] }) as unknown as PackRuntime;

describe("sourceOfSpec builds the pool the app builds", () => {
  afterEach(() => {
    setLoadedPacks([]);
    setOpenRunPacks([]);
  });

  test("the base game alone for no spec, and the loaded packs' pool for a spec with packs", () => {
    const { set, source } = sourceOfSpec();
    expect(source.cards()).toBe(POOL_CARDS);
    const loaded = [pack("hero", [card("x.hero.01a", "Hero")])];
    set({ key: "k1", loaded, run: null });
    setLoadedPacks(loaded);
    expect(source.cards().map(idOf).sort()).toEqual(currentPool().map(idOf).sort());
  });

  test("a campaign run's own copies win, and an installed pack that clashes with the run is left out", () => {
    const installed = [
      pack("hero", [card("x.hero.01a", "Hero v2"), card("x.hero.02")], "2.0.0"),
      pack("other", [card("x.other.01")]),
    ];
    const run = [pack("hero", [card("x.hero.01a", "Hero v1")], "1.0.0")];
    setLoadedPacks(installed);
    setOpenRunPacks(run);
    const { set, source } = sourceOfSpec();
    set({ key: "k2", loaded: installed, run });
    const here = source.cards();
    expect(here.map(idOf).sort()).toEqual(campaignPool().map(idOf).sort());
    expect(here.find((c) => idOf(c) === "x.hero.01a")?.name).toBe("Hero v1");
    expect(here.some((c) => idOf(c) === "x.hero.02")).toBe(false);
    expect(here.some((c) => idOf(c) === "x.other.01")).toBe(true);
  });
});

describe("the offer the worker answers under (issue #1443 §1)", () => {
  const teamUp = {
    ...POOL_CARDS.find((card) => card.type === "event" && (card as { aspect?: string }).aspect === "basic")!,
    id: "x.fan-ff.team-up",
    name: "Light It Up",
    keywords: [{ name: "teamUp", names: ["Human Torch", "The Thing"] }],
  } as unknown as AnyCard;
  const cards = [...POOL_CARDS, teamUp];
  const asked = (offer?: { lifts?: object }) =>
    new PoolHost({ cards: () => cards, deps: () => POOL_DEPS, offer: () => offer as never }).run("decksPool", {
      identityId: hero.id as string,
      deck,
      filter: {},
      packs: [],
      ranking: null,
      deckListOnly: false,
      byCost: false,
    }).ids;

  test("a lifted Team-Up card is listed, and not without the lift", () => {
    expect(asked()).not.toContain(teamUp.id);
    expect(asked({ lifts: { off: { [teamUp.id as string]: ["teamUp"] } } })).not.toContain(teamUp.id);
    expect(asked({ lifts: { on: { [teamUp.id as string]: ["teamUp"] } } })).toContain(teamUp.id);
  });

  test("the deck's verdict warns, and stays legal, when the setting is off", () => {
    const withCard = { ...deck, cards: [...deck.cards, { cardId: teamUp.id, quantity: 1 }] } as never;
    const answer = new PoolHost({
      cards: () => cards,
      deps: () => POOL_DEPS,
      offer: () => ({ lifts: { off: { [teamUp.id as string]: ["teamUp"] } } }),
    }).run("deckState", { deck: withCard });
    expect((answer.validation.warnings ?? []).map((w) => w.code)).toContain("pack_setting_off");
  });
});
