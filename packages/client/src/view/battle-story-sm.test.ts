import { describe, expect, test } from "vitest";
import { applyCommand, type Command, type GameEvent, type GameState } from "@mc/engine";
import { cardId } from "@mc/content";
import { CampaignService } from "../campaign/campaign-service.js";
import { seedSmComposed, type SmRunStop } from "../campaign/dev-fixtures.js";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { MemoryCampaignStorage } from "../engine/campaign-storage.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { battleLinesFor, battleOpening } from "./battle-story-model.js";

const NONE: ReadonlySet<string> = new Set();
const cardPool = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));
const at = (nodeId: string) => ({ scenarioId: nodeId, campaign: { campaignId: "sm", nodeId } });
type LogEntries = NonNullable<GameState["campaign"]>["log"]["shared"];

/** The issue after `stop`, launched with Ghost-Spider and Miles Morales, the opening choices answered. */
async function battle(stop: SmRunStop): Promise<GameState> {
  const service = new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: cardPool },
    engineDeps: POOL_DEPS,
  });
  const composed = await seedSmComposed(service, stop);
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
const find = (game: GameState, id: string) => {
  const found = Object.values(game.instances).find((instance) => (instance.cardId as string) === id);
  if (!found) throw new Error(`no ${id} in this game`);
  return found;
};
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
/** The main scheme filled by hand, so its next stage is revealed. */
const advance = (game: GameState, scheme: string) =>
  play(game, {
    type: "adjust",
    playerId: first(game).playerId,
    adjustment: { kind: "threat", instanceId: find(game, scheme).instanceId, amount: 30 },
  });
/**
 * The first player's hero, changed for real, takes a side scheme's last threat with a basic thwart. The minions in
 * play are taken out of the way first: one of them (Life-Size Decoy) forbids thwarting side schemes.
 */
const clear = (game: GameState, id: string) => {
  const hero = play(game, { type: "changeForm", playerId: first(game).playerId }).state;
  const scheme = find(hero, id).instanceId;
  const ready = {
    ...hero,
    players: hero.players.map((seat) => ({
      ...seat,
      playArea: seat.playArea.filter((card) => !hero.instances[card]!.engagedWith),
    })),
    instances: { ...hero.instances, [scheme]: { ...hero.instances[scheme]!, threat: 1 } },
  };
  return play(ready, {
    type: "basicThwart",
    playerId: first(ready).playerId,
    thwarterInstanceId: first(ready).identity.instanceId,
    schemeInstanceId: scheme,
  });
};
const defeat = (kind: "schemeDefeated" | "characterDefeated", id: string) => [
  { type: kind, instanceId: "x", cardId: id } as unknown as GameEvent,
];
const number = (value: number) => ({ kind: "number", value }) as const;
const cards = (...ids: string[]) => ({ kind: "cardList", cardIds: ids.map((id) => cardId(id)) }) as const;

describe("Sinister Motives' battle lines", () => {
  test("Sandman: the opening explains the sand and the reputation; the crowd turns with the first counter", async () => {
    const game = await battle("fresh");
    expect(opening(game, "sandman")).toEqual(["sandman-opening", "sandman-reputation"]);
    const outcry = find(game, "27174a");
    const removed = [
      { type: "counterRemoved", instanceId: outcry.instanceId, counterType: "notoriety" } as unknown as GameEvent,
    ];
    expect(outcry.counters["notoriety"]).toBeGreaterThan(0);
    expect(lines("sandman", { state: game, events: removed })).toEqual(["sandman-outcry"]);
    for (const id of ["27176", "27177", "27178", "27179", "27180"])
      expect(lines("sandman", { state: game, events: defeat("schemeDefeated", id) })).toEqual(["sandman-service"]);
    expect(lines("sandman", { state: game, events: defeat("schemeDefeated", "27068") })).toEqual(["sandman-trap"]);
    expect(lines("sandman", { state: game, events: defeat("characterDefeated", "27128") })).toEqual(["sandman-rhino"]);
  }, 60_000);

  test("Venom: the bell is heard when it rings, not when it goes quiet", async () => {
    const game = await battle("afterIssue1");
    expect(opening(game, "venom")).toEqual(["venom-opening", "venom-opening-bell"]);
    const bell = find(game, "27077a");
    const rung = [{ type: "cardFlipped", instanceId: bell.instanceId, flipped: true } as GameEvent];
    expect(lines("venom", { state: game, events: rung })).toEqual(["venom-bell"]);
    const quiet = [{ type: "cardFlipped", instanceId: bell.instanceId, flipped: false } as GameEvent];
    expect(lines("venom", { state: game, events: quiet })).toEqual([]);
    expect(lines("venom", { state: game, events: defeat("schemeDefeated", "27079") })).toEqual(["venom-guard"]);
    expect(lines("venom", { state: game, events: defeat("schemeDefeated", "27081") })).toEqual(["venom-tantrum"]);
  }, 60_000);

  test("Mysterio: Venom is the first player's ally, and stage 2 opens the second act", async () => {
    const game = await battle("afterIssue2");
    expect(find(game, "27190").controllerId).toBe(game.firstPlayerId);
    expect(opening(game, "mysterio")).toEqual(["mysterio-opening", "mysterio-opening-venom"]);
    expect(lines("mysterio", advance(game, "27087a"))).toContain("mysterio-edge");
    expect(lines("mysterio", { state: game, events: defeat("characterDefeated", "27091") })).toEqual([
      "mysterio-apparition",
    ]);
  }, 60_000);

  test("The Sinister Six: the nightmare that followed or did not, and the way out", async () => {
    const game = await battle("afterIssue3");
    const node = "sinister-six";
    expect(opening(withLog(game, { wakingNightmare: number(2) }), node)).toEqual([
      "six-opening-nightmare",
      "six-opening",
    ]);
    expect(opening(withLog(game, { wakingNightmare: number(0) }), node)).toEqual(["six-opening-awake", "six-opening"]);
    const down = lines(node, { state: game, events: defeat("characterDefeated", "27099") });
    expect(down).toEqual(["six-down"]);
    expect(lines(node, { state: game, events: defeat("schemeDefeated", "27177") })).toEqual(["six-service"]);
    const barricade = lines(node, { state: game, events: defeat("schemeDefeated", "27107") });
    expect(barricade).toEqual(["six-barricade"]);
    expect(lines(node, advance(game, "27100a"))).toContain("six-beatdown");
    expect(lines(node, clear(game, "27102a"))).toContain("six-chase");
  }, 60_000);

  test("Venom Goblin: who is still standing from issue #4", async () => {
    const game = await battle("afterIssue4");
    const node = "venom-goblin";
    const standing = withLog(game, { lastOnesStanding: cards("27094") });
    const clearRun = withLog(game, { lastOnesStanding: cards() });
    expect(opening(standing, node)).toEqual(["goblin-opening-standing", "goblin-opening"]);
    expect(opening(clearRun, node)).toEqual(["goblin-opening-clear", "goblin-opening"]);
    const again = defeat("characterDefeated", "27158");
    expect(lines(node, { state: standing, events: again })).toEqual(["goblin-old-friend"]);
    expect(lines(node, { state: clearRun, events: again })).toEqual([]);
    expect(lines(node, { state: game, events: defeat("schemeDefeated", "27124") })).toEqual(["goblin-mass"]);
    const infested = play(game, {
      type: "adjust",
      playerId: first(game).playerId,
      adjustment: { kind: "threat", instanceId: game.mainScheme.instanceId, amount: 40 },
    });
    expect(lines(node, infested)).toEqual(["goblin-infested"]);
  }, 60_000);
});
