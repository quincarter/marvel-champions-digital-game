import { describe, expect, it } from "vitest";
import { CORE_CARDS, cardId, encounterSetId, type AnyCard, type PlayModes, type PlayerCard } from "@mc/content";
import type {
  CampaignDefinition,
  CampaignGameResult,
  CampaignGrant,
  CampaignLog,
  HeroSwitchKeepGrants,
} from "../campaign.js";
import { heroSwitchOffersOf, switchSeatHero } from "./hero-switch.js";
import { applyCampaignResult, createCampaignLog, resolveBetweenGames } from "./runner.js";

/** `offerHeroSwitch` and `seatPlays`: a booklet's "a player may switch their hero with Namor for the rest of the campaign". */
const NAMOR = "x.fant.01a";
const modes: PlayModes = { campaign: { campaignId: "test-switch" as never } };
const deps = { pool: [] };
const cite = "test p. 1";
const flag = (id: string, when: object) => ({
  id,
  text: id,
  citation: cite,
  when,
  step: { kind: "betweenGames", ops: [{ kind: "setField", field: "flag", value: { kind: "const", value: true } }] },
});

const definition = {
  campaignId: "test-switch",
  version: "1",
  logFields: [
    { id: "hp", label: "HP", scope: "perSeat", type: { kind: "number", min: 0 }, citation: cite },
    { id: "obligations", label: "Notes", scope: "perSeat", type: { kind: "text" }, citation: cite },
    { id: "flag", label: "No Namor", scope: "shared", type: { kind: "flag" }, citation: cite },
  ],
  graph: {
    kind: "linear",
    nodes: [
      {
        id: "one",
        label: "One",
        scenario: { kind: "fixed", scenarioId: "s1" },
        setup: [],
        victory: [
          {
            id: "t.one.offer",
            text: "Add the Namor hero pack. A player may switch.",
            citation: cite,
            step: {
              kind: "betweenGames",
              ops: [
                { kind: "offerHeroSwitch", seat: "each", identity: NAMOR, record: [{ field: "hp", value: 11 }] },
                { kind: "offerHeroSwitch", seat: "each", identity: NAMOR },
              ],
            },
          },
        ],
      },
      {
        id: "two",
        label: "Two",
        scenario: { kind: "fixed", scenarioId: "s2" },
        setup: [flag("t.two.nonamor", { kind: "not", of: { kind: "seatPlays", identity: "x.fant.01" } })],
        victory: [],
      },
    ],
  },
  loss: { retry: "free", retryBaseline: "nodeStart", citation: cite },
} as unknown as CampaignDefinition;

const deck = (identity: string) => ({ identityCardId: cardId(identity), aspects: ["justice" as const], cards: [] });

function afterOffer(): CampaignLog {
  const log = createCampaignLog(definition, {
    id: "t",
    seats: [
      { seatNumber: 1, identityCardId: cardId("hero-a"), deck: deck("hero-a") },
      { seatNumber: 2, identityCardId: cardId("hero-b"), deck: deck("hero-b") },
    ],
    modes,
    poolVersion: "t",
    seed: 3,
  } as never);
  const settle = <T>(r: { kind: string; value?: T }): T => {
    if (r.kind !== "done") throw new Error("asked");
    return r.value as T;
  };
  const composed = settle(resolveBetweenGames(definition, log, deps, modes, []));
  const won: CampaignGameResult = {
    nodeId: "one",
    outcome: "won",
    records: [],
    removedFromCampaign: [],
    logWrites: [],
    expiringGrants: [],
  };
  return settle(applyCampaignResult(definition, composed, won, { at: 1 }, deps, []));
}

describe("offerHeroSwitch", () => {
  it("offers the hero to every seat once, with the record the booklet gives", () => {
    const log = afterOffer();
    expect(heroSwitchOffersOf(log, 1)).toEqual([{ identityCardId: NAMOR, record: [{ field: "hp", value: 11 }] }]);
    expect(heroSwitchOffersOf(log, 2)).toHaveLength(1);
  });

  it("changes nothing until a seat takes it; taking it swaps identity and deck, clears the old hero's fields and writes the record", () => {
    const log = afterOffer();
    const withOld: CampaignLog = {
      ...log,
      seats: log.seats.map((seat) =>
        seat.seatNumber === 1
          ? {
              ...seat,
              fields: { ...seat.fields, obligations: { kind: "text", value: "old" } },
              grants: [{ cardId: cardId("g") } as never],
            }
          : seat,
      ),
    };
    const switched = switchSeatHero(definition, withOld, 1, deck(NAMOR), []);
    const [one, two] = switched.seats;
    expect(one).toMatchObject({ identityCardId: NAMOR, grants: [], fields: { hp: { kind: "number", value: 11 } } });
    expect(one!.deck.identityCardId).toBe(NAMOR);
    expect(one!.heroSwitchOffers).toBeUndefined();
    expect(two!.identityCardId).toBe("hero-b");
    // Namor is taken now, so the other seat's offer of him is withdrawn.
    expect(two!.heroSwitchOffers).toBeUndefined();
  });

  it("refuses a second seat the same unique hero, without changing the log, and keeps its other offers", () => {
    const log = afterOffer();
    const both: CampaignLog = {
      ...log,
      seats: log.seats.map((seat) =>
        seat.seatNumber === 2
          ? { ...seat, heroSwitchOffers: [...seat.heroSwitchOffers!, { identityCardId: cardId("x.other.01a") }] }
          : seat,
      ),
    };
    const first = switchSeatHero(definition, both, 1, deck(NAMOR), []);
    expect(first.seats[0]!.identityCardId).toBe(NAMOR);
    // Seat 2's Namor offer is withdrawn, its other offer stays.
    expect(first.seats[1]!.heroSwitchOffers).toEqual([{ identityCardId: "x.other.01a" }]);
    // Had seat 2 still held the offer (an old save), taking it is refused and nothing changes.
    const stale: CampaignLog = {
      ...first,
      seats: first.seats.map((seat) => (seat.seatNumber === 2 ? both.seats[1]! : seat)),
    };
    const before = structuredClone(stale);
    expect(heroSwitchOffersOf(stale, 2)).toEqual([{ identityCardId: "x.other.01a" }]);
    expect(() => switchSeatHero(definition, stale, 2, deck(NAMOR), [])).toThrow(/seat 1 already plays/);
    expect(stale).toEqual(before);
  });

  it("judges the match by the cards' names when the pool has them (RRG 1.8 Unique Icon)", () => {
    const log = afterOffer();
    const hero = (id: string, name: string, alterEgo: string) =>
      ({ id: cardId(id), type: "hero_identity", name, unique: true, alterEgo: { faceName: alterEgo } }) as AnyCard;
    // Another printing of the same character under a different card id still matches seat 1's hero.
    const pool = [hero("hero-a", "Namor", "Namor McKenzie"), hero(NAMOR, "Namor", "Namor McKenzie")];
    expect(heroSwitchOffersOf(log, 2, pool)).toEqual([]);
    expect(() => switchSeatHero(definition, log, 2, deck(NAMOR), pool)).toThrow(/seat 1 already plays/);
  });

  it("keeps the deck's identity printing on the switched seat, and drops the old hero's", () => {
    const log = afterOffer();
    const old: CampaignLog = {
      ...log,
      seats: log.seats.map((seat) =>
        seat.seatNumber === 1 ? { ...seat, identityPrinting: cardId("old-print") } : seat,
      ),
    };
    const chosen = switchSeatHero(definition, old, 1, { ...deck(NAMOR), identityPrinting: cardId("x.fant.01b") }, []);
    expect(chosen.seats[0]!.identityPrinting).toBe("x.fant.01b");
    const plain = switchSeatHero(definition, old, 1, deck(NAMOR), []);
    expect(plain.seats[0]!.identityPrinting).toBeUndefined();
  });

  it("refuses a hero nobody offered, an unknown seat and a composed game", () => {
    const log = afterOffer();
    expect(() => switchSeatHero(definition, log, 1, deck("x.fant.09a"), [])).toThrow(/no open offer/);
    expect(() => switchSeatHero(definition, log, 7, deck(NAMOR), [])).toThrow(/no seat 7/);
    const attempt = { ...log, attempt: {} as never };
    expect(() => switchSeatHero(definition, attempt, 1, deck(NAMOR), [])).toThrow(/composed game/);
  });

  it("seatPlays reads true once a seat is Namor, whichever face the definition names", () => {
    const run = (log: CampaignLog) => {
      const composed = resolveBetweenGames(definition, log, deps, modes, []);
      if (composed.kind !== "done") throw new Error("asked");
      return composed.value.shared.flag;
    };
    const before = afterOffer();
    expect(run(before)).toMatchObject({ kind: "flag", value: true });
    expect(run(switchSeatHero(definition, before, 1, deck(NAMOR), []))).toBeUndefined();
  });
});

/**
 * `keepGrants`: which campaign-added cards follow a switching seat. An engine reading the pack chooses (no official
 * source covers a mid-campaign switch; MC10 p. 3 keeps added cards "for the rest of the campaign").
 */
describe("offerHeroSwitch keepGrants", () => {
  const SPIDER_MAN = "01001a";
  const playerWhere = (predicate: (card: PlayerCard) => boolean): PlayerCard => {
    const found = CORE_CARDS.find(
      (card): card is PlayerCard => "aspect" in card && card.specificTo === undefined && predicate(card as PlayerCard),
    );
    if (!found) throw new Error("no Core card matches");
    return found;
  };
  const plain = (aspect: string) => (c: PlayerCard) => c.aspect === aspect && !c.unique && c.deckLimit === 3;
  const justice = playerWhere(plain("justice"));
  const justiceFull = playerWhere((c) => plain("justice")(c) && c.id !== justice.id);
  const basic = playerWhere(plain("basic"));
  const aggression = playerWhere(plain("aggression"));
  const otherSignature = playerWhere(
    (c) => (c.aspect as string).startsWith("hero:") && c.aspect !== `hero:${SPIDER_MAN}`,
  );
  const campaignCard = {
    ...basic,
    id: cardId("x-campaign-reward"),
    name: "Campaign Reward",
    specificTo: { kind: "campaign", encounterSetId: encounterSetId("x-campaign-set") },
  } as AnyCard;
  const pool: readonly AnyCard[] = [...CORE_CARDS, campaignCard];
  const grant = (card: AnyCard, extra: Partial<CampaignGrant> = {}): CampaignGrant => ({
    cardId: card.id,
    permanence: "campaign",
    grantedAtNodeId: "one",
    ...extra,
  });
  const grants = [
    grant(justice),
    grant(basic, { leftOut: true, optional: true }),
    grant(aggression),
    grant(otherSignature),
    grant(justiceFull),
    grant(campaignCard),
  ];
  const newDeck = {
    identityCardId: cardId(SPIDER_MAN),
    aspects: ["justice" as const],
    cards: [{ cardId: justiceFull.id, quantity: 3 }],
  };
  const switchWith = (keepGrants?: HeroSwitchKeepGrants) => {
    const log = afterOffer();
    const ready: CampaignLog = {
      ...log,
      seats: log.seats.map((seat) =>
        seat.seatNumber === 1
          ? {
              ...seat,
              grants,
              heroSwitchOffers: [{ identityCardId: cardId(SPIDER_MAN), ...(keepGrants ? { keepGrants } : {}) }],
            }
          : seat,
      ),
    };
    return switchSeatHero(definition, ready, 1, newDeck, pool).seats[0]!;
  };

  it('"legal" (the default) keeps what the new deck may hold and adds it to the deck', () => {
    const seat = switchWith();
    // Another hero's card and a fourth copy of a full title are dropped. The off-aspect card stays: granted copies are
    // exempt from the aspect restriction (MC27 p. 22). The campaign card stays.
    expect(seat.grants.map((g) => g.cardId)).toEqual([justice.id, basic.id, aggression.id, campaignCard.id]);
    expect(seat.grants[1]).toMatchObject({ leftOut: true, optional: true });
    // The copy the player left out stays out of the list.
    expect(seat.deck.cards).toEqual([
      { cardId: justiceFull.id, quantity: 3 },
      { cardId: justice.id, quantity: 1 },
      { cardId: aggression.id, quantity: 1 },
      { cardId: campaignCard.id, quantity: 1 },
    ]);
    expect(switchWith("legal")).toEqual(seat);
  });

  it('"legal" drops a campaign card that matches the new identity (unique)', () => {
    const log = afterOffer();
    const peter = { ...campaignCard, id: cardId("x-peter"), name: "Peter Parker", unique: true } as AnyCard;
    const ready: CampaignLog = {
      ...log,
      seats: log.seats.map((seat) =>
        seat.seatNumber === 1
          ? { ...seat, grants: [grant(peter)], heroSwitchOffers: [{ identityCardId: cardId(SPIDER_MAN) }] }
          : seat,
      ),
    };
    expect(switchSeatHero(definition, ready, 1, newDeck, [...pool, peter]).seats[0]!.grants).toEqual([]);
  });

  it('"none" drops every grant and leaves the built deck as it is', () => {
    const seat = switchWith("none");
    expect(seat.grants).toEqual([]);
    expect(seat.deck.cards).toEqual(newDeck.cards);
  });

  it('"all" keeps every grant, legal or not', () => {
    const seat = switchWith("all");
    expect(seat.grants).toEqual(grants);
    expect(seat.deck.cards).toEqual([
      { cardId: justiceFull.id, quantity: 4 },
      { cardId: justice.id, quantity: 1 },
      { cardId: aggression.id, quantity: 1 },
      { cardId: otherSignature.id, quantity: 1 },
      { cardId: campaignCard.id, quantity: 1 },
    ]);
  });

  it('"legal" keeps a card its pack limits to this campaign, and drops one limited to another (#1443 §1)', () => {
    const mine = { ...basic, id: cardId("x-limited-here"), name: "Here", limitedTo: { campaign: "test-switch" } };
    const theirs = { ...basic, id: cardId("x-limited-there"), name: "There", limitedTo: { campaign: "elsewhere" } };
    const log = afterOffer();
    const ready: CampaignLog = {
      ...log,
      seats: log.seats.map((seat) =>
        seat.seatNumber === 1
          ? {
              ...seat,
              grants: [grant(mine as AnyCard), grant(theirs as AnyCard)],
              heroSwitchOffers: [{ identityCardId: cardId(SPIDER_MAN) }],
            }
          : seat,
      ),
    };
    const seat = switchSeatHero(definition, ready, 1, newDeck, [...pool, mine, theirs] as AnyCard[]).seats[0]!;
    expect(seat.grants.map((g) => g.cardId)).toEqual([mine.id]);
  });

  it("the op carries keepGrants onto the offer", () => {
    const keeping = {
      ...definition,
      graph: {
        ...definition.graph,
        nodes: definition.graph.nodes.map((node) =>
          node.id === "one"
            ? {
                ...node,
                victory: [
                  {
                    id: "t.one.keep",
                    text: "switch",
                    citation: cite,
                    step: {
                      kind: "betweenGames",
                      ops: [{ kind: "offerHeroSwitch", seat: "each", identity: NAMOR, keepGrants: "none" }],
                    },
                  },
                ],
              }
            : node,
        ),
      },
    } as unknown as CampaignDefinition;
    const log = createCampaignLog(keeping, {
      id: "t",
      seats: [{ seatNumber: 1, identityCardId: cardId("hero-a"), deck: deck("hero-a") }],
      modes,
      poolVersion: "t",
      seed: 3,
    } as never);
    const composed = resolveBetweenGames(keeping, log, deps, modes, []);
    if (composed.kind !== "done") throw new Error("asked");
    const won = {
      nodeId: "one",
      outcome: "won",
      records: [],
      removedFromCampaign: [],
      logWrites: [],
      expiringGrants: [],
    };
    const after = applyCampaignResult(keeping, composed.value, won as CampaignGameResult, { at: 1 }, deps, []);
    if (after.kind !== "done") throw new Error("asked");
    expect(heroSwitchOffersOf(after.value, 1)).toEqual([{ identityCardId: NAMOR, keepGrants: "none" }]);
  });
});
