import { describe, expect, test } from "vitest";
import { applyCommand, type Command, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { cardId } from "@mc/content";
import { CampaignService } from "../campaign/campaign-service.js";
import { seedTrorsComposed, type DesignRunStop } from "../campaign/dev-fixtures.js";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { MemoryCampaignStorage } from "../engine/campaign-storage.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { battleLinesFor, battleOpening } from "./battle-story-model.js";

const NONE: ReadonlySet<string> = new Set();
const cardPool = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));
const at = (nodeId: string) => ({ scenarioId: nodeId, campaign: { campaignId: "trors", nodeId } });
type LogEntries = NonNullable<GameState["campaign"]>["log"]["shared"];

/** The issue after `stop`, launched with Hawkeye and Spider-Woman, the opening choices answered. */
async function battle(stop: DesignRunStop): Promise<GameState> {
  const service = new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: cardPool },
    engineDeps: POOL_DEPS,
  });
  const composed = await seedTrorsComposed(service, stop);
  const started = await new EngineSessionCore({ storage: new MemoryGameStorage() }).start(
    service.launchConfig(composed),
  );
  return play({ ...started.snapshot.state, cardPool } as GameState, null).state;
}

/** `command`, then every choice answered with its fewest picks. */
function play(game: GameState, command: Command | null): { state: GameState; events: GameEvent[] } {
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

const first = (game: GameState) => game.players.find((seat) => seat.playerId === game.firstPlayerId)!;
const heroForm = (game: GameState) => play(game, { type: "changeForm", playerId: first(game).playerId }).state;
const find = (game: GameState, id: string) => {
  const found = Object.values(game.instances).find((instance) => (instance.cardId as string) === id);
  if (!found) throw new Error(`no ${id} in this game`);
  return found;
};
const patch = (game: GameState, id: InstanceId, change: object): GameState => ({
  ...game,
  instances: { ...game.instances, [id]: { ...game.instances[id]!, ...change } },
});
const withLog = (game: GameState, shared: LogEntries): GameState => ({
  ...game,
  campaign: {
    ...game.campaign!,
    log: { ...game.campaign!.log, shared: { ...game.campaign!.log.shared, ...shared } },
  },
});
const opening = (game: GameState, node: string) => battleOpening(game, at(node)).map((line) => line.id);
const lines = (node: string, result: { state: GameState; events: GameEvent[] }) =>
  battleLinesFor(result.events, result.state, at(node), NONE).map((line) => line.id);
/** The scheme down to its last threat, then a real basic thwart by the first player's hero. */
const clear = (game: GameState, id: string) => {
  const scheme = find(game, id).instanceId;
  const hero = first(game).identity.instanceId;
  return play(patch(patch(game, scheme, { threat: 1 }), hero, { exhausted: false, statuses: {} }), {
    type: "basicThwart",
    playerId: first(game).playerId,
    thwarterInstanceId: hero,
    schemeInstanceId: scheme,
  });
};
/** The main scheme filled by hand, so its next stage is revealed. */
const advance = (game: GameState, scheme: string) =>
  play(game, {
    type: "adjust",
    playerId: first(game).playerId,
    adjustment: { kind: "threat", instanceId: find(game, scheme).instanceId, amount: 30 },
  });
const defeat = (kind: "schemeDefeated" | "characterDefeated", id: string) => [
  { type: kind, instanceId: "x", cardId: id } as unknown as GameEvent,
];
const number = (value: number) => ({ kind: "number", value }) as const;
const cards = (...ids: string[]) => ({ kind: "cardList", cardIds: ids.map((id) => cardId(id)) }) as const;

describe("The Rise of Red Skull's battle lines", () => {
  test("Crossbones: the opening, both later stages of the main scheme, and his two side schemes", async () => {
    const game = heroForm(await battle("fresh"));
    expect(opening(game, "crossbones")).toEqual(["crossbones-opening"]);
    const second = advance(game, "04061a");
    expect(lines("crossbones", second)).toContain("crossbones-gem");
    expect(lines("crossbones", advance(second.state, "04061a"))).toContain("crossbones-getaway");
    expect(lines("crossbones", { state: game, events: defeat("schemeDefeated", "04070") })).toEqual([
      "crossbones-assault",
    ]);
    expect(lines("crossbones", { state: game, events: defeat("schemeDefeated", "04071") })).toEqual([
      "crossbones-staff",
    ]);
  }, 60_000);

  test("Absorbing Man: the prototypes that came out in issue #1 are named only when there are some", async () => {
    const game = await battle("afterIssue1");
    expect(opening(withLog(game, { experimental: cards("04072") }), "absorbing-man")).toEqual([
      "creel-opening",
      "creel-opening-weapons",
    ]);
    expect(opening(withLog(game, { experimental: cards() }), "absorbing-man")).toEqual(["creel-opening"]);
    const [creel] = battleOpening(game, at("absorbing-man"));
    expect(creel?.speaker?.name).toBe("Absorbing Man");
    for (const [id, line] of [
      ["04154", "creel-patrol"],
      ["04092", "creel-power"],
      ["04091", "creel-avalanche"],
    ] as const)
      expect(lines("absorbing-man", { state: game, events: defeat("schemeDefeated", id) })).toEqual([line]);
  }, 60_000);

  test("Taskmaster: the patrol really clears, and a captive walks out", async () => {
    const game = heroForm(await battle("afterIssue2"));
    expect(opening(game, "taskmaster")).toEqual(["taskmaster-opening", "taskmaster-opening-captives"]);
    expect(lines("taskmaster", clear(game, "04154"))).toEqual(["taskmaster-patrol"]);
    const freed = lines("taskmaster", { state: game, events: defeat("schemeDefeated", "04107") });
    expect(freed).toEqual(["taskmaster-rescue"]);
  }, 60_000);

  test("Zola: Hydra Prison really opens, and stage 2 brings the finished work", async () => {
    const game = heroForm(await battle("afterIssue3"));
    expect(opening(game, "zola")).toEqual(["zola-opening", "zola-opening-tanks"]);
    expect(lines("zola", clear(game, "04122"))).toEqual(["zola-prison"]);
    expect(lines("zola", advance(game, "04112a"))).toContain("zola-doctor");
  }, 60_000);

  test("Red Skull: Creel's delay, The Red House falling for real, and who was left on the island", async () => {
    const game = heroForm(await battle("afterIssue4"));
    const node = "red-skull";
    expect(opening(withLog(game, { delayCounters: number(3) }), node)).toEqual([
      "skull-opening-delay",
      "skull-opening-house",
    ]);
    expect(opening(withLog(game, { delayCounters: number(0) }), node)).toEqual([
      "skull-opening-fast",
      "skull-opening-house",
    ]);
    expect(lines(node, clear(game, "04139"))).toEqual(["skull-house"]);
    const camps = defeat("schemeDefeated", "04141");
    const lost = withLog(game, { imprisonedAllies: cards("04002") });
    expect(lines(node, { state: lost, events: camps })).toEqual(["skull-camps-lost"]);
    const saved = withLog(game, { imprisonedAllies: cards() });
    expect(lines(node, { state: saved, events: camps })).toEqual(["skull-camps"]);
    expect(lines(node, { state: game, events: defeat("characterDefeated", "04130") })).toEqual(["skull-sleeper"]);
    expect(lines(node, advance(game, "04128a"))).toContain("skull-world");
  }, 60_000);
});
