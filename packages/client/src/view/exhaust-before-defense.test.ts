import { describe, expect, test } from "vitest";
import type { Command, GameState, InstanceId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { exhaustBeforeDefenseOf } from "./exhaust-before-defense.js";

const PROTECT_HUMANITY = "59004";
const AMADEUS_CHO = "59008";

/** Hercules in hero form on his own turn, past setup. */
async function herculesTurn(): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "hercules-leadership" }],
    seed: 4,
  });
  for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions as {
      choice: { options: readonly { optionId: string }[]; minSelections: number };
    };
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
  const legal = store.state.legal?.actions;
  if (legal?.kind === "turn") {
    const flip = legal.legal.find((entry) => entry.action.kind === "changeForm");
    if (flip) await store.dispatch(flip.example);
  }
  return store.state.game!;
}

/** The first copy of `code` (deck, then hand) put into the player's play area under their control. */
function intoPlay(state: GameState, code: string): GameState {
  const player = state.players[0]!;
  const id = [...player.deck, ...player.hand].find((card) => state.instances[card]?.cardId === code) as
    | InstanceId
    | undefined;
  if (!id) throw new Error(`no ${code} to put into play`);
  return {
    ...state,
    players: [
      {
        ...player,
        deck: player.deck.filter((card) => card !== id),
        hand: player.hand.filter((card) => card !== id),
        playArea: [...player.playArea, id],
      },
      ...state.players.slice(1),
    ],
    instances: { ...state.instances, [id]: { ...state.instances[id]!, faceup: true, controllerId: player.playerId } },
  };
}

/** The Labor card is an encounter card the engine already owns; deal it into the play area by id. */
function withLabor(state: GameState): GameState {
  const player = state.players[0]!;
  const id = Object.keys(state.instances).find(
    (key) => state.instances[key as InstanceId]?.cardId === PROTECT_HUMANITY,
  ) as InstanceId | undefined;
  if (!id) throw new Error("no Protect Humanity instance");
  return {
    ...state,
    players: [
      {
        ...player,
        setAside: player.setAside.filter((card) => card !== id),
        separateDecks: Object.fromEntries(
          Object.entries(player.separateDecks).map(([name, piles]) => [
            name,
            {
              ...piles,
              deck: piles.deck.filter((card) => card !== id),
              discard: piles.discard.filter((card) => card !== id),
            },
          ]),
        ),
        playArea: [...player.playArea, id],
      },
      ...state.players.slice(1),
    ],
    instances: { ...state.instances, [id]: { ...state.instances[id]!, faceup: true, ownerId: player.playerId } },
  };
}

const attack = (state: GameState): Command => {
  const player = state.players[0]!;
  const villain = state.activeVillainId;
  return {
    type: "basicAttack",
    playerId: player.playerId,
    attackerInstanceId: player.identity.instanceId,
    targetInstanceId: villain,
  };
};

describe("exhaust-before-defense warning (issue #1135, Protect Humanity)", () => {
  test("warns before Hercules exhausts to attack with Protect Humanity and an ally in play", async () => {
    const base = withLabor(intoPlay(await herculesTurn(), AMADEUS_CHO));
    const warning = exhaustBeforeDefenseOf(base, POOL_DEPS, attack(base));
    expect(warning).not.toBeNull();
    expect(warning!.cardName).toBe("Protect Humanity");
    expect(warning!.sentence).toContain("The villain is set to attack you, and you have Protect Humanity");
  });

  test("does not warn without the card, without an ally, or when the villain phase is next skipped", async () => {
    const start = await herculesTurn();
    const noCard = intoPlay(start, AMADEUS_CHO);
    expect(exhaustBeforeDefenseOf(noCard, POOL_DEPS, attack(noCard))).toBeNull();
    const noAlly = withLabor(start);
    expect(exhaustBeforeDefenseOf(noAlly, POOL_DEPS, attack(noAlly))).toBeNull();
    const both = withLabor(intoPlay(start, AMADEUS_CHO));
    expect(exhaustBeforeDefenseOf({ ...both, villainPhasesToSkip: 1 }, POOL_DEPS, attack(both))).toBeNull();
  });

  test("does not warn when the villain is stunned (its next attack is cancelled)", async () => {
    const base = withLabor(intoPlay(await herculesTurn(), AMADEUS_CHO));
    const villain = base.instances[base.activeVillainId]!;
    const stunned = {
      ...base,
      instances: {
        ...base.instances,
        [base.activeVillainId]: { ...villain, statuses: { ...villain.statuses, stunned: 1 } },
      },
    };
    expect(exhaustBeforeDefenseOf(stunned, POOL_DEPS, attack(base))).toBeNull();
  });

  test("does not warn in the villain phase", async () => {
    const base = withLabor(intoPlay(await herculesTurn(), AMADEUS_CHO));
    const villainPhase = { ...base, step: { phase: "villain", kind: "begin" } } as unknown as GameState;
    expect(exhaustBeforeDefenseOf(villainPhase, POOL_DEPS, attack(base))).toBeNull();
  });

  test("does not warn for a command that leaves Hercules ready, or when he is already exhausted", async () => {
    const base = withLabor(intoPlay(await herculesTurn(), AMADEUS_CHO));
    expect(
      exhaustBeforeDefenseOf(base, POOL_DEPS, { type: "endTurn", playerId: base.players[0]!.playerId } as Command),
    ).toBeNull();
    const id = base.players[0]!.identity.instanceId;
    const tired = { ...base, instances: { ...base.instances, [id]: { ...base.instances[id]!, exhausted: true } } };
    expect(exhaustBeforeDefenseOf(tired, POOL_DEPS, attack(base))).toBeNull();
  });
});
