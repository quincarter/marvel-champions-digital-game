import { afterEach, describe, expect, test, vi } from "vitest";
import { applyCommand, type Command, type GameEvent, type GameState } from "@mc/engine";
import { GMW_CAMPAIGN_DEFINITION, MTS_CAMPAIGN_DEFINITION } from "@mc/cards";
import { BATTLE_STORIES } from "../campaign/battle/index.js";
import { CampaignService } from "../campaign/campaign-service.js";
import { seedMtsComposed } from "../campaign/dev-fixtures.js";
import { CARDS_BY_ID, POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { MemoryCampaignStorage } from "../engine/campaign-storage.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { setArtLanguage } from "../art/art-source.js";
import { battleLinesFor, battleOpening } from "./battle-story-model.js";

const NONE: ReadonlySet<string> = new Set();
const at = (nodeId: string) => ({ scenarioId: nodeId, campaign: { campaignId: "mts", nodeId } });
const cardPool = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));

/** The next issue of a real run after `stop`, launched: Spectrum and Adam Warlock, with that run's own log. */
async function battle(stop: "fresh" | "afterIssue2" | "beforeFinale"): Promise<GameState> {
  const service = new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: cardPool },
    engineDeps: POOL_DEPS,
  });
  const composed = await seedMtsComposed(service, stop);
  const started = await new EngineSessionCore({ storage: new MemoryGameStorage() }).start(
    service.launchConfig(composed),
  );
  return { ...started.snapshot.state, cardPool } as GameState;
}

/** `command`, then every choice answered with its fewest picks. The new state, and everything that happened. */
function play(game: GameState, command: Command | null): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  let state = game;
  let next = command;
  for (let step = 0; step < 40; step++) {
    if (next) {
      const result = applyCommand(state, next, POOL_DEPS);
      if (!result.ok) throw new Error(JSON.stringify(result));
      state = result.state;
      events.push(...result.events);
    }
    const choice = state.pendingChoice;
    if (!choice) return { state, events };
    const selectedOptionIds = choice.options.slice(0, choice.minSelections).map((option) => option.optionId);
    next = { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds };
  }
  throw new Error("still choosing");
}

const solo = (game: GameState): GameState => ({ ...game, players: game.players.slice(0, 1) });
const defeated = (cardId: string) => ({ type: "schemeDefeated", instanceId: "x", cardId }) as unknown as GameEvent;

afterEach(() => {
  setArtLanguage("en");
  vi.unstubAllGlobals();
});

describe("the battle's story lines", () => {
  test("a hero the player picked opens the battle, and names the other one", async () => {
    const game = await battle("fresh");
    const [line] = battleOpening(game, at("ebony-maw"));
    expect(line?.speaker?.name).toBe("Spectrum");
    expect(line?.text).toContain("Adam Warlock, cover me.");
    expect(battleOpening(solo(game), at("ebony-maw"))[0]?.text).toBe(
      "Cosmo's pinned down at the landing pad. I'm not leaving him there.",
    );
  }, 30_000);

  test("what the last issues won comes back: Cosmo in Thanos's battle, Odin in Loki's", async () => {
    const [thanos, loki] = await Promise.all([battle("afterIssue2"), battle("beforeFinale")]);
    expect(battleOpening(thanos, at("thanos")).map((line) => line.id)).toContain("thanos-opening-cosmo");
    expect(battleOpening(loki, at("loki")).map((line) => line.id)).toEqual(["loki-opening-odin"]);
  }, 60_000);

  test("a defeated side scheme sets its line off once; an ordinary command, a one-off game and the end say nothing", async () => {
    const game = await battle("fresh");
    const events = [defeated("21180a")];
    const [line] = battleLinesFor(events, game, at("ebony-maw"), NONE);
    expect(line).toMatchObject({ id: "maw-cosmo", voice: "narrator", speaker: null });
    expect(line?.text).toContain("beside Spectrum");
    // Cosmo goes to the first player, whoever's turn it is.
    const passed = { ...game, firstPlayerId: game.players[1]!.playerId };
    expect(battleLinesFor(events, passed, at("ebony-maw"), NONE)[0]?.text).toContain("beside Adam Warlock");
    expect(battleLinesFor(events, game, at("ebony-maw"), new Set(["maw-cosmo"]))).toEqual([]);
    expect(battleLinesFor([defeated("21181")], game, at("ebony-maw"), NONE)).toEqual([]);
    expect(battleLinesFor(events, game, { scenarioId: "ebony-maw", campaign: null }, NONE)).toEqual([]);
    const won = [...events, { type: "gameEnded" } as GameEvent];
    expect(battleLinesFor(won, game, at("ebony-maw"), NONE)).toEqual([]);
  }, 30_000);

  test("Spanish reads in Spanish, with the hero named", async () => {
    const game = await battle("fresh");
    vi.stubGlobal("__CARD_LANGS__", "en,es");
    setArtLanguage("es");
    expect(battleLinesFor([defeated("21180a")], game, at("ebony-maw"), NONE)[0]?.text).toBe(
      "La plataforma está despejada. Un perro muy bueno se pone al lado de Spectrum.",
    );
  }, 30_000);
});

describe("the events that set a line off", () => {
  test("a real thwart that clears the landing pad", async () => {
    const opened = play(await battle("fresh"), null).state;
    const seat = opened.players.find((player) => player.playerId === opened.firstPlayerId)!;
    const hero = play(opened, { type: "changeForm", playerId: seat.playerId }).state;
    const pad = Object.values(hero.instances).find((instance) => instance.cardId === "21180a")!;
    const low = { ...hero, instances: { ...hero.instances, [pad.instanceId]: { ...pad, threat: 1 } } };
    const { state, events } = play(low, {
      type: "basicThwart",
      playerId: seat.playerId,
      thwarterInstanceId: seat.identity.instanceId,
      schemeInstanceId: pad.instanceId,
    });
    expect(battleLinesFor(events, state, at("ebony-maw"), NONE).map((line) => line.id)).toEqual(["maw-cosmo"]);
  }, 30_000);

  test("the main scheme's second stage, Black Swan defeated, and a Loki defeated but not swapped", async () => {
    const game = await battle("fresh");
    const ids = (node: string, event: object) =>
      battleLinesFor([event as GameEvent], game, at(node), NONE).map((line) => line.id);
    expect(ids("ebony-maw", { type: "mainSchemeAdvanced", stageIndex: 1 })).toEqual(["maw-breach"]);
    expect(ids("ebony-maw", { type: "mainSchemeAdvanced", stageIndex: 0 })).toEqual([]);
    expect(ids("tower-defense", { type: "characterDefeated", instanceId: "x", cardId: "21182b" })).toEqual([
      "tower-swan",
    ]);
    expect(ids("loki", { type: "villainReplaced", reason: "advance" })).toEqual(["loki-another"]);
    expect(ids("loki", { type: "villainReplaced", reason: "swap" })).toEqual([]);
  }, 30_000);

  // `flipVillain` and `turnToFlipSide` (the engine's `effects.ts`) log these.
  test("Hela wounded, and the Tower damaged but not repaired", async () => {
    const game = await battle("fresh");
    const wounded = { type: "villainFlipped", instanceId: game.activeVillainId, from: "A", to: "B" } as GameEvent;
    const [hurt] = battleLinesFor([wounded], game, at("hela"), NONE);
    expect(hurt).toMatchObject({ id: "hela-wounded", voice: "you" });
    expect(battleLinesFor([{ ...wounded, from: "B", to: "A" } as GameEvent], game, at("hela"), NONE)).toEqual([]);

    const [id, instance] = Object.entries(game.instances)[0]!;
    const tower = { ...game, instances: { [id]: { ...instance, cardId: "21100a" } } } as unknown as GameState;
    const turned = (flipped: boolean) => [{ type: "cardFlipped", instanceId: id, flipped }] as unknown as GameEvent[];
    expect(battleLinesFor(turned(true), tower, at("tower-defense"), NONE)[0]?.id).toBe("tower-damaged");
    expect(battleLinesFor(turned(false), tower, at("tower-defense"), NONE)).toEqual([]);
  }, 30_000);
});

describe("the written lines", () => {
  const boxes = Object.entries(BATTLE_STORIES);

  test("name real cards, and an id once in a box", () => {
    for (const [box, story] of boxes) {
      const beats = Object.values(story).flat();
      expect(new Set(beats.map((beat) => beat.id)).size, box).toBe(beats.length);
      for (const { id, on } of beats) {
        const cards = on.kind === "defeated" ? on.cardIds : "cardId" in on ? [on.cardId] : [];
        for (const card of cards) expect(CARDS_BY_ID.has(card), `${id}: ${card}`).toBe(true);
      }
    }
  });

  test("a line naming a friend has one for a hero alone", () => {
    for (const beat of boxes.flatMap(([, story]) => Object.values(story).flat())) {
      if (beat.text.includes("{friend}")) expect(beat.solo, beat.id).toBeTruthy();
      expect(beat.solo ?? "", beat.id).not.toContain("{friend}");
    }
  });

  test("read only fields the campaign's log keeps, on nodes it has", () => {
    const definitions = { gmw: GMW_CAMPAIGN_DEFINITION, mts: MTS_CAMPAIGN_DEFINITION };
    for (const [box, story] of boxes) {
      const definition = definitions[box as keyof typeof definitions];
      const nodes = definition.graph.nodes.map((node) => node.id);
      const fields = definition.logFields.map((field) => field.id);
      for (const [node, beats] of Object.entries(story)) {
        expect(nodes, box).toContain(node);
        for (const beat of beats) if (beat.when) expect(fields, beat.id).toContain(beat.when.flag);
      }
    }
  });
});
