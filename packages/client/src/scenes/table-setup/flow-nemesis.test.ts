/**
 * Set up the table's two nemesis clean-ups (#1559), driven through the flow's page input as each redraw runs them: a
 * nemesis pick leaves the draft when "Nemesis sets as modular sets" is off or the table is an online room, and a hero
 * seated after Random drew their own nemesis set, or a villain chosen after it that is that set's nemesis, takes that set
 * back out.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RouteVisit } from "../../router/route-visit.js";
import { visitScreenHost, type ScreenHost } from "../../services/screen-host.js";
import { TableSetupState, TableSetupStore } from "../../shared/stores/table-setup.store.js";
import { initialSetupDraft, setModularSetIds, type SetupDraft } from "../../view/setup-draft.js";
import { TableSetupFlow } from "./flow.js";
import type { TableModel } from "./model.js";

const h = vi.hoisted(() => ({
  settings: { allowExtraModularSets: false, nemesisModularSets: true },
  room: false,
  seated: [] as string[],
}));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: h.settings }) }));
vi.mock("../room-setup-report.js", () => ({ reportRoomSetup: () => undefined }));
vi.mock("../../view/room-table-setup.js", () => ({
  roomSetupActive: () => h.room,
  leaveRoomSetup: () => undefined,
  keepRoomDraft: () => undefined,
}));
// The model stands in with only the seats the clean-up reads; the page input is not this test's business.
vi.mock("./model.js", async (load) => ({
  ...(await load<object>()),
  tableModelOf: (draft: SetupDraft) =>
    ({ draft, seats: h.seated.map((identityCardId) => ({ identityCardId })) }) as unknown as TableModel,
}));
vi.mock("./page-input.js", () => ({ pageInputOf: () => ({}) }));

const IRON_MAN = "01029a";

function flowWith(picks: readonly string[], at: { scenarioId?: string; villainId?: string } = {}) {
  const visit = new RouteVisit();
  const base = {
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
  } satisfies ScreenHost;
  const draft = setModularSetIds(
    {
      ...initialSetupDraft({
        scenarioId: at.scenarioId ?? "rhino",
        seatDeckId: "precon:core-spider-man-justice",
        seed: 1,
      }),
      villainId: at.villainId ?? null,
    },
    picks,
  );
  const store = new TableSetupStore(new TableSetupState(draft));
  const flow = new TableSetupFlow({
    host: visitScreenHost(base, visit),
    signal: visit.signal,
    store,
    leases: { begin: () => undefined, end: () => undefined } as never,
    glyphs: { reset: () => undefined, settled: () => undefined } as never,
    statuses: null,
    open: vi.fn(),
  });
  return { flow, store };
}

/** The draft's picks after one redraw of the page. */
function picksAfterRedraw(
  picks: readonly string[],
  at: { scenarioId?: string; villainId?: string } = {},
): readonly string[] | null {
  const { flow, store } = flowWith(picks, at);
  flow.input(1280);
  return store.st.draft.modularSetIds;
}

beforeEach(() => {
  h.settings = { allowExtraModularSets: false, nemesisModularSets: true };
  h.room = false;
  h.seated = [];
});

describe("Set up the table's nemesis clean-ups", () => {
  it("keeps a drawn nemesis set while the option is on and its hero is not seated", () => {
    h.seated = ["01001a"];
    expect(picksAfterRedraw(["iron_man_nemesis"])).toEqual(["iron_man_nemesis"]);
  });

  it("takes every nemesis pick out when the option is turned off", () => {
    h.settings = { ...h.settings, nemesisModularSets: false };
    expect(picksAfterRedraw(["iron_man_nemesis"])).toEqual([]);
  });

  it("takes every nemesis pick out in an online room, option on or not", () => {
    h.room = true;
    expect(picksAfterRedraw(["iron_man_nemesis"])).toEqual([]);
  });

  it("takes a nemesis set out when its hero is seated after the draw, and keeps another hero's", () => {
    h.seated = [IRON_MAN];
    expect(picksAfterRedraw(["iron_man_nemesis"])).toEqual([]);
    expect(picksAfterRedraw(["spider_man_nemesis"])).toEqual(["spider_man_nemesis"]);
  });

  it("takes a nemesis set out when the villain chosen after the draw is its own nemesis (#1559)", () => {
    // Daredevil's nemesis set brings Bullseye: fine against the default Hammerhead, not against Bullseye.
    const heist = { scenarioId: "art-museum-heist" };
    expect(picksAfterRedraw(["cops", "daredevil_nemesis"], heist)).toEqual(["cops", "daredevil_nemesis"]);
    expect(picksAfterRedraw(["cops", "daredevil_nemesis"], { ...heist, villainId: "bullseye" })).toEqual(["cops"]);
  });
});
