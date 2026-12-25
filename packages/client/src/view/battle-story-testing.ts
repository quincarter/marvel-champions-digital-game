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
  /** The same events by command, as the game's own log holds them: the answer to each choice is a command. */
  readonly commands: readonly (readonly GameEvent[])[];
}

type Launched = Pick<Played, "state" | "events">;

/**
 * `command`, then every choice answered: with the option `pick` names, else with its fewest picks and any offer refused,
 * or with its most where `eager`.
 */
export function play(
  game: GameState,
  command: Command | null,
  eager = false,
  pick: (choice: PendingChoice) => string | undefined = () => undefined,
): Played {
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
    const refusal = eager ? undefined : choice.options.find((option) => option.label.startsWith("Do not "));
    const picked = pick(choice);
    const fallback = (refusal ? [refusal] : choice.options)
      .slice(0, eager ? choice.maxSelections : choice.minSelections)
      .map((option) => option.optionId);
    const selectedOptionIds = picked === undefined ? fallback : [picked];
    next = { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds };
  }
  throw new Error("still choosing");
}

export const first = (game: GameState) => game.players.find((seat) => seat.playerId === game.firstPlayerId)!;
export const heroForm = (game: GameState) => play(game, { type: "changeForm", playerId: first(game).playerId }).state;
export const find = (game: GameState, id: string) => {
  const found = Object.values(game.instances).find((instance) => (instance.cardId as string) === id);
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
export const number = (value: number): LogValue => ({ kind: "number", value });
export const cards = (...ids: string[]): LogValue => ({ kind: "cardList", cardIds: ids.map((id) => cardId(id)) });

/** The scheme down to its last threat, then a real basic thwart by the first player's hero, who is in hero form. */
export const clear = (game: GameState, id: string, eager = false): Played => {
  const scheme = find(game, id).instanceId;
  const hero = first(game).identity.instanceId;
  return play(
    patch(patch(game, scheme, { threat: 1 }), hero, { exhausted: false, statuses: {} }),
    {
      type: "basicThwart",
      playerId: first(game).playerId,
      thwarterInstanceId: hero,
      schemeInstanceId: scheme,
    },
    eager,
  );
};
/** Threat put on a main scheme by hand, enough to fill it. */
export const fill = (game: GameState, scheme: InstanceId): Played =>
  play(game, {
    type: "adjust",
    playerId: first(game).playerId,
    adjustment: { kind: "threat", instanceId: scheme, amount: 40 },
  });
/** The table's own correction, big enough to finish a card: its damage, or its threat taken off. */
export const finish = (game: GameState, kind: "damage" | "threat", id: InstanceId): Played =>
  play(game, {
    type: "adjust",
    playerId: first(game).playerId,
    adjustment: { kind, instanceId: id, amount: kind === "damage" ? 40 : -40 },
  });
/** An event the engine sends for a card this game may not have out: a scheme or a character defeated. */
export const defeat = (kind: "schemeDefeated" | "characterDefeated", id: string): GameEvent[] => [
  { type: kind, instanceId: "x", cardId: id } as unknown as GameEvent,
];

/** One campaign's battles: `seed` composes the issue after a stop, for real. */
export function battlesOf<Stop>(
  campaignId: string,
  seed: (service: CampaignService, stop: Stop) => Promise<CampaignRecord>,
) {
  const at = (nodeId: string) => ({ scenarioId: nodeId, campaign: { campaignId, nodeId } });
  /** The issue after `stop`, launched: the game before its opening choices, and what its setup sent. */
  const launch = async (stop: Stop): Promise<Launched> => {
    const service = new CampaignService({
      storage: new MemoryCampaignStorage(),
      campaignDeps: { pool: cardPool },
      engineDeps: POOL_DEPS,
    });
    const composed = await seed(service, stop);
    const session = new EngineSessionCore({ storage: new MemoryGameStorage() });
    const started = await session.start(service.launchConfig(composed));
    // The engine's own state: the snapshot is sealed for the table, and an accusation needs the envelope's cards.
    return { state: { ...session.save().initialState, cardPool }, events: started.snapshot.events };
  };
  return {
    launch,
    /** The issue after `stop`, launched, with the opening choices answered. */
    battle: async (stop: Stop): Promise<GameState> => play((await launch(stop)).state, null).state,
    opening: (game: GameState, node: string): string[] =>
      battleOpening(sealForTable(game), at(node)).map((line) => line.id),
    lines: (node: string, { state, events }: Launched): string[] =>
      battleLinesFor(events, sealForTable(state), at(node), new Set()).map((line) => line.id),
    /** The beats told command by command, after setup. */
    during: (node: string, { state, commands }: Pick<Played, "state" | "commands">): string[] =>
      beatsTold({ entries: [[], ...commands], whole: true }, sealForTable(state), at(node), 1).map((beat) => beat.id),
    /** Every beat told over a whole game: its setup's events, then each command's. */
    told: (node: string, entries: readonly (readonly GameEvent[])[], state: GameState): string[] =>
      beatsTold({ entries, whole: true }, sealForTable(state), at(node)).map((beat) => beat.id),
  };
}
