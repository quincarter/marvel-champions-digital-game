/**
 * One attack "resolved against" further characters, with real cards: an ally's against other enemies (Two-Gun Kid 56010,
 * Dust 33012, Thor 25013; docs/phase7-wave4.md §3.22) and Whirlwind's (01130) against the other players. "+1 ATK for
 * this use" (Cell Phone 47019) is for every enemy the attack is resolved against, and a weakened or empowered card's
 * change for every player (RRG 1.8 "Activation", p. 6: it is one activation).
 */
import { cardId, PLAYABLE_CARDS } from "@mc/content";
import type { GameState, InstanceId, StatusCounts } from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  endTurn,
  identityOf,
  inst,
  instancesOf,
  P1,
  P2,
  patchInstance,
  playerOf,
  startCoreGame,
  use,
} from "./testing/harness.js";
import { drive, intoPlay, rhino } from "./testing/qa-bench.js";
import { encounterCardInVillainArea } from "./testing/staging.js";
import { CORE_DEPS } from "./core/index.js";
import { coreScenario } from "./core/setup.js";

const ALLIES = {
  "Two-Gun Kid": { code: "56010", ability: "56010.two-gun-kid-interrupt" },
  Dust: { code: "33012", ability: "33012.dust-interrupt" },
  Thor: { code: "25013", ability: "25013.thor-interrupt" },
} as const;
type Ally = keyof typeof ALLIES;

const SHOCKER = "01103";
const MERCENARY = "01101";
const ENERGY = "01088";
const energyCard = PLAYABLE_CARDS.find((card) => card.id === cardId(ENERGY))!;

/** A minion engaged with the player with hit points to spare, so its damage can be read. */
function engaged(state: GameState, code: string): { readonly state: GameState; readonly id: InstanceId } {
  const { state: placed, id } = encounterCardInVillainArea(state, code);
  const players = placed.players.map((p) => (p.playerId === P1 ? { ...p, playArea: [...p.playArea, id] } : p));
  const card = placed.cardPool[cardId(code)]!;
  const sturdy = { ...placed.cardPool, [cardId(code)]: { ...card, hp: 19 } } as GameState["cardPool"];
  const moved = { ...placed, cardPool: sturdy, villainArea: placed.villainArea.filter((i) => i !== id), players };
  return { id, state: patchInstance(moved, id, { engagedWith: P1 }) };
}

/** What the ally's attack on the first of two minions deals to each: made by Cell Phone, or as a basic power. */
function dealt(name: Ally, by: "phone" | "basic"): readonly number[] {
  const { code, ability } = ALLIES[name];
  const phone = intoPlay(rhino(), "47019", { charge: 3 }, 1);
  const ally = intoPlay(phone.state, code, {}, 2);
  const first = engaged(ally.state, SHOCKER);
  const second = engaged(first.state, MERCENARY);
  // Thor's ability costs an energy resource.
  const hand = playerOf(second.state, P1).hand;
  let state = { ...second.state, cardPool: { ...second.state.cardPool, [cardId(ENERGY)]: energyCard } } as GameState;
  for (const id of hand) state = patchInstance(state, id, { cardId: cardId(ENERGY) });
  state = patchInstance(state, identityOf(state), { exhausted: true });
  const picks = { use: [ability, `attack:${ally.id}`, first.id, second.id], target: first.id };
  const command =
    by === "phone"
      ? use(P1, phone.id, "47019.cell-phone-action")
      : ({
          type: "basicAttack",
          playerId: P1,
          attackerInstanceId: ally.id,
          targetInstanceId: first.id,
        } as const);
  const after = drive(state, command, picks);
  expect(after.accepted).toBe(true);
  return [inst(after.state, first.id).damage, inst(after.state, second.id).damage];
}

// The numbers are those the game dealt before bonuses "for this use" stopped reaching other attacks (#1827).
describe.each([
  ["Two-Gun Kid", 2],
  ["Dust", 1],
  ["Thor", 3],
] as const)("%s's attack, resolved against another enemy too", (name, atk) => {
  it("deals his or her ATK to each", () => {
    expect(dealt(name, "basic")).toEqual([atk, atk]);
  });

  it("made for Cell Phone, deals 1 more to each", () => {
    expect(dealt(name, "phone")).toEqual([atk + 1, atk + 1]);
  });
});

describe("Whirlwind's attack, resolved against the other hero too", () => {
  /** The ATK of each of his attacks in one villain phase against two heroes, and what he holds after it. */
  function attacks(statuses: Partial<StatusCounts>) {
    const start = startCoreGame(
      coreScenario("klaw", {
        players: [{ starterDeckId: "core-she-hulk-aggression" }, { starterDeckId: "core-spider-man-justice" }],
        seed: 5,
      }),
    );
    const id = instancesOf(start, "01130")[0]!;
    const decks = Object.entries(start.encounterDecks).map(([key, pile]) => [
      key,
      { deck: pile.deck.filter((i) => i !== id), discard: pile.discard.filter((i) => i !== id) },
    ]);
    const state = patchInstance(
      {
        ...start,
        encounterDecks: Object.fromEntries(decks),
        players: start.players.map((p) => ({
          ...p,
          identity: { ...p.identity, form: "hero" as const },
          playArea: p.playerId === P1 ? [...p.playArea, id] : p.playArea,
        })),
      },
      id,
      { faceup: true, engagedWith: P1, controllerId: null, statuses: { ...inst(start, id).statuses, ...statuses } },
    );
    const first = drive(state, endTurn(P1), {}, CORE_DEPS);
    const second = drive(first.state, endTurn(P2), {}, CORE_DEPS);
    const { weakened = 0, empowered = 0 } = inst(second.state, id).statuses;
    return {
      atk: [...first.events, ...second.events].flatMap((e) =>
        e.type === "attackResolved" && e.enemyInstanceId === id ? [e.baseAtk] : [],
      ),
      held: weakened + empowered,
    };
  }

  it("weakened or empowered, it changes by 1 against both, for one card", () => {
    const [atk, same] = attacks({}).atk;
    expect(same).toBe(atk);
    expect(attacks({ empowered: 1 })).toEqual({ atk: [atk! + 1, atk! + 1], held: 0 });
    expect(attacks({ weakened: 1 })).toEqual({ atk: [atk! - 1, atk! - 1], held: 0 });
  });
});
