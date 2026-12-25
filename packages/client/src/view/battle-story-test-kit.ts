/** What the battle-story tests share: a campaign's battles reached for real, and real commands played in them. */
import { applyCommand, type Command, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { cardId } from "@mc/content";
import { CampaignService } from "../campaign/campaign-service.js";
import { seedComposedAfter } from "../campaign/dev-fixtures.js";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../engine/campaign-storage.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { battleLinesFor, battleOpening } from "./battle-story-model.js";

/** Where this game's battle is played. */
export const at = (game: GameState, nodeId: string) => ({
  scenarioId: nodeId,
  campaign: { campaignId: game.campaign!.campaignId as string, nodeId },
});
const NONE: ReadonlySet<string> = new Set();
const cardPool = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));
export type LogEntries = NonNullable<GameState["campaign"]>["log"]["shared"];
export interface Played {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

/** `command`, then every choice answered with its fewest picks. */
export function play(game: GameState, command: Command | null): Played {
  const events: GameEvent[] = [];
  let state = game;
  let next = command;
  for (let step = 0; step < 80; step++) {
    if (next) {
      const result = applyCommand(state, next, POOL_DEPS);
      if (!result.ok) throw new Error(JSON.stringify(result.error));
      state = result.state;
      events.push(...result.events);
    }
    const choice = state.pendingChoice;
    if (!choice || state.outcome) return { state, events };
    const selectedOptionIds = choice.options.slice(0, choice.minSelections).map((option) => option.optionId);
    next = { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds };
  }
  throw new Error("still choosing");
}

export const first = (game: GameState) => game.players.find((seat) => seat.playerId === game.firstPlayerId)!;
export const patch = (game: GameState, id: InstanceId, change: object): GameState => ({
  ...game,
  instances: { ...game.instances, [id]: { ...game.instances[id]!, ...change } },
});
/** `card`'s copy in this game: the one holding threat, when other copies are still in the encounter deck. */
export const find = (game: GameState, card: string) => {
  const copies = Object.values(game.instances).filter((instance) => (instance.cardId as string) === card);
  const found = copies.find((instance) => instance.threat > 0) ?? copies[0];
  if (!found) throw new Error(`${card} is not in this game`);
  return found.instanceId;
};
export const withLog = (game: GameState, shared: LogEntries): GameState => ({
  ...game,
  campaign: {
    ...game.campaign!,
    log: { ...game.campaign!.log, shared: { ...game.campaign!.log.shared, ...shared } },
  },
});
export const lines = (node: string, played: Played) =>
  battleLinesFor(played.events, played.state, at(played.state, node), NONE).map((line) => line.id);
export const openingWith = (game: GameState, node: string, shared: LogEntries) =>
  battleOpening(withLog(game, shared), at(game, node)).map((line) => line.id);

/** `scheme` one threat from cleared, then a real thwart by the first player's hero. */
export const clear = (game: GameState, scheme: string): Played => {
  const id = find(game, scheme);
  const hero = first(game).identity.instanceId;
  return play(patch(patch(game, id, { threat: 1 }), hero, { exhausted: false, statuses: NO_STATUSES }), {
    type: "basicThwart",
    playerId: first(game).playerId,
    thwarterInstanceId: hero,
    schemeInstanceId: id,
  });
};
/** The main scheme filled by hand, so its next stage is revealed. */
export const advance = (game: GameState) =>
  play(game, {
    type: "adjust",
    playerId: first(game).playerId,
    adjustment: { kind: "threat", instanceId: game.mainScheme.instanceId, amount: 60 },
  });
/** The lines told as each of the main scheme's stages after the first is revealed, by the name printed on that stage. */
export const stageLines = (game: GameState, node: string): Record<string, string[]> => {
  const scheme = game.cardPool[game.instances[game.mainScheme.instanceId]!.cardId as string]!;
  if (scheme.type !== "main_scheme") throw new Error("no main scheme");
  return Object.fromEntries(
    scheme.stages.slice(1).map((stage, index) => {
      const events = [{ type: "mainSchemeAdvanced", stageIndex: index + 1 } as GameEvent];
      return [stage.name, lines(node, { state: game, events })];
    }),
  );
};
/** The villain in play one hit from defeat, then a real attack by the first player's hero. */
export const beatVillain = (game: GameState): Played => {
  const hero = first(game).identity.instanceId;
  const ready = patch(game, hero, { exhausted: false, statuses: NO_STATUSES });
  return play(patch(ready, game.activeVillainId, { damage: 99, statuses: NO_STATUSES }), {
    type: "basicAttack",
    playerId: first(game).playerId,
    attackerInstanceId: hero,
    targetInstanceId: game.activeVillainId,
  });
};
const NO_STATUSES = { stunned: 0, confused: 0, tough: 0 };
export const cards = (...ids: string[]) => ({ kind: "cardList", cardIds: ids.map((id) => cardId(id)) }) as const;

export const flag = (value: boolean) => ({ kind: "flag", value }) as const;
export const number = (value: number) => ({ kind: "number", value }) as const;
/** Damage put on a card by hand. */
export const hurt = (game: GameState, card: string, amount: number) =>
  play(game, {
    type: "adjust",
    playerId: first(game).playerId,
    adjustment: { kind: "damage", instanceId: find(game, card), amount },
  });

/** What each battle's setup logged, by node: the deal and the opening choices. */
export const setups: Record<string, Played> = {};

/** `card` dealt to the first player facedown, and every turn ended, so the villain phase reveals it. */
export const reveal = (game: GameState, card: string): Played => {
  const id = find(game, card);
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

/** Every issue's battle, reached by winning the ones before it, its opening choices answered, in hero form. */
export async function battlesOf<Node extends string>(
  nodes: readonly Node[],
  seed: (service: CampaignService) => Promise<CampaignRecord>,
): Promise<Record<Node, GameState>> {
  const battles = {} as Record<Node, GameState>;
  for (const [wins, node] of nodes.entries()) {
    const service = new CampaignService({
      storage: new MemoryCampaignStorage(),
      campaignDeps: { pool: cardPool },
      engineDeps: POOL_DEPS,
    });
    const composed = await seedComposedAfter(service, await seed(service), wins);
    const started = await new EngineSessionCore({ storage: new MemoryGameStorage() }).start(
      service.launchConfig(composed),
    );
    const { state: game, events } = play({ ...started.snapshot.state, cardPool } as GameState, null);
    setups[node] = { state: game, events: [...started.snapshot.events, ...events] };
    battles[node] = play(game, { type: "changeForm", playerId: first(game).playerId }).state;
  }
  return battles;
}
