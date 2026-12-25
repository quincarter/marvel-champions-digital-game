import { describe, expect, test } from "vitest";
import { applyCommand, type Command, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { cardId } from "@mc/content";
import { CampaignService } from "../campaign/campaign-service.js";
import { seedGmwComposed, seedGmwRun, type GmwRunStop } from "../campaign/dev-fixtures.js";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { MemoryCampaignStorage } from "../engine/campaign-storage.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { battleLinesFor, battleOpening } from "./battle-story-model.js";

const NONE: ReadonlySet<string> = new Set();
const cardPool = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));
const at = (nodeId: string) => ({ scenarioId: nodeId, campaign: { campaignId: "gmw", nodeId } });
type LogEntries = NonNullable<GameState["campaign"]>["log"]["shared"];

/** The issue after `stop`, launched: Groot and Rocket, with what setup had logged so far. */
async function launch(stop: GmwRunStop): Promise<{ state: GameState; events: readonly GameEvent[] }> {
  const service = new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: cardPool },
    engineDeps: POOL_DEPS,
  });
  const composed = await seedGmwComposed(service, await seedGmwRun(service, stop));
  const started = await new EngineSessionCore({ storage: new MemoryGameStorage() }).start(
    service.launchConfig(composed),
  );
  return { state: { ...started.snapshot.state, cardPool } as GameState, events: started.snapshot.events };
}

/** The same, the opening choices answered. */
const battle = async (stop: GmwRunStop) => play((await launch(stop)).state, null).state;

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
const find = (game: GameState, ...cards: string[]) =>
  Object.values(game.instances).find((instance) => cards.includes(instance.cardId as string))!;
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
const thwart = (game: GameState, scheme: InstanceId) =>
  play(game, {
    type: "basicThwart",
    playerId: first(game).playerId,
    thwarterInstanceId: first(game).identity.instanceId,
    schemeInstanceId: scheme,
  });
const attack = (game: GameState, attacker: InstanceId, target: InstanceId) =>
  play(game, {
    type: "basicAttack",
    playerId: first(game).playerId,
    attackerInstanceId: attacker,
    targetInstanceId: target,
  });
/** The main scheme filled by hand, so its next stage is revealed. */
const advance = (game: GameState, scheme: string) =>
  play(game, {
    type: "adjust",
    playerId: first(game).playerId,
    adjustment: { kind: "threat", instanceId: find(game, scheme).instanceId, amount: 30 },
  });
const number = (value: number) => ({ kind: "number", value }) as const;
const cards = (...ids: string[]) => ({ kind: "cardList", cardIds: ids.map((id) => cardId(id)) }) as const;

describe("The Galaxy's Most Wanted's battle lines", () => {
  test("Badoon: the opening, a real thwart of the Blitz, and the invasion", async () => {
    const game = heroForm(await battle("fresh"));
    expect(opening(game, "brotherhood-of-badoon")).toEqual(["badoon-opening"]);
    const blitz = find(game, "16178a");
    const cleared = thwart(patch(game, blitz.instanceId, { threat: 1 }), blitz.instanceId);
    expect(lines("brotherhood-of-badoon", cleared)).toEqual(["badoon-blitz"]);
    const invaded = { state: game, events: [{ type: "mainSchemeAdvanced", stageIndex: 1 } as GameEvent] };
    expect(lines("brotherhood-of-badoon", invaded)).toEqual(["badoon-invasion"]);
  }, 60_000);

  test("the headhunter is greeted differently once the log has a mark", async () => {
    const game = await battle("afterIssue1");
    const down = [{ type: "characterDefeated", instanceId: "x", cardId: "16183" } as unknown as GameEvent];
    const at2 = (marks: number) =>
      lines("infiltrate-the-museum", {
        state: withLog(game, { headhunterDefeated: number(marks) }),
        events: down,
      });
    expect(at2(0)).toEqual(["museum-headhunter"]);
    expect(at2(1)).toEqual(["museum-headhunter-again"]);
    expect(opening(withLog(game, { headhunterDefeated: number(1) }), "infiltrate-the-museum")).toEqual([
      "museum-opening",
      "museum-bounty",
    ]);
    expect(opening(game, "infiltrate-the-museum")).toEqual(["museum-opening"]);
  }, 60_000);

  test("Museum: what setup puts in The Collection, Expert's card from hand included, is not the first capture", async () => {
    for (const stop of ["afterIssue1", "expertAfterIssue1"] as const) {
      const started = await launch(stop);
      const answered = play(started.state, null);
      const taken = [...started.events, ...answered.events].filter(
        (event) => event.type === "cardMoved" && event.to.kind === "scenarioArea",
      );
      expect(taken.length, stop).toBe(stop === "afterIssue1" ? 2 : 4);
      expect(lines("infiltrate-the-museum", { state: started.state, events: [...started.events] }), stop).toEqual([]);
      expect(lines("infiltrate-the-museum", answered), stop).not.toContain("museum-taken");
    }
  }, 60_000);

  test("Museum: an ally that really falls goes to The Collection and the Collector remarks on it", async () => {
    const game = heroForm(await battle("afterIssue1"));
    const seat = first(game);
    const ally = seat.deck.find((id) => game.cardPool[game.instances[id]!.cardId as string]?.type === "ally")!;
    const card = game.cardPool[game.instances[ally]!.cardId as string] as { hp: number };
    const inPlay = patch(
      {
        ...game,
        players: game.players.map((player) =>
          player.playerId === seat.playerId
            ? { ...player, deck: player.deck.filter((id) => id !== ally), playArea: [...player.playArea, ally] }
            : player,
        ),
      },
      ally,
      { faceup: true, controllerId: seat.playerId, damage: card.hp - 1 },
    );
    const fallen = attack(inPlay, ally, inPlay.activeVillainId);
    expect(fallen.state.scenarioAreas?.["The Collection"]).toContain(ally);
    expect(lines("infiltrate-the-museum", fallen)).toEqual(["museum-taken"]);
    // The card's owner is named, whoever's turn it is.
    const rocket = game.players[1]!;
    const theirs = patch(fallen.state, ally, { ownerId: rocket.playerId });
    const [line] = battleLinesFor(fallen.events, theirs, at("infiltrate-the-museum"), NONE);
    expect(line?.text).toContain("Do not fret, Rocket Raccoon.");
    const gallery = find(game, "16179a");
    const cleared = thwart(patch(game, gallery.instanceId, { threat: 1 }), gallery.instanceId);
    expect(lines("infiltrate-the-museum", cleared)).toEqual(["museum-gallery", "museum-taken"]);
  }, 60_000);

  test("Escape: the opening remembers The Collection; the Collector folds and both stages clear for real", async () => {
    const composed = await battle("afterIssue2");
    expect(opening(withLog(composed, { collection: cards() }), "escape-the-museum")).toEqual([
      "escape-opening-clean",
      "escape-opening",
    ]);
    expect(opening(withLog(composed, { collection: cards("16002") }), "escape-the-museum")).toEqual([
      "escape-opening-taken",
      "escape-opening",
    ]);

    const game = heroForm(composed);
    const collector = game.instances[game.activeVillainId]!;
    const card = game.cardPool[collector.cardId as string] as unknown as {
      sides: { stages: { hp: { perPlayer: number } }[] }[];
    };
    const hp = card.sides[0]!.stages[0]!.hp.perPlayer * game.players.length;
    const folded = attack(
      patch(game, collector.instanceId, { damage: hp - 1, statuses: { ...collector.statuses, tough: 0 } }),
      first(game).identity.instanceId,
      collector.instanceId,
    );
    expect(lines("escape-the-museum", folded)).toContain("escape-knocked");

    const scheme = find(game, "16082a");
    const second = thwart(patch(game, scheme.instanceId, { threat: 1 }), scheme.instanceId);
    expect(lines("escape-the-museum", second)).toContain("escape-milano");
    const main = find(second.state, "16082a");
    const readied = patch(second.state, first(second.state).identity.instanceId, { exhausted: false });
    const third = thwart(patch(readied, main.instanceId, { threat: 1 }), main.instanceId);
    expect(lines("escape-the-museum", third)).toContain("escape-roof");

    const artifact = [{ type: "schemeDefeated", instanceId: "x", cardId: "16129" } as unknown as GameEvent];
    expect(lines("escape-the-museum", { state: game, events: artifact })).toEqual(["escape-artifact"]);
    const down = [{ type: "characterDefeated", instanceId: "x", cardId: "16183" } as unknown as GameEvent];
    expect(lines("escape-the-museum", { state: game, events: down })).toEqual(["escape-headhunter"]);
  }, 90_000);

  test("Nebula: artifacts or not, the thrusters, and the Power Stone jumping to a hero", async () => {
    const composed = await battle("afterIssue3");
    expect(opening(withLog(composed, { galacticArtifacts: cards() }), "nebula")).toEqual([
      "nebula-opening-clean",
      "nebula-opening",
    ]);
    expect(opening(withLog(composed, { galacticArtifacts: cards("16129") }), "nebula")).toEqual([
      "nebula-opening-artifacts",
      "nebula-opening",
    ]);

    const game = heroForm(composed);
    const seat = first(game);
    const ship = find(game, "16093");
    const hazy = patch(game, ship.instanceId, { counters: { evasion: 2 } });
    const paying = seat.hand.slice(0, 2).map((fromHand) => ({ fromHand }));
    const thrusters = play(hazy, {
      type: "useAbility",
      playerId: seat.playerId,
      cardInstanceId: ship.instanceId,
      abilityId: "16093.nebulas-ship-constant" as never,
      payment: paying,
      costChoices: { exhausted: [find(hazy, "16142").instanceId] },
    });
    expect(lines("nebula", thrusters)).toEqual(["nebula-evasion"]);

    // A 3 ATK attack on Nebula, the holder: the card's own response moves the Stone to the attacker.
    const stone = find(game, "16149");
    expect(stone.attachedTo).toBe(game.activeVillainId);
    const hero = game.cardPool[seat.identity.cardId as string] as unknown as { hero: object };
    const strong = {
      ...game,
      cardPool: { ...game.cardPool, [seat.identity.cardId]: { ...hero, hero: { ...hero.hero, atk: 3 } } },
    } as unknown as GameState;
    const villain = strong.instances[strong.activeVillainId]!;
    const open = patch(strong, villain.instanceId, {
      statuses: { ...villain.statuses, tough: 0 },
      attachments: [stone.instanceId],
    });
    const taken = attack(open, seat.identity.instanceId, villain.instanceId);
    expect(taken.state.instances[stone.instanceId]!.attachedTo).toBe(seat.identity.instanceId);
    const [line] = battleLinesFor(taken.events, taken.state, at("nebula"), NONE);
    expect(line).toMatchObject({ id: "nebula-stone" });
    expect(line?.text).toContain("jumps to Groot.");
    expect(line?.note).toContain("If Groot still holds it");

    expect(lines("nebula", advance(game, "16091a"))).toEqual(["nebula-warp"]);
    const down = [{ type: "characterDefeated", instanceId: "x", cardId: "16183" } as unknown as GameEvent];
    expect(lines("nebula", { state: game, events: down })).toEqual(["nebula-headhunter"]);
  }, 90_000);

  test("Ronan: who held the Stone, what the evasion counters did, and the Stone changing hands", async () => {
    const composed = await battle("afterIssue4");
    const held = { kind: "cardRef", cardId: cardId("16029a") } as const;
    const nobody = { kind: "cardRef", cardId: cardId("") } as const;
    const past = (powerStoneControl: typeof held | typeof nobody, counters: number) =>
      withLog(composed, { powerStoneControl, evasionCounters: number(counters) });
    expect(opening(past(nobody, 2), "ronan-the-accuser")).toEqual(["ronan-opening", "ronan-pincer"]);
    expect(opening(past(held, 3), "ronan-the-accuser")).toEqual(["ronan-opening-accused", "ronan-pincer-screened"]);
    const [accused] = battleOpening(past(held, 3), at("ronan-the-accuser"));
    expect(accused?.text).toBe("Rocket Raccoon. You took what was not yours. You stand accused.");

    const stone = find(composed, "16149");
    // Setup puts the Stone on Ronan and at once on the first player: a move it did not stay on says nothing.
    const started = await launch("afterIssue4");
    const answered = play(started.state, null);
    const setup = [...started.events, ...answered.events];
    const stoneMoves = setup.filter(
      (event) => event.type === "cardMoved" && event.cardId === "16149" && event.to.kind === "attachment",
    );
    expect(stoneMoves.length).toBeGreaterThan(1);
    expect(lines("ronan-the-accuser", { state: answered.state, events: setup })).not.toContain("ronan-stone");
    // The stage turns, then its When Revealed really takes it: his lines come in that order.
    const second = advance(composed, "16106a");
    expect(second.state.instances[stone.instanceId]!.attachedTo).toBe(second.state.activeVillainId);
    expect(lines("ronan-the-accuser", second)).toEqual(["ronan-take", "ronan-stone"]);
    const fleet = [{ type: "schemeDefeated", instanceId: "x", cardId: "16182a" } as unknown as GameEvent];
    expect(lines("ronan-the-accuser", { state: composed, events: fleet })).toEqual(["ronan-supremacy"]);
  }, 90_000);
});
