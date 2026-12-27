/**
 * Maria Hill in hero form on her own first turn, with the cards a test names already in her hand, in play and in the
 * discard piles, and up to three teammates. A state edit made once before the game goes on (`DevStateHost`), so a spec
 * can stand Organizational Support (50014) or Make the Call (01071) in front of any table (#659).
 */
import type { AnyCard } from "@mc/content";
import type { GameState, InstanceId } from "@mc/engine";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import type { SessionConfig } from "../engine/host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { appSession, useDevHost } from "../session.js";
import { nextTurn } from "./dev-game-steps.js";
import { SessionStore } from "./session-store.js";

export interface MariaTable {
  /** The cards in her hand, and no others. */
  readonly hand: readonly string[];
  readonly play?: readonly string[];
  /** Codes in play that are exhausted. */
  readonly exhausted?: readonly string[];
  readonly discard?: readonly string[];
  /** Teammates' starter decks, and what each has in hand, in play and in the discard pile. */
  readonly mates?: readonly {
    readonly deck: string;
    readonly hand?: readonly string[];
    readonly play?: readonly string[];
    readonly discard?: readonly string[];
  }[];
  readonly alterEgo?: boolean;
}

const CARDS = new Map(POOL_CARDS.map((card) => [card.id as string, card]));

const USES: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  "50008": { staff: 3 },
  "50009": { mission: 3 },
  "50016": { command: 3 },
  "50017": { deploy: 2 },
  "50018": { missile: 3 },
  "50019": { operation: 3 },
  "50020": { supply: 2 },
  "27044": { backup: 3 },
};

/** `game` with cards of the seat's deck made into `codes`, and moved to `where`. */
function stand(
  game: GameState,
  seatIndex: number,
  where: "hand" | "playArea" | "discard",
  codes: readonly string[],
  exhausted: readonly string[] = [],
): GameState {
  const seat = game.players[seatIndex]!;
  const taken: readonly InstanceId[] = seat.deck.slice(0, codes.length);
  if (taken.length < codes.length) throw new Error(`seat ${seatIndex} has no ${codes.length} cards left to stand in`);
  const instances = taken.map((id, index) => {
    const code = codes[index]!;
    if (!CARDS.has(code)) throw new Error(`no card ${code}`);
    return [
      id,
      {
        ...game.instances[id]!,
        cardId: code as AnyCard["id"],
        faceup: where !== "hand",
        exhausted: where === "playArea" && exhausted.includes(code),
        counters: where === "playArea" ? (USES[code] ?? {}) : {},
      },
    ] as const;
  });
  return {
    ...game,
    cardPool: { ...game.cardPool, ...Object.fromEntries(codes.map((code) => [code, CARDS.get(code)!])) },
    instances: { ...game.instances, ...Object.fromEntries(instances) },
    players: game.players.map((player, index) =>
      index === seatIndex
        ? { ...player, deck: player.deck.slice(codes.length), [where]: [...player[where], ...taken] }
        : player,
    ),
  };
}

const withoutHand = (game: GameState, seatIndex: number): GameState => ({
  ...game,
  players: game.players.map((player, index) =>
    index === seatIndex ? { ...player, hand: [], deck: [...player.deck, ...player.hand] } : player,
  ),
});

export async function mariaState(table: MariaTable): Promise<{ game: GameState; config: SessionConfig }> {
  const config: SessionConfig = {
    scenarioId: "rhino",
    difficulty: "standard",
    players: [
      { starterDeckId: "maria-hill-leadership" },
      ...(table.mates ?? []).map((mate) => ({ starterDeckId: mate.deck })),
    ],
    seed: 7,
  };
  const probe = new SessionStore(new LocalEngineHost());
  await probe.start(config);
  const turn = await nextTurn(probe);
  const flip = turn?.legal.find((entry) => entry.action.kind === "changeForm");
  if (!table.alterEgo && flip) {
    await probe.dispatch(flip.example);
    await nextTurn(probe);
  }
  let game = withoutHand(probe.state.game!, 0);
  game = stand(game, 0, "hand", table.hand);
  game = stand(game, 0, "playArea", table.play ?? [], table.exhausted);
  game = stand(game, 0, "discard", table.discard ?? []);
  (table.mates ?? []).forEach((mate, index) => {
    if (mate.hand) game = stand(withoutHand(game, index + 1), index + 1, "hand", mate.hand);
    game = stand(game, index + 1, "playArea", mate.play ?? []);
    game = stand(game, index + 1, "discard", mate.discard ?? []);
  });
  return { game, config };
}

export async function startMariaHillGame(table: MariaTable): Promise<void> {
  const { game, config } = await mariaState(table);
  useDevHost(new DevStateHost(game, POOL_DEPS));
  await appSession().store.start(config);
}
