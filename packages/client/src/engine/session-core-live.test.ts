import { describe, expect, test } from "vitest";
import type { Command, LegalActions } from "@mc/engine";
import { MemoryGameStorage, type SaveMeta } from "./game-storage.js";
import { EngineSessionCore } from "./session-core.js";
import type { SessionConfig } from "./host.js";
import { gidOfGame } from "../live/live-publisher.js";

const CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice", deckName: "My secret deck name" }],
  seed: 2026,
  watchable: true,
};

function anyLegalCommand(legal: LegalActions): Command {
  if (legal.kind === "choice") {
    const option = legal.choice.options[0]!;
    return {
      type: "resolveChoice",
      playerId: legal.choice.playerId,
      choiceId: legal.choice.choiceId,
      selectedOptionIds: [option.optionId],
    };
  }
  if (legal.kind !== "turn") throw new Error("nothing legal");
  return (legal.legal.find((a) => a.action.kind === "endTurn") ?? legal.legal[0]!).example;
}

describe("EngineSessionCore live admission id", () => {
  class FailingCreate extends MemoryGameStorage {
    override async create(): Promise<void> {
      throw new Error("disk full");
    }
  }

  test("a saved watchable game's snapshot carries gidOfGame(save id, createdAt), unchanged after a resume", async () => {
    const storage = new MemoryGameStorage();
    const first = new EngineSessionCore({ storage, now: () => 4242 });
    const started = await first.start(CONFIG);
    const meta = (await storage.latestActive()) as SaveMeta;
    expect(started.snapshot.liveGid).toBe(gidOfGame(meta.id, meta.createdAt));
    const second = new EngineSessionCore({ storage });
    const resumed = await second.resume(meta.id);
    expect(resumed.snapshot.liveGid).toBe(started.snapshot.liveGid);
  });

  test("when the save fails it is gidOfGame of the engine's nonce, which the live game key is", async () => {
    const core = new EngineSessionCore({ storage: new FailingCreate(), now: () => 4242 });
    const started = await core.start(CONFIG);
    expect(started.snapshot.saveError).not.toBeNull();
    expect(started.snapshot.gameId ?? null).toBeNull();
    expect(core.liveGameKey()).toBe("rhino:2026:4242");
    expect(started.snapshot.liveGid).toBe(gidOfGame("rhino:2026:4242", 4242));
  });

  test("a game that is not watchable has none", async () => {
    const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
    const started = await core.start({ ...CONFIG, watchable: undefined } as unknown as SessionConfig);
    expect(started.snapshot).not.toHaveProperty("liveGid");
  });
});

describe("EngineSessionCore live stream", () => {
  test("a game that is not watchable is never streamed", async () => {
    const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
    await core.start({ ...CONFIG, watchable: undefined } as unknown as SessionConfig);
    expect(core.liveGameKey()).toBeNull();
    expect(core.liveGame()).toBeNull();
  });

  test("the live game leaves out deck names and the watchable flag, and carries checksums from the start", async () => {
    const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
    const started = await core.start(CONFIG);
    core.dispatch(anyLegalCommand(core.legalActions(started.snapshot.legal!.playerId)));
    const live = core.liveGame();
    expect(live).not.toBeNull();
    const text = JSON.stringify(live!.game.config);
    expect(text).not.toContain("My secret deck name");
    expect(live!.game.config).not.toHaveProperty("watchable");
    expect(live!.game.commands).toHaveLength(1);
    expect(Object.keys(live!.game.checksums ?? {})).toEqual(["0"]);
  });

  test("a game started in a lobby room names its room beside the game, never inside its header", async () => {
    const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
    await core.start({ ...CONFIG, room: "room00000001" });
    const live = core.liveGame();
    expect(live?.room).toBe("room00000001");
    expect(live!.game.config).not.toHaveProperty("room");
    const solo = new EngineSessionCore({ storage: new MemoryGameStorage() });
    await solo.start(CONFIG);
    expect(solo.liveGame()).not.toHaveProperty("room");
  });

  test("the game key is stable across a resume, so the same game keeps its room", async () => {
    const storage = new MemoryGameStorage();
    const first = new EngineSessionCore({ storage });
    const started = await first.start(CONFIG);
    first.dispatch(anyLegalCommand(first.legalActions(started.snapshot.legal!.playerId)));
    const key = first.liveGameKey();
    const meta = (await storage.latestActive()) as SaveMeta;
    const second = new EngineSessionCore({ storage });
    await second.resume(meta.id);
    expect(second.liveGameKey()).toBe(key);
    expect(second.liveGame()?.game.commands).toHaveLength(1);
  });

  test("says the game was played only once a command is applied since it was started or resumed", async () => {
    const storage = new MemoryGameStorage();
    const first = new EngineSessionCore({ storage });
    const started = await first.start(CONFIG);
    expect(first.liveGame()).not.toHaveProperty("played");
    first.dispatch(anyLegalCommand(first.legalActions(started.snapshot.legal!.playerId)));
    expect(first.liveGame()).toHaveProperty("played", true);
    await first.flushed();
    const meta = (await storage.latestActive()) as SaveMeta;
    const resuming = first.resume(meta.id);
    expect(first.liveGame(), "the game being left, while the next one loads").not.toHaveProperty("played");
    const resumed = await resuming;
    expect(first.liveGame()?.game.commands).toHaveLength(1);
    expect(first.liveGame(), "only opened, not played").not.toHaveProperty("played");
    first.dispatch(anyLegalCommand(first.legalActions(resumed.snapshot.legal!.playerId)));
    expect(first.liveGame()).toHaveProperty("played", true);
    const starting = first.start(CONFIG);
    expect(first.liveGame(), "the game being left, while a new one is set up").not.toHaveProperty("played");
    await starting;
    expect(first.liveGame(), "a new game").not.toHaveProperty("played");
  });

  test("without storage two games of one scenario and seed still get different keys", async () => {
    let t = 1000;
    const core = new EngineSessionCore({ now: () => t });
    await core.start(CONFIG);
    const a = core.liveGameKey();
    t += 5;
    await core.start(CONFIG);
    expect(core.liveGameKey()).not.toBe(a);
  });
});
