import { describe, expect, it, vi } from "vitest";
import type { EngineHost } from "../../engine/host.js";
import { RouteVisit } from "../../router/route-visit.js";
import { visitScreenHost, type ScreenHost } from "../../services/screen-host.js";
import { SessionStore } from "../../store/session-store.js";
import type { DeckOption } from "../../view/deck-list-model.js";
import type { SetupDraft } from "../../view/setup-draft.js";
import { dealIt, type DealHost } from "./deal.js";

/**
 * "Deal it out" opens its game through the shared `SessionStore` with the setup visit's signal (#1115 review): a deal queued
 * behind another open never reaches the host once its visit has ended, and a deal a newer open superseded (`start` resolves
 * false) neither leaves the screen, nor notes the built-deck feat, nor reads the other game's state.
 */
const h = vi.hoisted(() => ({ store: null as unknown, feats: [] as string[] }));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: {}, store: h.store }) }));
vi.mock("../../settings.js", () => ({ tableRulesOf: () => ({}) }));
vi.mock("../../view/room-table-setup.js", () => ({ roomSetupActive: () => false, keepRoomDraft: () => undefined }));
vi.mock("../../view/setup-draft.js", async (load) => ({ ...(await load<object>()), toSessionConfig: () => ({}) }));
vi.mock("../../progression/progression.js", () => ({ refreshUnlocks: () => Promise.resolve(false) }));
vi.mock("../../progression/deck-feats.js", () => ({
  noteDeckFeat: (feat: string) => {
    h.feats.push(feat);
    return false;
  },
}));

const draft = { scenarioId: "rhino", seed: 42, seats: ["mine"], deckSwaps: {} } as unknown as SetupDraft;
const built = [{ deck: { id: "mine", source: { kind: "userBuilt" } } }] as unknown as DeckOption[];

const deferred = () => {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => (release = resolve));
  return { promise, release };
};

/** A host whose resume of "slow" waits for `gate`, so the deal queues behind it. */
function storeWith(landed: string[], gate: Promise<void>): SessionStore {
  const update = { state: { rng: { draws: 0 } }, events: [], version: 0 };
  const host = {
    subscribe: () => () => undefined,
    resume: async (gameId: string) => {
      await gate;
      landed.push(gameId);
      return update;
    },
    start: async () => {
      landed.push("start");
      return update;
    },
  } as unknown as EngineHost;
  const store = new SessionStore(host);
  h.store = store;
  return store;
}

function dealHostOf(visit: RouteVisit) {
  const base: ScreenHost = {
    key: "Setup",
    alive: () => true,
    isActive: () => false,
    getScene: () => null,
    runningKeys: () => [],
    launch: vi.fn(),
    stopOwn: vi.fn(),
    leave: vi.fn(),
    holdInput: vi.fn(),
    onEnd: vi.fn(),
    onceGame: vi.fn(() => () => undefined),
  };
  const working: boolean[] = [];
  const deal: DealHost = {
    screen: visitScreenHost(base, visit),
    signal: visit.signal,
    draft,
    seedText: "42",
    players: [],
    deckOptions: built,
    watchable: false,
    blocked: null,
    working: (on) => working.push(on),
    leaving: vi.fn(),
    stopRedraw: vi.fn(),
    status: vi.fn(),
  };
  return { deal, base, working };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("Deal it out through the shared session", () => {
  it("a deal queued behind another open whose visit ends never reaches the host", async () => {
    h.feats.length = 0;
    const landed: string[] = [];
    const slow = deferred();
    const store = storeWith(landed, slow.promise);
    const earlier = store.resume("slow", { sync: false });
    await tick();
    const visit = new RouteVisit();
    const { deal, base } = dealHostOf(visit);
    const dealing = dealIt(deal);
    // The route is disposed while the deal still waits its turn.
    visit.end();
    slow.release();
    await Promise.all([earlier, dealing]);
    expect(landed).toEqual(["slow"]);
    expect(base.leave).not.toHaveBeenCalled();
    expect(h.feats).toEqual([]);
  });

  it("a deal superseded by a later start, its page still up, stays on the screen and notes nothing", async () => {
    h.feats.length = 0;
    const landed: string[] = [];
    const slow = deferred();
    const store = storeWith(landed, slow.promise);
    const earlier = store.resume("slow", { sync: false });
    await tick();
    const visit = new RouteVisit();
    const { deal, base, working } = dealHostOf(visit);
    const dealing = dealIt(deal);
    // Another game start is asked after the deal and wins.
    const later = store.start({} as never);
    slow.release();
    await Promise.all([earlier, dealing, later]);
    expect(landed).toEqual(["slow", "start"]);
    expect(visit.alive).toBe(true);
    // Dealing ends (the button comes back) without leaving or noting the feat for a game this deal did not open.
    expect(working).toEqual([true, false]);
    expect(base.leave).not.toHaveBeenCalled();
    expect(deal.stopRedraw).not.toHaveBeenCalled();
    expect(h.feats).toEqual([]);
  });

  it("a start that rejects re-enables Deal, reports the failure and leaves nothing behind", async () => {
    h.feats.length = 0;
    const visit = new RouteVisit();
    const { deal, base, working } = dealHostOf(visit);
    h.store = { state: { status: "idle" }, start: () => Promise.reject(new Error("host down")) };
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await dealIt(deal);
    errors.mockRestore();
    expect(working).toEqual([true, false]);
    expect(deal.status).toHaveBeenCalledWith("setup failed");
    expect(base.leave).not.toHaveBeenCalled();
    expect(h.feats).toEqual([]);
  });

  it("a start that rejects after its visit ended touches nothing", async () => {
    h.feats.length = 0;
    const visit = new RouteVisit();
    const { deal, base, working } = dealHostOf(visit);
    h.store = {
      state: { status: "idle" },
      start: () => {
        visit.end();
        return Promise.reject(new Error("host down"));
      },
    };
    await dealIt(deal);
    expect(working).toEqual([true]);
    expect(deal.status).not.toHaveBeenCalled();
    expect(base.leave).not.toHaveBeenCalled();
  });

  it("a deal that opens its own game notes the feat and goes to the deal", async () => {
    h.feats.length = 0;
    const landed: string[] = [];
    storeWith(landed, Promise.resolve());
    const visit = new RouteVisit();
    const { deal, base, working } = dealHostOf(visit);
    await dealIt(deal);
    expect(landed).toEqual(["start"]);
    expect(working).toEqual([true]);
    expect(h.feats).toEqual(["playedBuilt"]);
    expect(base.leave).toHaveBeenCalledTimes(1);
  });
});
