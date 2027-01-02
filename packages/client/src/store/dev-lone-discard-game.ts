/**
 * One-seat games stopped on a card effect's optional discard with one card it can take (#1827), besides the
 * end-of-turn discard. `?screen=board&fixture=lone-discard&pick=`:
 * - `scout`: Nightcrawler's Scout Ahead (48009) may discard the one Bamf! in his hand, in his own turn.
 * - `villain`: Stryfe's Uncontrollable Power (40166b) may discard the last card of the hand, in the villain phase.
 * The hand is set by one state edit before the game starts (`DevStateHost`); the rest is played on the engine's commands.
 */
import { cardId } from "@mc/content";
import type { GameState, InstanceId } from "@mc/engine";
import { CARDS_BY_ID, POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import type { SessionConfig } from "../engine/host.js";
import { codeOf, nextTurn } from "./dev-game-steps.js";
import { play } from "./dev-hand-pick-game.js";
import { withEnemies } from "./dev-play-area-full-game.js";
import { SessionStore } from "./session-store.js";

export const LONE_DISCARDS = ["scout", "villain"] as const;
export type LoneDiscardPick = (typeof LONE_DISCARDS)[number];

const SCOUT_AHEAD = "48009";
const BAMF = "48006";

export const LONE_DISCARD_CONFIGS: Readonly<Record<LoneDiscardPick, SessionConfig>> = {
  scout: {
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "nightcrawler-protection" }],
    seed: 3,
  },
  villain: {
    scenarioId: "stryfe",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 3,
  },
};

const missing = (step: string): never => {
  throw new Error(`lone discard dev game: ${step}`);
};

/** `game` with the first seat's hand made into `codes`, in its own cards. */
export function withHand(game: GameState, codes: readonly string[]): GameState {
  const seat = game.players[0]!;
  const all: readonly InstanceId[] = [...seat.hand, ...seat.deck];
  const hand = all.slice(0, codes.length);
  return {
    ...game,
    cardPool: { ...game.cardPool, ...Object.fromEntries(codes.map((code) => [code, CARDS_BY_ID.get(cardId(code))!])) },
    instances: {
      ...game.instances,
      ...Object.fromEntries(hand.map((id, at) => [id, { ...game.instances[id]!, cardId: cardId(codes[at]!) }])),
    },
    players: [{ ...seat, hand, deck: all.slice(codes.length) }, ...game.players.slice(1)],
  };
}

/** The table before its first turn. */
export async function loneDiscardState(pick: LoneDiscardPick): Promise<GameState> {
  const probe = new SessionStore(new LocalEngineHost());
  await probe.start(LONE_DISCARD_CONFIGS[pick]);
  await nextTurn(probe);
  const game = probe.state.game!;
  if (pick === "scout") {
    // A side scheme beside the main one, or the discard is not asked for; Scout Ahead is a hero's.
    const ready = withHand(withEnemies(game), [SCOUT_AHEAD, BAMF, "01088"]);
    const [seat, ...others] = ready.players;
    return { ...ready, players: [{ ...seat!, identity: { ...seat!.identity, form: "hero" } }, ...others] };
  }
  // Nothing left to draw at the end of the turn, so the hand is still one card when the villain phase asks.
  const last = withHand(game, ["01003"]);
  const [seat, ...others] = last.players;
  return { ...last, players: [{ ...seat!, deck: [], discard: [] }, ...others] };
}

/** Starts the game in `store`, whose host holds `loneDiscardState`; the returned function reaches the question. */
export async function startLoneDiscardGame(store: SessionStore, pick: LoneDiscardPick): Promise<() => Promise<void>> {
  await store.start(LONE_DISCARD_CONFIGS[pick]);
  const turn = (await nextTurn(store)) ?? missing("no first turn");
  const asked = () => {
    const prompt = store.state.game?.pendingChoice?.prompt;
    return prompt?.kind === "chooseCards" && prompt.purpose === "discard";
  };
  return async () => {
    if (pick === "scout") await play(store, turn, SCOUT_AHEAD, [BAMF]);
    else
      await store.dispatch(
        turn.legal.find(({ action }) => action.kind === "endTurn")?.example ?? missing("no end of turn"),
      );
    for (let step = 0; step < 10 && !asked(); step++) {
      const choice = store.state.game?.pendingChoice ?? missing("no question is open");
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map(({ optionId }) => optionId));
    }
    if (!asked()) missing("the discard is never asked for");
  };
}

/** The codes a pending question offers. */
export const offeredCodesOf = (game: GameState): readonly string[] =>
  game.pendingChoice!.options.flatMap(({ ref }) => (ref.kind === "card" ? [codeOf(game, ref.instanceId)] : []));

export const loneDiscardHost = async (pick: LoneDiscardPick): Promise<DevStateHost> =>
  new DevStateHost(await loneDiscardState(pick), POOL_DEPS);
