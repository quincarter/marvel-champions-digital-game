/**
 * Real one-seat games stopped on a question about the hand alone, one of each kind a hand held large asks besides the
 * end-of-turn discard (`view/held-pick.ts`). Each is played forward through the store on the engine's own example
 * commands. Kept out of `boot.ts`; `dev-hand-pick-game.test.ts` proves each reaches the state it claims.
 *
 * - `"cards"`: Ghost-Spider uses George Stacy (27007), who takes one of the events in her hand: only those are offered.
 *   No state edit (`SessionConfig.stack` sets the opening hand).
 * - `"cost"`: an ally wearing Advanced Suit (45014) defeats a minion, and the Response is paid with one card discarded
 *   from hand. The ally, the suit and the minion are put in play by one state edit before the game starts
 *   (`DevStateHost`), as `dev-play-area-full-game.ts` does.
 */
import type { GameState, InstanceId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import type { SessionConfig } from "../engine/host.js";
import { appSession, useDevHost } from "../session.js";
import { codeOf, ids, nextTurn, type Turn } from "./dev-game-steps.js";
import { PLAY_AREA_FULL_CONFIG, playAreaFullState, withEnemies } from "./dev-play-area-full-game.js";
import type { SessionStore } from "./session-store.js";

export type HandPick = "cards" | "cost";

export const GEORGE_STACY = "27007";
export const ADVANCED_SUIT = "45014";
/** Cable (X-FORCE), the ally that wears the suit: its host must be X-FORCE or X-MEN. */
export const SUIT_WEARER = "45011";

export const GEORGE_STACY_DEV_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "ghost-spider" }],
  seed: 3,
  stack: { players: { 0: ids(GEORGE_STACY, "27002", "27004", "27005") } },
};

/** A step this staging counts on was not there: named, so a card or rules change says where it broke. */
const missing = (step: string): never => {
  throw new Error(`hand pick dev game: ${step}`);
};

/** Plays `code` from the hand, paid with the other cards of the hand that are not in `keep`, fewest first. */
async function play(store: SessionStore, turn: Turn, code: string, keep: readonly string[]): Promise<void> {
  const game = store.state.game!;
  const entry = turn.legal.find(
    (each) => each.action.kind === "playCard" && codeOf(game, each.action.instanceId) === code,
  );
  if (entry?.example.type !== "playCard") return missing(`${code} cannot be played from the hand`);
  const played = entry.example.cardInstanceId;
  const filler = game.players[0]!.hand.filter((id) => id !== played && !keep.includes(codeOf(game, id)));
  for (let paid = 0; paid <= filler.length; paid++) {
    await store.dispatch({ ...entry.example, payment: filler.slice(0, paid).map((fromHand) => ({ fromHand })) });
    if (!store.state.error) return;
  }
  missing(`no payment for ${code} is accepted`);
}

/** Ghost-Spider's game, stopped on George Stacy's pick of an event in hand. */
export async function startGeorgeStacyPick(store: SessionStore): Promise<void> {
  await store.start(GEORGE_STACY_DEV_CONFIG);
  const first = (await nextTurn(store)) ?? missing("no first turn");
  await play(store, first, GEORGE_STACY, ["27002", "27004", "27005"]);
  const turn = (await nextTurn(store)) ?? missing("no turn after George Stacy is played");
  const game = store.state.game!;
  const use =
    turn.legal.find(({ action }) => action.kind === "useAbility" && codeOf(game, action.instanceId) === GEORGE_STACY) ??
    missing("George Stacy's action is not legal");
  await store.dispatch(use.example);
  if (store.state.game?.pendingChoice?.prompt.kind !== "chooseCards") missing("George Stacy asked for no card");
}

/** The table before its first turn: the suited ally in play and a minion one damage from defeat. */
export async function advancedSuitState(): Promise<GameState> {
  const game = withEnemies(await playAreaFullState([SUIT_WEARER, ADVANCED_SUIT]));
  const mine = game.players[0]!.playArea;
  const find = (code: string): InstanceId => mine.find((id) => codeOf(game, id) === code)!;
  const [ally, suit] = [find(SUIT_WEARER), find(ADVANCED_SUIT)];
  const minion = mine.find((id) => game.cardPool[game.instances[id]!.cardId]?.type === "minion")!;
  const card = game.cardPool[game.instances[minion]!.cardId]!;
  const health = "hp" in card && typeof card.hp === "number" ? card.hp : 1;
  return {
    ...game,
    // An attached card is on its host alone: left in the play area too it is in play twice, and answers twice.
    players: [{ ...game.players[0]!, playArea: mine.filter((id) => id !== suit) }, ...game.players.slice(1)],
    instances: {
      ...game.instances,
      [ally]: { ...game.instances[ally]!, exhausted: false, attachments: [suit] },
      [suit]: { ...game.instances[suit]!, exhausted: false, attachedTo: ally },
      [minion]: { ...game.instances[minion]!, damage: health - 1 },
    },
  };
}

/** The suited ally attacks the hurt minion and takes the Response, which then asks what pays for it. */
export async function payAdvancedSuit(store: SessionStore): Promise<void> {
  await store.start(PLAY_AREA_FULL_CONFIG);
  const turn = (await nextTurn(store)) ?? missing("no first turn");
  const game = store.state.game!;
  const attack = turn.legal.find(
    ({ action }) => action.kind === "basicAttack" && codeOf(game, action.instanceId) === SUIT_WEARER,
  );
  if (attack?.example.type !== "basicAttack") return missing("the suited ally cannot attack");
  const hurt =
    game.players[0]!.playArea.find((id) => game.instances[id]!.damage > 0) ?? missing("no hurt minion is engaged");
  await store.dispatch({ ...attack.example, targetInstanceId: hurt });
  for (let step = 0; step < 4; step++) {
    const choice = store.state.game?.pendingChoice;
    if (!choice || choice.prompt.kind === "chooseCostCards") break;
    await store.resolveChoice(choice.options.slice(0, Math.max(1, choice.minSelections)).map((o) => o.optionId));
  }
  if (store.state.game?.pendingChoice?.prompt.kind !== "chooseCostCards") missing("Advanced Suit asked for no card");
}

export async function startHandPickDevGame(which: HandPick): Promise<void> {
  if (which === "cards") return startGeorgeStacyPick(appSession().store);
  useDevHost(new DevStateHost(await advancedSuitState(), POOL_DEPS));
  await payAdvancedSuit(appSession().store);
}
