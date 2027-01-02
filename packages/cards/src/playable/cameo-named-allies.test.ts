import { PLAYABLE_CARDS, cardId } from "@mc/content";
import { activeVillain, createGame, type Command, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  P1,
  firstLegal,
  identityOf,
  inst,
  moveToHand,
  patchInstance,
  payWith,
  play,
  playerOf,
  settle,
  use,
  type Picker,
} from "../testing/harness.js";
import { driveEventsPicking, moveToDiscard, withForm } from "../testing/staging.js";
import { stagedInPlay } from "../wave9/falcon/testing.js";
import { PLAYABLE_DEPS, playableScenario } from "./index.js";

/**
 * Allies of a hero's own set brought into another hero's game by Cameo (58031), whose text names that hero (issue
 * #1827): the name is the card with that title, never "your identity" (RRG 1.8 "Referential Ability", p. 36; FFG ruling
 * June 2, 2026 (1)). Each is controlled here by Core Spider-Man, whose own cards none of them may touch.
 * Wasp's text names her hero's forms instead, which Spider-Man doesn't have.
 */
const HONEY_BADGER = "43003";
const X23_ALLY = "45012";
const LADY_SIF = "06002";
const JANE_FOSTER = "13011"; // Thor
const THOR_ODINSON = "25013"; // Thor, subtitle Odinson
const ANNABELLE = "25003";
const AMERICAT = "30002";
const ELEKTRA = "60007";
const WASP = "12002";
const DAREDEVIL_ALLY = "01058";
const UNTITLED_DAREDEVIL = "31014";
const DAREDEVIL_DECK = "fne-daredevil-justice";

const spiderManGame = (form?: "hero" | "alterEgo") => gameOf("core-spider-man-justice", form);
function gameOf(starterDeckId: string, form: "hero" | "alterEgo" = "hero"): GameState {
  const created = createGame(
    playableScenario("rhino", {
      players: [{ starterDeckId }],
      seed: 1,
      difficulty: "standard",
      cardPool: PLAYABLE_CARDS,
    } as never),
    PLAYABLE_DEPS,
  );
  if (!created.ok) throw new Error(created.error.message);
  const start = settle(created.state, firstLegal, (s) => s.step.phase === "player", PLAYABLE_DEPS);
  return withForm(start, form === "hero" ? { heroForm: 0 } : "alterEgo");
}
/** The last card of the deck becomes a copy of `code`, as the ally Cameo shuffles in. */
const conjured = (state: GameState, code: string): GameState => {
  const deck = playerOf(state, P1).deck;
  return patchInstance(state, deck[deck.length - 1]!, { cardId: cardId(code) });
};
const staged = (state: GameState, code: string) => stagedInPlay(conjured(state, code), code);
const exhausted = (state: GameState, ...ids: InstanceId[]) =>
  ids.reduce((s, id) => patchInstance(s, id, { exhausted: true }), state);

/** Takes `ref` whenever it is offered and prefers the cards in `wanted`; `offers` counts how often it was. */
function taking(ref: string, ...wanted: InstanceId[]) {
  const seen = { offers: 0, asked: [] as string[][] };
  const pick: Picker = (s) => {
    const choice = s.pendingChoice!;
    const trigger = choice.options.find((o) => o.optionId.endsWith(`:${ref}`));
    if (trigger) {
      seen.offers++;
      return [trigger.optionId];
    }
    const cards = choice.options.filter((o) => o.ref.kind === "card" && wanted.includes(o.ref.instanceId));
    if (cards.length > 0) {
      seen.asked.push(choice.options.map((o) => o.optionId));
      return cards.slice(0, 1).map((o) => o.optionId);
    }
    return firstLegal(s);
  };
  return { pick, seen };
}
const drive = (state: GameState, pick: Picker, command: Command) =>
  driveEventsPicking(PLAYABLE_DEPS, state, pick, command).state;
const attackRhino = (state: GameState, attacker: InstanceId): Command => ({
  type: "basicAttack",
  playerId: P1,
  attackerInstanceId: attacker,
  targetInstanceId: activeVillain(state).instanceId,
});
/** Plays `code` from hand, paying with the rest of it. */
function played(state: GameState, code: string, cost: number, pick: Picker): GameState {
  const given = moveToHand(conjured(state, code), P1, code);
  const [id] = given.ids as [InstanceId];
  return drive(given.state, pick, play(P1, id, payWith(given.state, P1, cost, [id])));
}

describe("Honey Badger (43003): ready X-23", () => {
  const REF = "43003.honey-badger-response";
  it("readies the X-23 ally, not the identity that controls her", () => {
    const ally = staged(spiderManGame(), X23_ALLY);
    const badger = staged(ally.state, HONEY_BADGER);
    const { pick } = taking(REF);
    const spiderMan = identityOf(badger.state);
    const after = drive(exhausted(badger.state, ally.id, spiderMan), pick, attackRhino(badger.state, badger.id));
    expect(inst(after, badger.id).damage).toBe(1);
    expect(inst(after, ally.id).exhausted).toBe(false);
    expect(inst(after, spiderMan).exhausted).toBe(true);
  });
  it("with no X-23 in play there is nothing to ready, so she offers nothing", () => {
    const badger = staged(spiderManGame(), HONEY_BADGER);
    const { pick, seen } = taking(REF);
    const spiderMan = identityOf(badger.state);
    const after = drive(exhausted(badger.state, spiderMan), pick, attackRhino(badger.state, badger.id));
    expect(seen.offers).toBe(0);
    expect(inst(after, spiderMan).exhausted).toBe(true);
  });
});

describe("Lady Sif (06002): ready Thor or Odinson", () => {
  const REF = "06002.lady-sif-response";
  it("readies a Thor ally, not the identity that controls her", () => {
    const thor = staged(spiderManGame(), JANE_FOSTER);
    const spiderMan = identityOf(thor.state);
    const after = played(exhausted(thor.state, thor.id, spiderMan), LADY_SIF, 4, taking(REF, thor.id).pick);
    expect(inst(after, thor.id).exhausted).toBe(false);
    expect(inst(after, spiderMan).exhausted).toBe(true);
  });
  it("with no Thor in play she offers nothing", () => {
    const game = spiderManGame();
    const { pick, seen } = taking(REF);
    const after = played(exhausted(game, identityOf(game)), LADY_SIF, 4, pick);
    expect(seen.offers).toBe(0);
    expect(inst(after, identityOf(after)).exhausted).toBe(true);
  });
  // The identity with the title comes before an ally with it (p. 36), on either of its sides.
  it.each(["hero", "alterEgo"] as const)("with Thor's own identity in play (%s) a Thor ally is not readied", (form) => {
    const jane = staged(gameOf("thor-aggression", form), JANE_FOSTER);
    const thor = identityOf(jane.state);
    const after = played(exhausted(jane.state, jane.id, thor), LADY_SIF, 4, taking(REF, jane.id).pick);
    expect(inst(after, thor).exhausted).toBe(false);
    expect(inst(after, jane.id).exhausted).toBe(true);
  });
  it("with two Thor allies in play her controller readies one of them", () => {
    const jane = staged(spiderManGame(), JANE_FOSTER);
    const odinson = staged(jane.state, THOR_ODINSON);
    const { pick, seen } = taking(REF, odinson.id);
    const after = played(exhausted(odinson.state, jane.id, odinson.id), LADY_SIF, 4, pick);
    expect(seen.asked).toHaveLength(1);
    expect(inst(after, odinson.id).exhausted).toBe(false);
    expect(inst(after, jane.id).exhausted).toBe(true);
  });
});

it("Annabelle Riggs (25003) finds no card of her controller's own hero", () => {
  const riggs = staged(spiderManGame("alterEgo"), ANNABELLE);
  // Five Spider-Man cards on top, which "your identity's set" used to offer.
  const top = playerOf(riggs.state, P1).deck.slice(0, 5);
  const stacked = top.reduce((s, id) => patchInstance(s, id, { cardId: cardId("01003") }), riggs.state);
  const hand = playerOf(stacked, P1).hand.length;
  const after = drive(stacked, taking("", ...top).pick, use(P1, riggs.id, "25003.annabelle-riggs-action"));
  expect(inst(after, riggs.id).exhausted).toBe(true);
  expect(playerOf(after, P1).hand).toHaveLength(hand);
});

it("Captain Americat (30002) still places the toon counter on your identity, and shuffles in none of your hero's cards", () => {
  const { state, id: backflip } = moveToDiscard(spiderManGame(), P1, "01003");
  const after = played(state, AMERICAT, 3, taking("30002.captain-americat-response", backflip).pick);
  expect(inst(after, identityOf(after)).counters.toon).toBe(1);
  expect(playerOf(after, P1).discard).toContain(backflip);
});

describe("Elektra (60007): Daredevil takes that damage instead", () => {
  it("a Daredevil ally takes her consequential damage", () => {
    const daredevil = staged(spiderManGame(), DAREDEVIL_ALLY);
    const elektra = staged(daredevil.state, ELEKTRA);
    const after = drive(elektra.state, firstLegal, attackRhino(elektra.state, elektra.id));
    expect(inst(after, elektra.id).damage).toBe(0);
    expect(inst(after, daredevil.id).damage).toBe(1);
    expect(inst(after, identityOf(after)).damage).toBe(0);
  });
  it("Daredevil himself takes it, and not a Daredevil ally beside him", () => {
    // The unique rule lets 31014, which has no subtitle, stand beside the hero.
    const ally = staged(gameOf(DAREDEVIL_DECK), UNTITLED_DAREDEVIL);
    const elektra = staged(ally.state, ELEKTRA);
    const after = drive(elektra.state, firstLegal, attackRhino(elektra.state, elektra.id));
    expect(inst(after, elektra.id).damage).toBe(0);
    expect(inst(after, ally.id).damage).toBe(0);
    expect(inst(after, identityOf(after)).damage).toBe(1);
  });
  it("one of two Daredevil allies takes it", () => {
    const first = staged(spiderManGame(), DAREDEVIL_ALLY);
    const second = staged(first.state, UNTITLED_DAREDEVIL);
    const elektra = staged(second.state, ELEKTRA);
    const after = drive(elektra.state, firstLegal, attackRhino(elektra.state, elektra.id));
    expect(inst(after, elektra.id).damage).toBe(0);
    expect(inst(after, first.id).damage + inst(after, second.id).damage).toBe(1);
  });
  it("with no Daredevil in play she takes it herself", () => {
    const elektra = staged(spiderManGame(), ELEKTRA);
    const after = drive(elektra.state, firstLegal, attackRhino(elektra.state, elektra.id));
    expect(inst(after, elektra.id).damage).toBe(1);
  });
});

it("Wasp (12002) offers nothing to a hero with neither Giant nor Tiny form", () => {
  const game = spiderManGame();
  // Threat to remove, or there would be nothing to offer either way.
  const threatened = patchInstance(game, game.mainScheme.instanceId, { threat: 5 });
  const { pick, seen } = taking("12002.wasp-response");
  const after = played(threatened, WASP, 3, pick);
  expect(seen.offers).toBe(0);
  expect(inst(after, after.mainScheme.instanceId).threat).toBe(5);
});
