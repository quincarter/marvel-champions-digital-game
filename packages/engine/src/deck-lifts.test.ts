/**
 * Deck builder availability (issue #1443 §1): a pack toggle's `deckBuilderAvailability` effect lifts limits on the
 * pack's own cards (`DeckLiftSettings`), and a pack may limit a card to a campaign or identities (`limitedTo`).
 * Synthetic cards shaped like DesignHacker's Fantastic Four player cards: a Team-Up event, a FANTASTIC FOUR ally
 * ("Play only if your identity has the FANTASTIC FOUR trait") and a PSIONIC upgrade the setting leaves alone.
 *
 * The owner's calls (#1443 §1): 1a a pack-declared limit is a real limit for a new deck (the builder stops offering the
 * card); 2a the switch lifts the Team-Up name check and the identity-trait play check for the cards it names; 3a a deck
 * that breaks a limit the switch would lift, with the switch off, or a pack limit added later, is warned and stays
 * playable; determinism: a game records each seat's lifts and its play check reads that record.
 */
import { trait, type AnyCard, type CardId, type DeckContents, type HeroIdentityCard } from "@mc/content";
import { describe, expect, it } from "vitest";
import {
  cardLegalForIdentity,
  cardOfferedToDeck,
  deckLiftsForDeck,
  deckLiftSettingsProblem,
  validateDeck,
  type DeckLiftSettings,
  type DeckValidation,
} from "./deck.js";
import { applyCommand } from "./engine.js";
import { playerId } from "./ids.js";
import { mustPlayer } from "./query.js";
import { createGame, illegalDecksOf, type GameSetupConfig } from "./setup.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubAlly, stubEvent, stubIdentity, stubUpgrade } from "./testing/fixtures.js";
import { DEFAULT_CARDS, giveCard, MAIN_SCHEME, settle, TREACHERY, VILLAIN } from "./testing/scenario.js";
import { playerCardIntoPlay } from "./testing/wave3.js";

const P1 = playerId("p1");
const FF = trait("FANTASTIC FOUR");
const PSIONIC = trait("PSIONIC");

function identity(id: string, hero: string, alterEgo: string, traits: readonly string[] = []): HeroIdentityCard {
  const base = stubIdentity({ id, hp: 10, atk: 2, thw: 2, def: 2, rec: 3, heroHandSize: 5, alterEgoHandSize: 6 });
  return {
    ...base,
    name: hero,
    hero: { ...base.hero, faceName: hero, traits: traits.map(trait) },
    alterEgo: { ...base.alterEgo, faceName: alterEgo, traits: traits.map(trait) },
  };
}

const TORCH = identity("torch", "Human Torch", "Johnny Storm", ["FANTASTIC FOUR"]);
const SPIDEY = identity("spidey", "Spider-Man", "Peter Parker");
const NAMOR = identity("namor", "Namor", "Namor");

const ACTION = stubAbility("light-it-up.action", { trigger: { kind: "action" }, effects: [] });
/** "Team-Up (Human Torch and The Thing)." */
const LIGHT_IT_UP = {
  ...stubEvent({ id: "light-it-up", cost: 0, abilities: [ACTION.ref], keywords: [] }),
  keywords: [{ name: "teamUp", names: ["Human Torch", "The Thing"] }],
  deckLimit: 1,
} as AnyCard;
/** "Play only if your identity has the FANTASTIC FOUR trait." */
const BRAINSTORM = {
  ...stubAlly({ id: "brainstorm", cost: 0, atk: 1, thw: 1, hp: 2 }),
  playRestrictions: { requiresIdentityTrait: FF },
} as AnyCard;
/** Force Majeure: PSIONIC, never named by the setting. */
const FORCE_MAJEURE = {
  ...stubUpgrade({ id: "force-majeure", cost: 0 }),
  playRestrictions: { requiresIdentityTrait: PSIONIC },
} as AnyCard;
/** Odysseus' card for his Namor, and a Fantastic Four campaign card. */
const ODY = {
  ...stubAlly({ id: "ody", cost: 0, atk: 1, thw: 1, hp: 2 }),
  limitedTo: { identities: ["namor"] },
} as AnyCard;
const MOLOID = {
  ...stubAlly({ id: "moloid", cost: 0, atk: 1, thw: 1, hp: 2 }),
  limitedTo: { campaign: "ff" },
} as AnyCard;

/** 39 filler cards: 13 basic titles of 3, so a deck plus one card is a legal 40. */
const FILLER = Array.from({ length: 13 }, (_, i) => stubEvent({ id: `filler-${i}`, cost: 0 }));
const FILLER_LINES = FILLER.map((card) => ({ cardId: card.id, quantity: 3 }));

const POOL: readonly AnyCard[] = [
  ...DEFAULT_CARDS,
  TORCH,
  SPIDEY,
  NAMOR,
  LIGHT_IT_UP,
  BRAINSTORM,
  FORCE_MAJEURE,
  ODY,
  MOLOID,
  ...FILLER,
];

const deckOf = (who: HeroIdentityCard, card: AnyCard): DeckContents => ({
  identityCardId: who.id,
  aspects: [],
  cards: [...FILLER_LINES, { cardId: card.id, quantity: 1 }],
});
const codes = (verdict: DeckValidation) => ({
  problems: verdict.ok ? [] : verdict.problems.map((problem) => problem.code),
  warnings: (verdict.warnings ?? []).map((warning) => warning.code),
});

/** The Fantastic Four toggle: Team-Up for the events, the trait for the allies, never Force Majeure. */
const FF_LIFTS = { [LIGHT_IT_UP.id]: ["teamUp"], [BRAINSTORM.id]: ["identityTrait"] } as const;
const ON: DeckLiftSettings = { on: FF_LIFTS };
const OFF: DeckLiftSettings = { off: FF_LIFTS };

describe("Team-Up names, lifted by a pack setting (#1443 §1, call 2a)", () => {
  it("is refused for another identity with no setting, as RRG 1.8 'Team-Up' (p. 43) says", () => {
    expect(codes(validateDeck(deckOf(SPIDEY, LIGHT_IT_UP), POOL))).toEqual({
      problems: ["team_up_identity"],
      warnings: [],
    });
    expect(cardLegalForIdentity(LIGHT_IT_UP, SPIDEY)).toBe(false);
    expect(cardLegalForIdentity(LIGHT_IT_UP, TORCH)).toBe(true);
  });

  it("is legal and offered with the setting on", () => {
    expect(validateDeck(deckOf(SPIDEY, LIGHT_IT_UP), POOL, { lifts: ON })).toEqual({ ok: true });
    expect(cardLegalForIdentity(LIGHT_IT_UP, SPIDEY, { lifts: FF_LIFTS })).toBe(true);
    expect(cardOfferedToDeck(LIGHT_IT_UP, SPIDEY, ["justice"], { lifts: FF_LIFTS })).toEqual({ offered: true });
  });

  it("with the setting off, a saved deck holding it is warned and stays legal (call 3a); the builder stops offering it", () => {
    expect(codes(validateDeck(deckOf(SPIDEY, LIGHT_IT_UP), POOL, { lifts: OFF }))).toEqual({
      problems: [],
      warnings: ["pack_setting_off"],
    });
    expect(validateDeck(deckOf(SPIDEY, LIGHT_IT_UP), POOL, { lifts: OFF }).ok).toBe(true);
    expect(cardOfferedToDeck(LIGHT_IT_UP, SPIDEY, ["justice"]).offered).toBe(false);
  });

  it("a lift for another card lifts nothing here", () => {
    const other: DeckLiftSettings = { on: { [BRAINSTORM.id]: ["teamUp"] } };
    expect(codes(validateDeck(deckOf(SPIDEY, LIGHT_IT_UP), POOL, { lifts: other })).problems).toEqual([
      "team_up_identity",
    ]);
  });
});

describe("the identity trait a card needs to be played (#1443 §1, call 2a)", () => {
  it("is never a deckbuilding problem; with its setting off a deck that cannot play it is warned", () => {
    expect(validateDeck(deckOf(SPIDEY, BRAINSTORM), POOL)).toEqual({ ok: true });
    expect(validateDeck(deckOf(SPIDEY, BRAINSTORM), POOL, { lifts: ON })).toEqual({ ok: true });
    expect(codes(validateDeck(deckOf(SPIDEY, BRAINSTORM), POOL, { lifts: OFF }))).toEqual({
      problems: [],
      warnings: ["pack_setting_off"],
    });
    // An identity with the trait can play it anyway: no warning.
    expect(validateDeck(deckOf(TORCH, BRAINSTORM), POOL, { lifts: OFF })).toEqual({ ok: true });
  });

  it("leaves Force Majeure (PSIONIC) alone: the setting does not name it", () => {
    expect(validateDeck(deckOf(SPIDEY, FORCE_MAJEURE), POOL, { lifts: OFF })).toEqual({ ok: true });
    expect(validateDeck(deckOf(SPIDEY, FORCE_MAJEURE), POOL, { lifts: ON })).toEqual({ ok: true });
  });
});

describe("a pack's own limit, limitedTo (#1443 §1, calls 1a and 3a)", () => {
  it("limits a card to identities: offered only to them, a deck for another warned, never refused", () => {
    expect(cardLegalForIdentity(ODY, NAMOR)).toBe(true);
    expect(cardLegalForIdentity(ODY, SPIDEY)).toBe(false);
    expect(validateDeck(deckOf(NAMOR, ODY), POOL)).toEqual({ ok: true });
    expect(codes(validateDeck(deckOf(SPIDEY, ODY), POOL))).toEqual({ problems: [], warnings: ["pack_card_limited"] });
    const warned = validateDeck(deckOf(SPIDEY, ODY), POOL).warnings?.[0];
    expect(warned?.message).toContain("decks for Namor");
  });

  it("limits a card to a campaign: offered and silent only while building for that campaign", () => {
    expect(cardLegalForIdentity(MOLOID, SPIDEY)).toBe(false);
    expect(cardLegalForIdentity(MOLOID, SPIDEY, { campaignId: "rise" })).toBe(false);
    expect(cardLegalForIdentity(MOLOID, SPIDEY, { campaignId: "ff" })).toBe(true);
    expect(codes(validateDeck(deckOf(SPIDEY, MOLOID), POOL)).warnings).toEqual(["pack_card_limited"]);
    const campaign = {
      campaignId: "ff",
      campaignSetIds: [],
      identityCardId: SPIDEY.id,
      grantedCardIds: [],
    };
    expect(validateDeck(deckOf(SPIDEY, MOLOID), POOL, { campaign })).toEqual({ ok: true });
  });

  it("is lifted by a setting that lifts limitedTo, and warned as the setting's when that setting is off", () => {
    const lifts = { [ODY.id]: ["limitedTo"] } as const;
    expect(cardLegalForIdentity(ODY, SPIDEY, { lifts })).toBe(true);
    expect(validateDeck(deckOf(SPIDEY, ODY), POOL, { lifts: { on: lifts } })).toEqual({ ok: true });
    expect(codes(validateDeck(deckOf(SPIDEY, ODY), POOL, { lifts: { off: lifts } })).warnings).toEqual([
      "pack_setting_off",
    ]);
  });
});

describe("a game records each seat's lifts (#1443 §1, determinism)", () => {
  const deps = depsOf(ACTION);
  const config = (deckLifts?: DeckLiftSettings): GameSetupConfig => ({
    seed: 7,
    cards: [...POOL, VILLAIN, MAIN_SCHEME],
    villainCardId: VILLAIN.id,
    mainSchemeCardId: MAIN_SCHEME.id,
    encounterDeck: Array.from({ length: 20 }, () => TREACHERY.id),
    players: [
      {
        identityCardId: SPIDEY.id,
        deck: [...FILLER.flatMap((card) => [card.id, card.id, card.id]), BRAINSTORM.id] as CardId[],
        ...(deckLifts ? { deckLifts } : {}),
      },
    ],
  });
  const started = (deckLifts?: DeckLiftSettings): GameState => {
    const result = createGame(config(deckLifts), deps);
    if (!result.ok) throw new Error(result.error.message);
    return settle(result.state, undefined, deps);
  };
  const playBrainstorm = (state: GameState) => {
    const given = giveCard(state, P1, BRAINSTORM.id);
    return applyCommand(
      given.state,
      { type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null },
      deps,
    );
  };

  it("keeps the switched-on lifts, cut to the seat's deck, and the play check reads them", () => {
    const state = started({ on: { ...FF_LIFTS, [ODY.id]: ["limitedTo"] }, off: { [MOLOID.id]: ["limitedTo"] } });
    expect(mustPlayer(state, P1).deckLifts).toEqual({ [BRAINSTORM.id]: ["identityTrait"] });
    expect(playBrainstorm(state).ok).toBe(true);
  });

  it("without a record (an old save) or with the setting off, the trait applies as printed", () => {
    for (const state of [started(), started(OFF)]) {
      expect(mustPlayer(state, P1).deckLifts).toBeUndefined();
      expect(playBrainstorm(state)).toMatchObject({ ok: false, error: { code: "no_valid_target" } });
    }
  });

  it("a deck that breaks a switched-off lift still sets up under requireLegalDecks; one with no setting does not", () => {
    const teamUpDeck = (deckLifts?: DeckLiftSettings) => ({
      ...config(deckLifts),
      players: [
        {
          identityCardId: SPIDEY.id,
          deck: [...FILLER.flatMap((card) => [card.id, card.id, card.id]), LIGHT_IT_UP.id] as CardId[],
          aspects: [],
          ...(deckLifts ? { deckLifts } : {}),
        },
      ],
    });
    expect(illegalDecksOf(teamUpDeck(OFF))).toEqual([]);
    expect(illegalDecksOf(teamUpDeck(ON))).toEqual([]);
    expect(illegalDecksOf(teamUpDeck())[0]?.problems.map((problem) => problem.code)).toEqual(["team_up_identity"]);
  });

  it("refuses malformed lifts from a save or another device", () => {
    expect(deckLiftSettingsProblem({ on: { x: ["everything"] } })).toMatch(/must be a list of/);
    expect(deckLiftSettingsProblem({ sometimes: {} })).toMatch(/unknown field/);
    expect(deckLiftSettingsProblem(undefined)).toBeNull();
    const result = createGame(config({ on: { x: "teamUp" } } as never), deps);
    expect(result).toMatchObject({ ok: false });
  });

  it("deckLiftsForDeck cuts to the listed cards and drops an empty side", () => {
    expect(deckLiftsForDeck(ON, [BRAINSTORM.id])).toEqual({ on: { [BRAINSTORM.id]: ["identityTrait"] } });
    expect(deckLiftsForDeck(ON, ["filler-0"])).toBeUndefined();
    expect(deckLiftsForDeck(undefined, [BRAINSTORM.id])).toBeUndefined();
  });
});

describe("the Team-Up play requirement survives the teamUp lift (#1443 §1, call 2a)", () => {
  // RRG 1.8 "Team-Up" (p. 43): the keyword's deckbuilding half ("You cannot include this card in your deck unless your
  // alter-ego or hero title matches name 1 or name 2") is what a setting lifts; its play half (both named characters
  // friendly and in play) is printed rules the setting leaves alone.
  const deps = depsOf(ACTION);
  const TORCH_ALLY = {
    ...stubAlly({ id: "torch-ally", cost: 0, atk: 1, thw: 1, hp: 2 }),
    name: "Human Torch",
  } as AnyCard;
  const THING_ALLY = {
    ...stubAlly({ id: "thing-ally", cost: 0, atk: 1, thw: 1, hp: 2 }),
    name: "The Thing",
  } as AnyCard;
  const filler = FILLER.flatMap((card) => [card.id, card.id, card.id]) as CardId[];
  const started = (): GameState => {
    const result = createGame(
      {
        seed: 7,
        cards: [...POOL, TORCH_ALLY, THING_ALLY],
        villainCardId: VILLAIN.id,
        mainSchemeCardId: MAIN_SCHEME.id,
        encounterDeck: Array.from({ length: 20 }, () => TREACHERY.id),
        players: [
          {
            identityCardId: SPIDEY.id,
            deck: [...filler, LIGHT_IT_UP.id, TORCH_ALLY.id, THING_ALLY.id],
            aspects: [],
            deckLifts: ON,
          },
        ],
        requireLegalDecks: true,
      },
      deps,
    );
    if (!result.ok) throw new Error(result.error.message);
    return settle(result.state, undefined, deps);
  };
  const play = (state: GameState) => {
    const given = giveCard(state, P1, LIGHT_IT_UP.id);
    return applyCommand(
      given.state,
      { type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null },
      deps,
    );
  };

  it("is legal in a Spider-Man deck with the lift, fails with neither named character in play, plays with both", () => {
    const state = started();
    expect(play(state)).toMatchObject({ ok: false, error: { code: "no_valid_target" } });
    const one = playerCardIntoPlay(state, TORCH_ALLY.id).state;
    expect(play(one)).toMatchObject({ ok: false, error: { code: "no_valid_target" } });
    const both = playerCardIntoPlay(one, THING_ALLY.id).state;
    expect(play(both).ok).toBe(true);
  });
});

describe("the identity-trait warning reads the identity as it would be seated (#1443 §1)", () => {
  const LOST = {
    ...SPIDEY,
    id: "spidey-lost" as CardId,
    alternatePrintings: [{ id: "spidey-lost-ff" as CardId, name: "Lost Traits", hero: { traits: [FF] } }],
  } as HeroIdentityCard;
  const pool = [...POOL, LOST];
  const deck = deckOf(LOST, BRAINSTORM);

  it("warns the main printing, which lacks the trait, but not a printing that has it", () => {
    expect(codes(validateDeck(deck, pool, { lifts: OFF })).warnings).toEqual(["pack_setting_off"]);
    expect(validateDeck({ ...deck, identityPrinting: "spidey-lost-ff" as CardId }, pool, { lifts: OFF })).toEqual({
      ok: true,
    });
  });

  it("does not warn an identity whose pool record carries the trait (a switched-on trait addition)", () => {
    const added = { ...SPIDEY, alterEgo: { ...SPIDEY.alterEgo, traits: [FF] } } as HeroIdentityCard;
    const withAddition = [...POOL.filter((card) => card.id !== SPIDEY.id), added];
    expect(validateDeck(deckOf(SPIDEY, BRAINSTORM), withAddition, { lifts: OFF })).toEqual({ ok: true });
  });
});
