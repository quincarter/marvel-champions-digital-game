// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import type { EngineHost } from "../../engine/host.js";
import { SessionStore } from "../../store/session-store.js";
import { routeUnfoldedGame } from "./unfolded-game-route.js";

const landed: string[] = [];
let gate: Promise<void> = Promise.resolve();
const host = {
  subscribe: () => () => undefined,
  listSaves: async () => [{ id: "g" }],
  resume: async (id: string) => {
    await gate;
    landed.push(id);
    return { state: { rng: { draws: 0 } }, events: [], version: 0 };
  },
} as unknown as EngineHost;
const store = new SessionStore(host);
const requestScreenAsync = vi.fn(async () => true);
vi.mock("../../session.js", () => ({ appSession: () => ({ store }) }));
vi.mock("../../ui/transitions.js", () => ({
  requestScreenAsync: (...a: unknown[]) => (requestScreenAsync as (...x: unknown[]) => Promise<boolean>)(...a),
}));
vi.mock("../../campaign/unfolded-game.js", () => ({
  unfoldedGameOf: (_r: unknown, saves: { id: string }[]) => saves[0] ?? null,
}));

const record = { id: "run", attempt: {} } as never;
const scene = { sys: { isActive: () => true } } as unknown as Phaser.Scene;

describe("routeUnfoldedGame on the real session queue", () => {
  it("a resume queued behind another open, whose visit ends before its turn, never resumes its game", async () => {
    let release!: () => void;
    gate = new Promise<void>((resolve) => (release = resolve));
    // An earlier open holds the queue.
    const earlier = store.resume("earlier", { sync: false });
    const visit = new AbortController();
    const routed = routeUnfoldedGame(scene, record, {
      alive: () => !visit.signal.aborted,
      signal: visit.signal,
      navigate: async (go) => (await go()) !== false,
    });
    // Let it reach its queued resume, then end the visit before its turn.
    await new Promise((resolve) => setTimeout(resolve, 0));
    visit.abort();
    release();
    await earlier;
    expect(await routed).toEqual({ kind: "routed" });
    expect(landed).toEqual(["earlier"]);
    expect(requestScreenAsync).not.toHaveBeenCalled();
  });
});
