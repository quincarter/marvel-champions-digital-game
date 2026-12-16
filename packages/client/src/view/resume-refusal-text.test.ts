import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { setArtLanguage } from "../art/art-source.js";
import { CLIENT_VERSION } from "../version.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { WorkerEngineHost } from "../engine/worker-host.js";
import { failedReplyOf } from "../engine/failed-reply.js";
import type { HostRequest } from "../engine/protocol.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import type { SessionConfig } from "../engine/host.js";
import { refusalFromWriter, ResumeRefusalError, resumeRefusalOf } from "../engine/resume-refusal.js";
import { SessionStore } from "../store/session-store.js";
import { resumeRefusalText } from "./resume-refusal-text.js";

beforeEach(() => vi.stubGlobal("__CARD_LANGS__", "en,es"));

afterEach(() => {
  setArtLanguage("en");
  vi.unstubAllGlobals();
});

const CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 43523,
};

/** A real game whose log holds a command this engine rejects, last written by an older release than this build. */
async function olderReleaseGame(): Promise<MemoryGameStorage> {
  const storage = new MemoryGameStorage({ platform: "windows", appVersion: "0.0.1", contentVersion: "pool-old" });
  await new EngineSessionCore({ storage, newId: () => "g" }).start(CONFIG);
  const saved = (await storage.load("g"))!.meta;
  await storage.append("g", 0, { type: "basicRecover", playerId: "nobody" } as never, {
    round: saved.round,
    commandCount: 1,
    updatedAt: saved.updatedAt + 1,
    status: "active",
    outcome: null,
  });
  return storage;
}

describe("Continue on a game an older release wrote that no longer replays (#1523)", () => {
  test("the store says it was saved by an older version, never a newer one, and leaves the game active", async () => {
    const storage = await olderReleaseGame();
    const store = new SessionStore(new LocalEngineHost(storage));
    await store.resume("g", { sync: false });
    expect(store.state.status).toBe("failed");
    expect(store.state.error).toBe(
      "This game was saved by an older version of the game (v0.0.1) and can't be continued in this one. It's kept as it was: finish it on a device still on that version, or remove it to start over.",
    );
    expect(store.state.error).not.toMatch(/newer/);
    expect((await storage.load("g"))!.meta.status).toBe("active");
  });

  test("in Spanish too", async () => {
    setArtLanguage("es");
    const store = new SessionStore(new LocalEngineHost(await olderReleaseGame()));
    await store.resume("g", { sync: false });
    expect(store.state.error).toBe(
      "Esta partida se guardó con una versión anterior del juego (v0.0.1) y no se puede continuar en esta. Se conserva tal como estaba: termínala en un dispositivo que siga con esa versión, o elimínala para empezar de nuevo.",
    );
  });
});

/**
 * The shipped client resumes in the engine worker: a stand-in worker runs the real session core and answers with the
 * worker's own `failed` reply, structured-cloned as `postMessage` would, so the refusal has to survive the boundary.
 */
function workerOver(storage: MemoryGameStorage): Worker {
  const target = new EventTarget();
  const core = new EngineSessionCore({ storage });
  return Object.assign(target, {
    postMessage(request: HostRequest) {
      if (request.kind !== "resume") return;
      void core.resume(request.gameId).then(
        () => {
          throw new Error("expected the resume to be refused");
        },
        (cause: unknown) => {
          const event = new MessageEvent("message", { data: structuredClone(failedReplyOf(request.id, cause)) });
          target.dispatchEvent(event);
        },
      );
    },
    terminate() {},
  }) as unknown as Worker;
}

describe("through the engine worker", () => {
  test("the refusal crosses the worker boundary and the player reads it in Spanish", async () => {
    setArtLanguage("es");
    const storage = await olderReleaseGame();
    const store = new SessionStore(new WorkerEngineHost(() => workerOver(storage)));
    await store.resume("g", { sync: false });
    expect(store.state.status).toBe("failed");
    expect(store.state.error).toBe(
      "Esta partida se guardó con una versión anterior del juego (v0.0.1) y no se puede continuar en esta. Se conserva tal como estaba: termínala en un dispositivo que siga con esa versión, o elimínala para empezar de nuevo.",
    );
  });
});

describe("a newer save format from this same version (the web ships ahead of a release)", () => {
  test("says newer without naming this build's own version as the one to update to", async () => {
    const storage = new MemoryGameStorage({ platform: "web", appVersion: CLIENT_VERSION, contentVersion: "pool-web" });
    await new EngineSessionCore({ storage, newId: () => "g" }).start(CONFIG);
    const stored = (await storage.load("g"))!;
    const ahead = new MemoryGameStorage();
    await ahead.importGame({ ...stored.meta, schema: stored.meta.schema + 1 }, stored.initialState, []);
    const store = new SessionStore(new LocalEngineHost(ahead));
    await store.resume("g", { sync: false });
    expect(store.state.status).toBe("failed");
    expect(store.state.error).toBe("This game was saved by a newer version. Update the game to continue it.");
  });
});

describe("an older release's save format this build no longer reads", () => {
  test("is retired, and the player reads why in Spanish", async () => {
    setArtLanguage("es");
    const storage = new MemoryGameStorage();
    await new EngineSessionCore({ storage, newId: () => "g" }).start(CONFIG);
    const stored = (await storage.load("g"))!;
    // Schema 2: old enough that no migration exists for it (see game-storage.test.ts).
    const old = new MemoryGameStorage();
    await old.importGame({ ...stored.meta, schema: 2 }, stored.initialState, []);
    const store = new SessionStore(new LocalEngineHost(old));
    await store.resume("g", { sync: false });
    expect(store.state.error).toBe(
      "Esta partida se guardó con una versión anterior del juego, en un formato de guardado que esta ya no lee, así que no se puede continuar.",
    );
    expect((await old.load("g"))!.meta.status).toBe("incompatible");
  });
});

describe("refusalFromWriter", () => {
  test("by the writer's app version against this build's", () => {
    expect(refusalFromWriter({ appVersion: "1.6.0" }, "1.7.0")).toEqual({ kind: "older", savedOn: "1.6.0" });
    expect(refusalFromWriter({ appVersion: "1.8.0" }, "1.7.0")).toEqual({ kind: "newer", savedOn: "1.8.0" });
    // Same version from another commit or card pool: never names the player's own version back to them.
    expect(refusalFromWriter({ appVersion: "1.7.0", build: "abc1234" }, "1.7.0")).toEqual({ kind: "otherBuild" });
    expect(refusalFromWriter({ contentVersion: "pool-x" }, "1.7.0")).toEqual({ kind: "otherBuild" });
  });
});

describe("resumeRefusalOf", () => {
  test("reads a refusal off a thrown error, and nothing off any other", () => {
    expect(resumeRefusalOf(new ResumeRefusalError({ kind: "older", savedOn: "1.6.0" }))).toEqual({
      kind: "older",
      savedOn: "1.6.0",
    });
    expect(resumeRefusalOf(new Error("this saved game no longer replays"))).toBeNull();
    expect(resumeRefusalOf({ refusal: { kind: "sideways" } })).toBeNull();
    expect(resumeRefusalOf(null)).toBeNull();
  });
});

describe("resumeRefusalText", () => {
  test("names the version when the save says, and keeps the newer case's own advice", () => {
    expect(resumeRefusalText({ kind: "newer", savedOn: "1.8.0" })).toBe(
      "This game was saved by a newer version (v1.8.0). Update the game to continue it.",
    );
    expect(resumeRefusalText({ kind: "newer" })).toBe(
      "This game was saved by a newer version. Update the game to continue it.",
    );
    expect(resumeRefusalText({ kind: "otherBuild", savedOn: "1.7.0" })).toContain(
      "a different build of the game (v1.7.0)",
    );
  });
});
