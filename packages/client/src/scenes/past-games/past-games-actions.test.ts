import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PastGameRow } from "../../view/past-games-model.js";
import { PastGamesActions, type ActionsHost } from "./past-games-actions.js";

// The replay files, the versus screen's loader and the shells reach IndexedDB, the scene loader and the platform; nothing
// here uses them.
const mocks = vi.hoisted(() => ({ openReplay: vi.fn(), introReplay: vi.fn() }));
vi.mock("../../replay/replay-files.js", () => ({
  deliverGameLog: vi.fn(),
  deliverReplayFile: vi.fn(),
  deliverTrackerCsv: vi.fn(),
  openReplay: mocks.openReplay,
  pickReplayFile: vi.fn(),
  replayErrorKey: () => "replay.error.damaged",
}));
vi.mock("../replay-entry.js", () => ({ introReplay: mocks.introReplay }));
vi.mock("../../replay/replay-core.js", () => ({ ReplayOpenError: class extends Error {} }));
vi.mock("../../replay/past-game-actions.js", () => ({ exportPastGame: vi.fn(), sharePastGame: vi.fn() }));
vi.mock("../../replay/replay-share.js", () => ({
  deliverReplayLink: vi.fn(),
  isAbort: () => false,
  shareFailureKey: () => "",
  shareLinkOf: vi.fn(),
}));
vi.mock("../../view/game-label-names.js", () => ({ TRACKER_EXPORT_NAMES: {} }));
vi.mock("../../view/tracker-export.js", () => ({ runTrackerExport: vi.fn() }));
vi.mock("../../session.js", () => ({ deckStorage: () => ({ list: async () => [] }) }));
vi.mock("../../platform/platform.js", () => ({ detectPlatform: () => "web" }));
vi.mock("../../i18n/translate.js", () => ({ t: (key: string) => key }));

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

/** A host over a resize freeze, as the flow keeps it: `stopResizing` sets it, `resumeResizing` clears it for the visit. */
function setup() {
  const state = { frozen: false, busy: null as unknown };
  const said: string[] = [];
  const host = {
    host: {} as never,
    current: () => true,
    visit: () => 1,
    leaving: () => false,
    busy: () => state.busy as never,
    setBusy: (busy: unknown) => void (state.busy = busy),
    say: vi.fn(),
    sayIn: (_visit: number, text: string) => void said.push(text),
    rows: () => [],
    stopResizing: () => void (state.frozen = true),
    resumeResizing: () => void (state.frozen = false),
  } satisfies ActionsHost;
  return { actions: new PastGamesActions(host), state, said };
}

const row = { id: "game-1" } as unknown as PastGameRow;

beforeEach(() => {
  mocks.openReplay.mockReset();
  mocks.introReplay.mockReset();
  mocks.openReplay.mockResolvedValue({ dispose: vi.fn() });
});

describe("PastGamesActions Watch", () => {
  it("a replay whose screen fails to load gives the live layout back, says why, and can be retried", async () => {
    const s = setup();
    mocks.introReplay.mockRejectedValueOnce(new Error("chunk failed"));
    s.actions.act(row, "watch");
    await flush();
    expect(s.state.frozen).toBe(false);
    expect(s.state.busy).toBeNull();
    expect(s.said).toEqual(["replay.error.damaged"]);

    // The retry freezes the layout again for the replay that is accepted this time.
    mocks.introReplay.mockResolvedValueOnce(true);
    s.actions.act(row, "watch");
    await flush();
    expect(mocks.introReplay).toHaveBeenCalledTimes(2);
    expect(s.state.frozen).toBe(true);
  });

  it("a hand-over a competing transition refuses gives the layout and the buttons back, and can be retried", async () => {
    const s = setup();
    // `introReplay` closes the replay itself when it refuses (its own test); here it reports the refusal.
    mocks.introReplay.mockResolvedValueOnce(false);
    s.actions.act(row, "watch");
    await flush();
    expect(s.state.frozen).toBe(false);
    expect(s.state.busy).toBeNull();
    expect(s.said).toEqual([]);

    mocks.introReplay.mockResolvedValueOnce(true);
    s.actions.act(row, "watch");
    await flush();
    expect(mocks.introReplay).toHaveBeenCalledTimes(2);
    expect(s.state.frozen).toBe(true);
  });
});
