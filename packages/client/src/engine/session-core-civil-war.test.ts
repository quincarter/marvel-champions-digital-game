/**
 * docs/phase7-wave10-client.md 6.12: the session config carries a Civil War leader's main scheme stages and game mode
 * through the scenario builder, and a config without them starts exactly the game it always did.
 */
import { describe, expect, test } from "vitest";
import { CORE_STARTER_DECKS, PLAYABLE_CARDS, WAVE10_SCENARIOS, cardId, type AnyCard } from "@mc/content";
import { createCampaignLog, resolveBetweenGames, type CampaignDefinition } from "@mc/engine";
import type { PackRuntime } from "../packs/pack-runtime.js";
import { campaignLaunchConfig } from "../view/campaign-step-model.js";
import { MemoryGameStorage, type SaveMeta } from "./game-storage.js";
import { EngineSessionCore } from "./session-core.js";
import type { SessionConfig } from "./host.js";

const BASE: SessionConfig = {
  scenarioId: "registration-iron-man",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 3,
};
// Stage 1 and stage 2 options of the registration side other than the recommended pair (`wave10-playable.test.ts`).
const PICKED = ["56121b", "56123b"];
const WITH_PICKS: SessionConfig = {
  ...BASE,
  modularSetIds: ["paladin", "cape_killer", "bomb_scare"],
  mainSchemeStageIds: PICKED,
  gameMode: "cooperative",
  blind: true,
};

const { mainSchemeStageIds: _picked, ...withoutStagesConfig } = WITH_PICKS;

const stageOrder = async (config: SessionConfig) => {
  const started = await new EngineSessionCore().start(config);
  return started.snapshot.state.mainScheme?.stageOrder;
};

describe("SessionConfig main scheme stages and game mode", () => {
  test("a config with the picks starts a game whose main scheme stage order matches the builder's", async () => {
    const picked = await stageOrder(WITH_PICKS);
    expect(picked).toBeDefined();
    const withoutStages = await stageOrder(withoutStagesConfig);
    expect(picked).not.toEqual(withoutStages);
  });

  test("the same config without them starts the old game", async () => {
    const plain = await new EngineSessionCore().start(BASE);
    const blindOnly = await new EngineSessionCore().start({ ...BASE, blind: true });
    expect(blindOnly.snapshot.state).toEqual(plain.snapshot.state);
  });

  test("a saved game with the fields resumes to the same state", async () => {
    const storage = new MemoryGameStorage();
    const started = await new EngineSessionCore({ storage }).start(WITH_PICKS);
    const meta = (await storage.latestActive()) as SaveMeta;
    const resumed = await new EngineSessionCore({ storage }).resume(meta.id);
    expect(resumed.snapshot.state).toEqual(started.snapshot.state);
    expect(resumed.snapshot.state.mainScheme?.stageOrder).toEqual(started.snapshot.state.mainScheme?.stageOrder);
  });
});

/**
 * Issue #1877: a side's main scheme stages are gathered on one card the builder puts in the game's pool, Civil War's
 * eight and then Synthezoid Smackdown's two. A game that carries a mod pack must keep that card, or the stages of
 * Synthezoid Smackdown (indexes 8 and 9) are not there to start on.
 */
describe("a Civil War scenario in a game that carries a mod pack", () => {
  const packCard: AnyCard = {
    ...PLAYABLE_CARDS.find((card) => card.type === "ally" && card.aspect === "basic")!,
    id: cardId("x.test-pack.1"),
  };
  const PACK: PackRuntime = {
    id: "test-pack",
    version: "1.0.0",
    name: "Test pack",
    requires: [],
    cards: [packCard],
    abilities: {},
    decks: [],
  };
  const LEADERS = WAVE10_SCENARIOS.map((scenario) => scenario.id as string);

  test.each(LEADERS)("%s starts on the same stages as without the pack", async (scenarioId) => {
    const config = { ...BASE, scenarioId };
    const started = await new EngineSessionCore().start({ ...config, packs: [PACK] });
    expect(started.snapshot.state.mainScheme?.stageOrder).toEqual(await stageOrder(config));
    expect(started.cardPool[packCard.id]).toBeDefined();
  });

  test("a Civil War leader starts on Synthezoid Smackdown's stages, and resumes on them", async () => {
    const leader = WAVE10_SCENARIOS.find((scenario) => scenario.id === "registration-she-hulk")!;
    const config: SessionConfig = {
      ...BASE,
      mainSchemeStageIds: [...leader.mainSchemeStages!.recommended],
      packs: [PACK],
    };
    const storage = new MemoryGameStorage();
    const started = await new EngineSessionCore({ storage }).start(config);
    expect(started.snapshot.state.mainScheme?.stageOrder).toEqual([8, 9]);
    const meta = (await storage.latestActive()) as SaveMeta;
    const resumed = await new EngineSessionCore({ storage }).resume(meta.id);
    expect(resumed.snapshot.state).toEqual(started.snapshot.state);
    expect(resumed.cardPool).toEqual(started.cardPool);
  });

  test.each(LEADERS)("%s starts as an issue of a mod campaign", async (scenarioId) => {
    const definition = {
      campaignId: "test-pack-campaign",
      version: "1",
      logFields: [],
      graph: {
        kind: "linear",
        nodes: [{ id: "one", label: "One", scenario: { kind: "fixed", scenarioId }, setup: [], victory: [] }],
      },
      loss: { retry: "free", retryBaseline: "nodeStart", citation: "test" },
    } as unknown as CampaignDefinition;
    const deck = CORE_STARTER_DECKS[0]!;
    const log = createCampaignLog(definition, {
      id: "run",
      seats: [{ seatNumber: 1, identityCardId: deck.identityCardId, deck }],
      modes: { campaign: { campaignId: definition.campaignId } },
      poolVersion: "test",
      seed: 5,
    });
    const composed = resolveBetweenGames(definition, log, { pool: [...PLAYABLE_CARDS, packCard] }, log.modes, []);
    if (composed.kind !== "done") throw new Error("the campaign asks nothing");
    const config = { ...campaignLaunchConfig(definition, composed.value), packs: [PACK] };
    const started = await new EngineSessionCore().start(config);
    expect(started.snapshot.state.campaign).toBeDefined();
    expect(started.snapshot.state.mainScheme?.stageOrder).toHaveLength(2);
  });
});
