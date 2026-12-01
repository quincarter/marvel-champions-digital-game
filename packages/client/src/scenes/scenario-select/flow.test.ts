import { describe, expect, it, vi } from "vitest";
import type { ScreenHost } from "../../services/screen-host.js";
import { ScenarioSelectState, ScenarioSelectStore } from "../../shared/stores/scenario-select.store.js";
import type { SetupDraft } from "../../view/setup-draft.js";
import type { PadFilters } from "../pad-filters.js";
import type { ScenarioFocus } from "./focus.js";
import type { ScenarioHints } from "./hints.js";
import { ScenarioSelectFlow } from "./flow.js";

vi.mock("../../view/deck-search-client.js", () => ({
  DeckSearchClient: class {
    setDocuments(): void {}
    cancel(): void {}
    destroy(): void {}
  },
}));
vi.mock("../unlock-confirm.js", () => ({ unlockCostOf: () => 0, unlockOrAsk: () => undefined }));
vi.mock("../room-setup-report.js", () => ({ reportRoomSetup: () => undefined }));

const draft = {
  scenarioId: "rhino",
  scenarioPicked: true,
  scenarioFilter: { text: "" },
  difficulty: "standard",
} as unknown as SetupDraft;

function flowOf() {
  const host: ScreenHost = {
    key: "ScenarioSelect",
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
  const store = new ScenarioSelectStore(new ScenarioSelectState(draft));
  const changed = vi.spyOn(store, "changed");
  const flow = new ScenarioSelectFlow({
    host,
    store,
    hints: { glyph: () => null } as unknown as ScenarioHints,
    padFilters: { padMode: false, behindButton: () => false, folded: () => false } as unknown as PadFilters,
    focus: { toggleFilters: vi.fn() } as unknown as ScenarioFocus,
    target: { focused: null, focusKey: vi.fn() },
    page: () => null,
    afterDraw: () => Promise.resolve(),
    hasStop: () => false,
  });
  return { flow, host, store, changed };
}

describe("Choose a scenario's presses", () => {
  it("Back leaves for the Title once; a second press while leaving does nothing", () => {
    const { flow, host } = flowOf();
    flow.heard({ type: "press", key: "back" });
    flow.heard({ type: "press", key: "back" });
    expect(host.leave).toHaveBeenCalledTimes(1);
    expect(host.leave).toHaveBeenCalledWith("Title");
  });

  it("Choose heroes waits for a draw that shows the pick, then leaves for Take your seats with the draft", () => {
    const { flow, host, store } = flowOf();
    flow.heard({ type: "press", key: "next" });
    expect(host.leave).not.toHaveBeenCalled();
    flow.model(1280, 800);
    expect(store.st.canContinue).toBe(true);
    flow.heard({ type: "press", key: "next" });
    expect(host.leave).toHaveBeenCalledWith("Seats", expect.objectContaining({ draft: store.st.draft }));
  });

  it("a fold or the stages panel changes the state and asks for a redraw", () => {
    const { flow, store, changed } = flowOf();
    flow.heard({ type: "press", key: "stages-toggle" });
    expect(store.st.stagesOpen).toBe(true);
    flow.heard({ type: "tile", key: "fold:core" });
    expect(store.st.folded.has("core")).toBe(true);
    expect(changed).toHaveBeenCalledTimes(2);
  });
});
