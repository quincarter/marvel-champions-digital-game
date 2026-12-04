/**
 * Issue #1186: a deck may seat an alternate printing of its identity (`HeroIdentityCard.alternatePrintings`). The seat
 * names it (`PlayerSetup.identityPrinting`), and setup puts the printing's record in the game's card pool, so the hero
 * face's stats, hand size, traits and abilities and the identity's hit points are the printing's throughout the game,
 * and a replay of the same config or log seats the same printing.
 */
import { cardId, trait, withIdentityPrinting, type AnyCard, type HeroIdentityCard } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { CampaignChoiceAnswer } from "./campaign/ops.js";
import { createCampaignLog, resolveBetweenGames, startGameFromLog } from "./campaign/runner.js";
import { unscriptedCards } from "./deck.js";
import { replay, sessionApply, startSession } from "./engine.js";
import type { PlayerId } from "./ids.js";
import { legalActions } from "./legal.js";
import { handSize, maxHitPoints } from "./query.js";
import { traitsOf } from "./select.js";
import { createGame, type GameSetupConfig } from "./setup.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import {
  DEFAULT_CARDS,
  DEFAULT_DECK,
  HERO,
  MAIN_SCHEME,
  TREACHERY,
  VILLAIN,
  defaultPick,
  run,
  settle,
} from "./testing/scenario.js";
import { cardsMatch } from "./unique.js";
import { P1 } from "./testing/wave3.js";
import { SYNTHETIC_CAMPAIGN, SYNTHETIC_CAMPAIGN_DEPS } from "./testing/campaign.js";

const MAIN_ACTION = stubAbility("hero.main-action", { trigger: { kind: "action" }, effects: [] });
const PRINTED_ACTION = stubAbility("hero-ff.lab-work", { trigger: { kind: "action" }, effects: [] });
const deps = depsOf(MAIN_ACTION, PRINTED_ACTION);

const IDENTITY: HeroIdentityCard = {
  ...HERO,
  hero: { ...HERO.hero, traits: [trait("Avenger")], abilities: [MAIN_ACTION.ref] },
  alternatePrintings: [
    { id: cardId("hero-guardian"), name: "Guardian", hero: { traits: [trait("Guardian")] } },
    {
      id: cardId("hero-ff"),
      name: "Future Foundation",
      hp: 14,
      hero: {
        faceName: "Hero (FF)",
        atk: 4,
        thw: 1,
        def: 3,
        handSize: 4,
        traits: [trait("Future Foundation")],
        abilities: [PRINTED_ACTION.ref],
      },
    },
    // A paired printing (The Thing's Guardian 01c/01d): its own alter-ego face, here with a hand size and traits of its
    // own; `alterEgo.id` names only its picture.
    {
      id: cardId("hero-paired"),
      name: "Paired",
      hero: { traits: [trait("Guardian")] },
      alterEgo: { id: cardId("hero-paired-ae"), handSize: 7, traits: [trait("Pilot")] },
    },
    // Another name on every face and another subtitle: as a card it matches no other printing of this identity.
    {
      id: cardId("hero-renamed"),
      name: "Renamed",
      subtitle: "Someone Else",
      hero: { faceName: "Renamed Hero" },
      alterEgo: { id: cardId("hero-renamed-ae"), faceName: "Renamed Alter-Ego" },
    },
  ],
};

const configOf = (identityPrinting?: string): GameSetupConfig => ({
  seed: 7,
  cards: [...DEFAULT_CARDS.filter((card) => card.id !== HERO.id), IDENTITY] as readonly AnyCard[],
  villainCardId: VILLAIN.id,
  mainSchemeCardId: MAIN_SCHEME.id,
  encounterDeck: Array.from({ length: 20 }, () => TREACHERY.id),
  players: [
    {
      identityCardId: IDENTITY.id,
      deck: DEFAULT_DECK,
      ...(identityPrinting !== undefined ? { identityPrinting: cardId(identityPrinting) } : {}),
    },
  ],
});

const setUp = (identityPrinting?: string): GameState => {
  const result = createGame(configOf(identityPrinting), deps);
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
};
const inHeroForm = (state: GameState): GameState =>
  run(settle(state, defaultPick, deps), { type: "changeForm", playerId: P1 });
const identityOf = (state: GameState, player: PlayerId = P1) =>
  state.players.find((p) => p.playerId === player)!.identity.instanceId;
const usable = (state: GameState): readonly string[] => {
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") return [];
  return actions.legal.flatMap((a) => (a.action.kind === "useAbility" ? [a.action.abilityId as string] : []));
};

describe("alternate identity printings (issue #1186)", () => {
  it("seats the main printing when the seat names none, as before", () => {
    const state = inHeroForm(setUp());
    expect(state.players[0]!.identityPrinting).toBeUndefined();
    expect(handSize(state, P1, deps)).toBe(HERO.hero.handSize);
    expect(maxHitPoints(state, identityOf(state), deps)).toBe(HERO.hp);
    expect(traitsOf(state, identityOf(state), deps)).toEqual(["AVENGER"]);
    expect(usable(state)).toContain("hero.main-action");
  });

  it("seats a printing that changes only traits", () => {
    const state = inHeroForm(setUp("hero-guardian"));
    expect(state.players[0]!.identityPrinting).toBe("hero-guardian");
    expect(traitsOf(state, identityOf(state), deps)).toEqual(["GUARDIAN"]);
    expect(handSize(state, P1, deps)).toBe(HERO.hero.handSize);
    expect(usable(state)).toContain("hero.main-action");
  });

  it("seats a whole hero face: stats, hand size, hit points, traits and its own ability, not the main one", () => {
    const state = inHeroForm(setUp("hero-ff"));
    const record = state.cardPool[IDENTITY.id] as HeroIdentityCard;
    expect(record.hero).toMatchObject({ faceName: "Hero (FF)", atk: 4, thw: 1, def: 3 });
    expect(record.alterEgo).toEqual(IDENTITY.alterEgo);
    expect(handSize(state, P1, deps)).toBe(4);
    expect(maxHitPoints(state, identityOf(state), deps)).toBe(14);
    expect(traitsOf(state, identityOf(state), deps)).toEqual(["FUTURE FOUNDATION"]);
    expect(usable(state)).toContain("hero-ff.lab-work");
    expect(usable(state)).not.toContain("hero.main-action");
  });

  it("seats a paired printing's alter-ego face while in alter-ego form, and its hero face after the flip", () => {
    const start = settle(setUp("hero-paired"), defaultPick, deps);
    const record = start.cardPool[IDENTITY.id] as HeroIdentityCard;
    expect(record.alterEgo).toEqual({ ...IDENTITY.alterEgo, handSize: 7, traits: [trait("Pilot")] });
    expect(traitsOf(start, identityOf(start), deps)).toEqual(["PILOT"]);
    expect(handSize(start, P1, deps)).toBe(7);
    const flipped = run(start, { type: "changeForm", playerId: P1 });
    expect(traitsOf(flipped, identityOf(flipped), deps)).toEqual(["GUARDIAN"]);
    expect(handSize(flipped, P1, deps)).toBe(HERO.hero.handSize);
    // A printing without an alter-ego face keeps the main one.
    const guardian = settle(setUp("hero-guardian"), defaultPick, deps);
    expect((guardian.cardPool[IDENTITY.id] as HeroIdentityCard).alterEgo).toEqual(IDENTITY.alterEgo);
    expect(handSize(guardian, P1, deps)).toBe(HERO.alterEgo.handSize);
  });

  it("replays a paired printing through a flip: the saved log keeps the printing and its alter-ego face", () => {
    let session = startSession(settle(setUp("hero-paired"), defaultPick, deps));
    const step = sessionApply(session, { type: "changeForm", playerId: P1 }, deps);
    if (!step.ok) throw new Error(step.error.message);
    session = step.session;
    const saved = JSON.parse(JSON.stringify(session.log)) as typeof session.log;
    const replayed = replay(saved, deps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
    expect(replayed.ok && replayed.state.players[0]!.identityPrinting).toBe("hero-paired");
    expect(replayed.ok && (replayed.state.cardPool[IDENTITY.id] as HeroIdentityCard).alterEgo.handSize).toBe(7);
  });

  it("refuses two seats with one identity in two printings, whatever names the printings carry", () => {
    // RRG 1.8 "Unique Icon": players cannot choose identities that match. Seen as cards, the two printings do not.
    const ff = withIdentityPrinting(IDENTITY, "hero-ff")!;
    const renamed = withIdentityPrinting(IDENTITY, "hero-renamed")!;
    expect(cardsMatch(ff, renamed)).toBe(false);
    const twoSeats = (...printings: (string | undefined)[]): GameSetupConfig => ({
      ...configOf(),
      players: printings.map((printing) => ({
        identityCardId: IDENTITY.id,
        deck: DEFAULT_DECK,
        ...(printing !== undefined ? { identityPrinting: cardId(printing) } : {}),
      })),
    });
    const result = createGame(twoSeats("hero-ff", "hero-renamed"), deps);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error.code).toBe("duplicate_unique_card");
    expect(!result.ok && result.error.message).toMatch(
      /already chosen by p1.*p2 cannot play the same hero, in any printing/,
    );
    // The main printing and an alternate one are one identity too, either way round.
    for (const pair of [
      [undefined, "hero-renamed"],
      ["hero-renamed", undefined],
    ]) {
      const refused = createGame(twoSeats(...pair), deps);
      expect(!refused.ok && refused.error.code).toBe("duplicate_unique_card");
    }
  });

  it("refuses a printing the identity does not have", () => {
    const result = createGame(configOf("hero-nope"), deps);
    expect(!result.ok && result.error.message).toMatch(/has no printing hero-nope/);
  });

  it("replays with the same printing: a saved config sets up the same game, and the log replays to the same state", () => {
    const saved = JSON.parse(JSON.stringify(configOf("hero-ff"))) as GameSetupConfig;
    const again = createGame(saved, deps);
    expect(again.ok && again.state).toEqual(setUp("hero-ff"));

    let session = startSession(settle(setUp("hero-ff"), defaultPick, deps));
    const step = sessionApply(session, { type: "changeForm", playerId: P1 }, deps);
    if (!step.ok) throw new Error(step.error.message);
    session = step.session;
    const replayed = replay(session.log, deps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
    expect(replayed.ok && handSize(replayed.state, P1, deps)).toBe(4);
  });
});

describe("alternate identity printings: playability and campaigns (issue #1186)", () => {
  const deck = { identityCardId: IDENTITY.id, aspects: [], cards: [] };
  const pool = [IDENTITY];

  it("judges a deck's scripting on its chosen printing's abilities", () => {
    const mainOnly = depsOf(MAIN_ACTION);
    expect(unscriptedCards(deck, pool, mainOnly)).toEqual([]);
    expect(unscriptedCards({ ...deck, identityPrinting: cardId("hero-ff") }, pool, mainOnly)).toEqual([IDENTITY.id]);
    const printedOnly = depsOf(PRINTED_ACTION);
    expect(unscriptedCards({ ...deck, identityPrinting: cardId("hero-ff") }, pool, printedOnly)).toEqual([]);
    expect(unscriptedCards(deck, pool, printedOnly)).toEqual([IDENTITY.id]);
    // A printing the identity does not have cannot be seated.
    expect(unscriptedCards({ ...deck, identityPrinting: cardId("hero-nope") }, pool, deps)).toEqual([IDENTITY.id]);
  });

  it("keeps a campaign seat's printing in the log and hands it to the game's input", () => {
    const seat = (n: number, identityPrinting?: string) => ({
      seatNumber: n,
      identityCardId: cardId(`syn-hero-${n === 1 ? "one" : "two"}`),
      deck: { identityCardId: cardId(`syn-hero-${n === 1 ? "one" : "two"}`), aspects: [], cards: [] },
      ...(identityPrinting ? { identityPrinting: cardId(identityPrinting) } : {}),
    });
    const modes = { campaign: { campaignId: SYNTHETIC_CAMPAIGN.campaignId } };
    let log = createCampaignLog(SYNTHETIC_CAMPAIGN, {
      id: "printing",
      seats: [seat(1, "syn-hero-one-ff"), seat(2)],
      modes,
      poolVersion: "t",
      seed: 1,
    });
    expect(log.seats.map((one) => one.identityPrinting)).toEqual(["syn-hero-one-ff", undefined]);
    const answers: CampaignChoiceAnswer[] = [];
    for (let guard = 0; ; guard++) {
      const step = resolveBetweenGames(SYNTHETIC_CAMPAIGN, log, SYNTHETIC_CAMPAIGN_DEPS, modes, answers);
      if (step.kind === "done") {
        log = step.value;
        break;
      }
      if (guard > 8) throw new Error("the runner kept asking");
      const { instructionId, slot, seatNumber, options } = step.choice;
      answers.push({ instructionId, slot, seatNumber, picked: options.slice(0, 1) });
    }
    const start = startGameFromLog(SYNTHETIC_CAMPAIGN, log);
    expect(start.input.seats.map((one) => one.identityPrinting)).toEqual(["syn-hero-one-ff", undefined]);
  });
});
