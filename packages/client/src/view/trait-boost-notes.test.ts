import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import type { GameState, InstanceId } from "@mc/engine";
import { LocalEngineHost } from "../engine/local-host.js";
import type { SessionConfig } from "../engine/host.js";
import { SessionStore } from "../store/session-store.js";
import { POOL_DEPS } from "../content/pool.js";
import { traitBoostNotes } from "./trait-boost-notes.js";

const CAPTAIN_MARVEL: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-captain-marvel-leadership" }],
  seed: 3,
};

/** Puts the first deck/hand copy of each card into play attached to the identity (the identity flipped to hero). */
function withUpgrades(state: GameState, ...codes: readonly string[]): GameState {
  const player = state.players[0]!;
  const identityId = player.identity.instanceId;
  let next: GameState = {
    ...state,
    players: [{ ...player, identity: { ...player.identity, form: "hero" } }, ...state.players.slice(1)],
  };
  for (const code of codes) {
    const owner = next.players[0]!;
    const id = [...owner.hand, ...owner.deck].find((i): i is InstanceId => next.instances[i]?.cardId === cardId(code));
    if (!id) throw new Error(`no ${code} in the deck`);
    next = {
      ...next,
      players: [
        {
          ...owner,
          hand: owner.hand.filter((i) => i !== id),
          deck: owner.deck.filter((i) => i !== id),
          playArea: [...owner.playArea, id],
        },
        ...next.players.slice(1),
      ],
      instances: {
        ...next.instances,
        [id]: { ...next.instances[id]!, faceup: true, attachedTo: identityId },
        [identityId]: { ...next.instances[identityId]!, attachments: [...next.instances[identityId]!.attachments, id] },
      },
    };
  }
  return next;
}

async function start(): Promise<{ state: GameState; identityId: InstanceId }> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start(CAPTAIN_MARVEL);
  const state = store.state.game!;
  return { state, identityId: state.players[0]!.identity.instanceId };
}

/** Makes an unused deck card another card (a card outside her pool) so a real definition is read from the registry. */
function retag(state: GameState, code: string): GameState {
  const owner = state.players[0]!;
  const id = owner.deck[0]!;
  return { ...state, instances: { ...state.instances, [id]: { ...state.instances[id]!, cardId: cardId(code) } } };
}

describe("traitBoostNotes", () => {
  test("the Helmet with Aerial: only the +1 the trait adds", async () => {
    const { state, identityId } = await start();
    const flying = withUpgrades(state, "01016", "01017");
    expect(traitBoostNotes(flying, POOL_DEPS, identityId)).toEqual(["+1 DEF from Aerial"]);
  });

  test("the Helmet without Aerial: no note", async () => {
    const { state, identityId } = await start();
    expect(traitBoostNotes(withUpgrades(state, "01016"), POOL_DEPS, identityId)).toEqual([]);
  });

  test("Rocket Boots (+1 HP, grants Aerial on use): no note even with Aerial", async () => {
    const { state, identityId } = await start();
    const boots = retag(state, "01039");
    const flying = withUpgrades(boots, "01039", "01017");
    expect(traitBoostNotes(flying, POOL_DEPS, identityId)).toEqual([]);
  });

  test("Mjolnir (+1 ATK, gains Aerial): no note", async () => {
    const { state, identityId } = await start();
    const flying = withUpgrades(retag(state, "06009"), "06009");
    expect(traitBoostNotes(flying, POOL_DEPS, identityId)).toEqual([]);
  });
});
