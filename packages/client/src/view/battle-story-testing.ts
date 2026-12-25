/**
 * What a campaign's battle-line tests share: a real run's next issue launched on the engine, and real commands played in
 * it. Test support only.
 */
import {
  applyCommand,
  type CampaignLogView,
  type Command,
  type GameEvent,
  type GameState,
  type InstanceId,
  type LogValue,
  type PendingChoice,
} from "@mc/engine";
import { cardId } from "@mc/content";
import { CampaignService } from "../campaign/campaign-service.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { MemoryCampaignStorage } from "../engine/campaign-storage.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { battleLinesFor, battleOpening, beatsTold } from "./battle-story-model.js";
import { sealForTable } from "./hidden-reverse.js";

const cardPool = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));

export interface Played {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

/** What `play` played, with its events by command too, as the game's own log holds them: each answer is a command. */
export interface PlayedCommands extends Played {
  readonly commands: readonly (readonly GameEvent[])[];
}

/** The option to answer a choice with, or undefined to leave it to `play`. */
export type Pick = (choice: PendingChoice) => string | undefined;

/** `command`, then every choice answered: as `pick` says, else with its fewest picks, or with its most where `eager`. */
export function play(
  game: GameState,
  command: Command | null,
  eager = false,
  pick: Pick = () => undefined,
): PlayedCommands {
  const commands: (readonly GameEvent[])[] = [];
  let state = game;
  let next = command;
  for (let step = 0; step < 80; step++) {
    if (next) {
      const result = applyCommand(state, next, POOL_DEPS);
      if (!result.ok) throw new Error(JSON.stringify(result.error));
      state = result.state;
      commands.push(result.events);
    }
    const choice = state.pendingChoice;
    if (!choice || state.outcome) return { state, events: commands.flat(), commands };
    const picked = pick(choice);
    const selectedOptionIds =
      picked !== undefined
        ? [picked]
        : choice.options.slice(0, eager ? choice.maxSelections : choice.minSelections).map((option) => option.optionId);
    next = { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds };
  }
  throw new Error("still choosing");
}

export const first = (game: GameState) => game.players.find((seat) => seat.playerId === game.firstPlayerId)!;
export const heroForm = (game: GameState) => play(game, { type: "changeForm", playerId: first(game).playerId }).state;
/** The card in this game: the copy holding threat, when others are still in the encounter deck. */
export const find = (game: GameState, id: string) => {
  const copies = Object.values(game.instances).filter((instance) => (instance.cardId as string) === id);
  const found = copies.find((instance) => instance.threat > 0) ?? copies[0];
  if (!found) throw new Error(`no ${id} in this game`);
  return found;
};
export const patch = (game: GameState, id: InstanceId, change: object): GameState => ({
  ...game,
  instances: { ...game.instances, [id]: { ...game.instances[id]!, ...change } },
});

/** `game` as if the campaign had recorded `shared` for the table, and `seat` for each hero. */
export const withLog = (
  game: GameState,
  shared: CampaignLogView["shared"],
  seat: CampaignLogView["shared"] = {},
): GameState => {
  const { log } = game.campaign!;
  const perSeat = log.perSeat.map((held) => ({ ...held, fields: { ...held.fields, ...seat } }));
  return { ...game, campaign: { ...game.campaign!, log: { ...log, shared: { ...log.shared, ...shared }, perSeat } } };
};
export const flag = (value: boolean): LogValue => ({ kind: "flag", value });
export const number = (value: number): LogValue => ({ kind: "number", value });
export const cards = (...ids: string[]): LogValue => ({ kind: "cardList", cardIds: ids.map((id) => cardId(id)) });

/** The scheme down to its last threat, then a real basic thwart by the first player's hero, who is in hero form. */
export const clear = (game: GameState, id: string): Played => {
  const scheme = find(game, id).instanceId;
  const hero = first(game).identity.instanceId;
  return play(patch(patch(game, scheme, { threat: 1 }), hero, { exhausted: false, statuses: {} }), {
    type: "basicThwart",
    playerId: first(game).playerId,
    thwarterInstanceId: hero,
    schemeInstanceId: scheme,
  });
};
/** Threat put on a main scheme by hand, enough to fill it. */
export const fill = (game: GameState, scheme: InstanceId): Played =>
  play(game, {
    type: "adjust",
    playerId: first(game).playerId,
    adjustment: { kind: "threat", instanceId: scheme, amount: 60 },
  });
/** The villain in play one hit from defeat, then a real attack by the first player's hero. */
export const beatVillain = (game: GameState): Played => {
  const hero = first(game).identity.instanceId;
  const ready = patch(game, hero, { exhausted: false, statuses: {} });
  return play(patch(ready, game.activeVillainId, { damage: 99, statuses: {} }), {
    type: "basicAttack",
    playerId: first(game).playerId,
    attackerInstanceId: hero,
    targetInstanceId: game.activeVillainId,
  });
};
/** Damage put on a card by hand. */
export const hurt = (game: GameState, card: string, amount: number) =>
  play(game, {
    type: "adjust",
    playerId: first(game).playerId,
    adjustment: { kind: "damage", instanceId: find(game, card).instanceId, amount },
  });

/** `card` dealt to the first player facedown, and every turn ended, so the villain phase reveals it. */
export const reveal = (game: GameState, card: string): Played => {
  const id = find(game, card).instanceId;
  const without = (pile: readonly InstanceId[]) => pile.filter((each) => each !== id);
  let state: GameState = {
    ...game,
    encounterDecks: Object.fromEntries(
      Object.entries(game.encounterDecks).map(([deck, piles]) => [
        deck,
        { ...piles, deck: without(piles.deck), discard: without(piles.discard) },
      ]),
    ) as GameState["encounterDecks"],
    players: game.players.map((seat) => ({
      ...seat,
      dealtEncounter: [...(seat.playerId === game.firstPlayerId ? [id] : []), ...without(seat.dealtEncounter)],
    })),
  };
  const events: GameEvent[] = [];
  for (const { playerId } of game.players) {
    // The first player is in hero form already; the next one is about to be the first player.
    if (playerId !== game.firstPlayerId) state = play(state, { type: "changeForm", playerId }).state;
    const ended = play(state, { type: "endTurn", playerId });
    state = ended.state;
    events.push(...ended.events);
  }
  return { state, events };
};

/** Every player ends their turn, and the villain phase runs; choices are answered as `play` answers them. */
export const endRound = (game: GameState, ...answers: [eager?: boolean, pick?: Pick]) => {
  let state = game;
  const commands: (readonly GameEvent[])[] = [];
  for (const { playerId } of game.players) {
    const ended = play(state, { type: "endTurn", playerId }, ...answers);
    state = ended.state;
    commands.push(...ended.commands);
  }
  return { state, events: commands.flat(), commands };
};

/** An event the engine sends for a card this game may not have out: a scheme or a character defeated. */
export const defeat = (kind: "schemeDefeated" | "characterDefeated", id: string): GameEvent[] => [
  { type: kind, instanceId: "x", cardId: id } as unknown as GameEvent,
];

/** One campaign's battles: `seed` composes the issue after a stop, for real; `pick` answers setup's own choices. */
export function battlesOf<Stop>(
  campaignId: string,
  seed: (service: CampaignService, stop: Stop) => Promise<CampaignRecord>,
  pick?: Pick,
) {
  const at = (nodeId: string) => ({ scenarioId: nodeId, campaign: { campaignId, nodeId } });
  /** The issue after `stop`, launched, with the opening choices answered: its state, and all that setup logged. */
  const setup = async (stop: Stop): Promise<Played> => {
    const service = new CampaignService({
      storage: new MemoryCampaignStorage(),
      campaignDeps: { pool: cardPool },
      engineDeps: POOL_DEPS,
    });
    const composed = await seed(service, stop);
    const session = new EngineSessionCore({ storage: new MemoryGameStorage() });
    const started = await session.start(service.launchConfig(composed));
    // The engine's own state: the snapshot is sealed for the table, and an accusation needs the envelope's cards.
    const { state, events } = play({ ...session.save().initialState, cardPool }, null, false, pick);
    return { state, events: [...started.snapshot.events, ...events] };
  };
  const lines = (node: string, { state, events }: Played): string[] =>
    battleLinesFor(events, sealForTable(state), at(node), new Set()).map((line) => line.id);
  return {
    at,
    setup,
    battle: async (stop: Stop): Promise<GameState> => (await setup(stop)).state,
    opening: (game: GameState, node: string): string[] =>
      battleOpening(sealForTable(game), at(node)).map((line) => line.id),
    lines,
    /** The beats told over several commands, the first being setup's (its opening lines left out). */
    told: (node: string, commands: readonly (readonly GameEvent[])[], state: GameState): string[] =>
      beatsTold({ entries: commands, whole: true }, sealForTable(state), at(node))
        .filter(({ beat }) => beat.on.kind !== "opening")
        .map((beat) => beat.id),
    /** The lines told as each of the main scheme's stages after the first is revealed, by the name printed on it. */
    stageLines: (game: GameState, node: string): Record<string, string[]> => {
      const scheme = game.cardPool[game.instances[game.mainScheme.instanceId]!.cardId as string]!;
      if (scheme.type !== "main_scheme") throw new Error("no main scheme");
      return Object.fromEntries(
        scheme.stages.slice(1).map((stage, index) => {
          const events = [{ type: "mainSchemeAdvanced", stageIndex: index + 1 } as GameEvent];
          return [stage.name, lines(node, { state: game, events })];
        }),
      );
    },
  };
}

/** Every issue's setup, and its battle in hero form, reached by winning the ones before it: `setup` takes the wins. */
export async function everyIssue<Node extends string>(
  nodes: readonly Node[],
  setup: (wins: number) => Promise<Played>,
): Promise<{ setups: Record<Node, Played>; battles: Record<Node, GameState> }> {
  const setups = {} as Record<Node, Played>;
  const battles = {} as Record<Node, GameState>;
  for (const [wins, node] of nodes.entries()) {
    setups[node] = await setup(wins);
    battles[node] = heroForm(setups[node].state);
  }
  return { setups, battles };
}
