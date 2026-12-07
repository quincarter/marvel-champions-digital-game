/**
 * The `?screen=board&fixture=sinister-six[&step=defeat|agent13]` dev jump (`scenes/boot-dev-jump.ts`, issues #1295 and
 * #1298): Captain America in the Sinister Six with Team Leader (27105, a crisis icon) on the first villain and Taunting
 * Presence (27104, "Threat cannot be removed from Light at the End") on the second, both put there by state surgery,
 * in hero form and ready, so his Thwart button says why it cannot be used and the first villain's panel says Crisis.
 * `step=defeat` then defeats the first villain, whose When Defeated removes no threat and the log says why; `step=agent13`
 * plays Agent 13, whose response is not offered and the log says why.
 */
import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import { undefeatedVillains } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { appSession, useDevHost } from "../session.js";
import { codeOf, nextTurn } from "./dev-game-steps.js";

const CONFIG = {
  scenarioId: "sinister-six",
  difficulty: "standard",
  players: [{ starterDeckId: "cap-leadership" }],
  seed: 1,
} as const;
const LIGHT = "27102a";
const TAUNTING = "27104";
const TEAM_LEADER = "27105";
const AGENT_13 = "03002";

const find = (state: GameState, code: string): InstanceId =>
  Object.values(state.instances).find((i) => (i.cardId as string) === code)!.instanceId;

/** Surgery: `id` out of every pile, faceup; attached to `host`, or into `player`'s hand. */
function move(state: GameState, id: InstanceId, at: { host: InstanceId } | { hand: PlayerId }): GameState {
  const out = (pile: readonly InstanceId[]) => pile.filter((x) => x !== id);
  const host = "host" in at ? at.host : null;
  const players = state.players.map((p) => ({
    ...p,
    deck: out(p.deck),
    discard: out(p.discard),
    hand: "hand" in at && p.playerId === at.hand ? [...out(p.hand), id] : out(p.hand),
  }));
  const encounterDecks = Object.fromEntries(
    Object.entries(state.encounterDecks).map(([key, pile]) => [
      key,
      { ...pile, deck: out(pile.deck), discard: out(pile.discard) },
    ]),
  );
  const instances = {
    ...state.instances,
    [id]: { ...state.instances[id]!, faceup: true, attachedTo: host },
    ...(host
      ? { [host]: { ...state.instances[host]!, attachments: [...state.instances[host]!.attachments, id] } }
      : {}),
  };
  return {
    ...state,
    players,
    encounterDecks,
    encounterSetAside: out(state.encounterSetAside),
    instances,
  } as GameState;
}

/** The two attachments on the two villains, threat on both schemes, Agent 13 in hand. */
function staged(state: GameState): GameState {
  const [first, second] = undefeatedVillains(state).map((v) => v.instanceId);
  const me = state.players[0]!.playerId;
  let next = move(state, find(state, TEAM_LEADER), { host: first! });
  next = move(next, find(next, TAUNTING), { host: second! });
  next = move(next, find(next, AGENT_13), { hand: me });
  const light = find(next, LIGHT);
  return {
    ...next,
    instances: {
      ...next.instances,
      [light]: { ...next.instances[light]!, threat: 8 },
      [next.mainScheme.instanceId]: { ...next.instances[next.mainScheme.instanceId]!, threat: 6 },
    },
  };
}

export async function startDevSinisterSixGame(step: string | null): Promise<void> {
  let store = appSession().store;
  await store.start(CONFIG);
  if (!(await nextTurn(store))) return;
  useDevHost(new DevStateHost(staged(store.state.game!), POOL_DEPS));
  store = appSession().store;
  await store.start(CONFIG);
  let turn = await nextTurn(store);
  const me = () => store.state.game!.players[0]!;
  const flip = turn?.legal.find((entry) => entry.action.kind === "changeForm");
  if (flip && me().identity.form === "alterEgo") {
    await store.dispatch(flip.example);
    turn = await nextTurn(store);
  }
  if (step === "defeat") {
    const villain = undefeatedVillains(store.state.game!)[0]!.instanceId;
    const game = store.state.game!;
    useDevHost(
      new DevStateHost(
        { ...game, instances: { ...game.instances, [villain]: { ...game.instances[villain]!, damage: 999 } } },
        POOL_DEPS,
      ),
    );
    store = appSession().store;
    await store.start(CONFIG);
    await nextTurn(store);
    await store.dispatch({
      type: "basicAttack",
      playerId: me().playerId,
      attackerInstanceId: me().identity.instanceId,
      targetInstanceId: villain,
    });
    await nextTurn(store);
  }
  if (step === "agent13") {
    const play = turn?.legal.find(
      (entry) => entry.action.kind === "playCard" && codeOf(store.state.game!, entry.action.instanceId) === AGENT_13,
    );
    if (play?.example.type !== "playCard") return;
    const others = me().hand.filter((id) => codeOf(store.state.game!, id) !== AGENT_13);
    for (let count = 0; count <= others.length; count++) {
      const payment = others.slice(0, count).map((id) => ({ fromHand: id }));
      if (await store.dispatch({ ...play.example, payment })) break;
    }
    await nextTurn(store);
  }
}
