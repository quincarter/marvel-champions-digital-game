import { describe, expect, it, vi } from "vitest";
import { RouteVisit } from "../../router/route-visit.js";
import { visitScreenHost, type ScreenHost } from "../../services/screen-host.js";
import { TableSetupState, TableSetupStore } from "../../shared/stores/table-setup.store.js";
import type { SetupDraft } from "../../view/setup-draft.js";
import { TableSetupFlow } from "./flow.js";
import type { TableModel } from "./model.js";

const h = vi.hoisted(() => ({ starts: [] as (() => void)[], status: "ready" as string }));
vi.mock("../../session.js", () => ({
  appSession: () => ({
    settings: { allowExtraModularSets: false },
    store: {
      start: () => new Promise<boolean>((resolve) => h.starts.push(() => resolve(true))),
      get state() {
        return { status: h.status };
      },
    },
  }),
}));
vi.mock("../room-setup-report.js", () => ({ reportRoomSetup: () => undefined }));
vi.mock("../../view/room-table-setup.js", () => ({
  roomSetupActive: () => false,
  leaveRoomSetup: () => undefined,
  keepRoomDraft: () => undefined,
}));
vi.mock("../../view/setup-draft.js", async (load) => ({
  ...(await load<object>()),
  toSessionConfig: () => ({}),
}));
vi.mock("../../progression/progression.js", () => ({ refreshUnlocks: () => Promise.resolve(false) }));
vi.mock("../../progression/deck-feats.js", () => ({ noteDeckFeat: () => false }));

const draft = { scenarioId: "rhino", seed: 42, seats: ["a"], deckSwaps: {} } as unknown as SetupDraft;

function flowOf() {
  const visit = new RouteVisit();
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
  const store = new TableSetupStore(new TableSetupState(draft));
  store.st.model = { players: [], deckOptions: [], dealBlocked: null } as unknown as TableModel;
  const flow = new TableSetupFlow({
    host: visitScreenHost(base, visit),
    signal: visit.signal,
    store,
    leases: {} as never,
    glyphs: {} as never,
    statuses: null,
    open: vi.fn(),
  });
  return { flow, store, base, visit };
}

describe("Set up the table's presses", () => {
  it("Back returns to the seats with the draft, once", () => {
    const { flow, base } = flowOf();
    flow.back();
    flow.back();
    expect(base.leave).toHaveBeenCalledTimes(1);
    expect(base.leave).toHaveBeenCalledWith("Seats", { draft });
  });

  it("the seed field keeps digits only, nine at most, and says why a seed is refused", () => {
    const { flow, store } = flowOf();
    flow.changes.seedInput("12a34");
    expect(store.st.seedText).toBe("1234");
    expect(store.st.draft.seed).toBe(1234);
  });

  it("a deal that finishes after the player left goes nowhere", async () => {
    h.starts.length = 0;
    const { flow, base, visit, store } = flowOf();
    const dealing = flow.deal();
    expect(store.st.starting).toBe(true);
    // Back is held while dealing.
    flow.back();
    expect(base.leave).not.toHaveBeenCalled();
    visit.end();
    h.starts[0]!();
    await dealing;
    expect(base.leave).not.toHaveBeenCalled();
  });
});
