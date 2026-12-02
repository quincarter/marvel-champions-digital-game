import { describe, expect, it, vi } from "vitest";
import type { ScreenHost } from "../../services/screen-host.js";
import { ScenarioSelectState, ScenarioSelectStore } from "../../shared/stores/scenario-select.store.js";
import { DrawWaiters } from "../../view/draw-waiters.js";
import type { SetupDraft } from "../../view/setup-draft.js";
import type { McScenarioSelectPage } from "../../views/scenario-select/mc-scenario-select-page/mc-scenario-select-page.js";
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

interface FlowOptions {
  readonly afterDraw?: () => Promise<boolean>;
  readonly alive?: () => boolean;
  readonly page?: () => McScenarioSelectPage | null;
  readonly focusKey?: (key: string) => void;
  readonly focused?: string | null;
}

function flowOf(options: FlowOptions = {}) {
  const host: ScreenHost = {
    key: "ScenarioSelect",
    alive: options.alive ?? (() => true),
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
    target: { focused: options.focused ?? null, focusKey: options.focusKey ?? vi.fn() },
    page: options.page ?? (() => null),
    afterDraw: options.afterDraw ?? (() => Promise.resolve(true)),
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

describe("Choose a scenario's focus moves after a draw belong to their visit", () => {
  /** A search field whose input draws a frame later (`updateComplete`), released by the test. */
  function fieldOf() {
    let drawn = (): void => undefined;
    const updateComplete = new Promise<boolean>((resolve) => (drawn = () => resolve(true)));
    const field = { updateComplete, focusInput: vi.fn() };
    return { field, drawn };
  }

  it("leaving while the search field's draw is pending settles the wait, and the caret goes nowhere", async () => {
    const waiters = new DrawWaiters();
    let alive = true;
    const { field } = fieldOf();
    const page = { searchField: field } as unknown as McScenarioSelectPage;
    const { flow } = flowOf({ afterDraw: () => waiters.next(() => alive), alive: () => alive, page: () => page });
    flow.heard({ type: "press", key: "scenario-search-toggle" });
    const wait = waiters.next(() => alive);
    alive = false;
    waiters.gone();
    await expect(wait).resolves.toBe(false);
    await Promise.resolve();
    expect(field.focusInput).not.toHaveBeenCalled();
  });

  it("a restart after the draw but before the field's own update keeps the caret out of the new visit's page", async () => {
    const waiters = new DrawWaiters();
    let alive = true;
    const { field, drawn } = fieldOf();
    const page = { searchField: field } as unknown as McScenarioSelectPage;
    const { flow } = flowOf({ afterDraw: () => waiters.next(() => alive), alive: () => alive, page: () => page });
    flow.heard({ type: "press", key: "scenario-search-toggle" });
    waiters.drawn();
    await Promise.resolve();
    await Promise.resolve();
    alive = false;
    drawn();
    await field.updateComplete;
    await Promise.resolve();
    expect(field.focusInput).not.toHaveBeenCalled();
  });

  it("while the visit lives the caret goes into the field once it has drawn", async () => {
    const waiters = new DrawWaiters();
    const { field, drawn } = fieldOf();
    const page = { searchField: field } as unknown as McScenarioSelectPage;
    const { flow } = flowOf({ afterDraw: () => waiters.next(() => true), page: () => page });
    flow.heard({ type: "press", key: "scenario-search-toggle" });
    waiters.drawn();
    await Promise.resolve();
    await Promise.resolve();
    drawn();
    await field.updateComplete;
    await Promise.resolve();
    expect(field.focusInput).toHaveBeenCalledTimes(1);
  });

  it("leaving while a chip's redraw is pending moves no focus", async () => {
    const waiters = new DrawWaiters();
    let alive = true;
    const focusKey = vi.fn();
    const { flow } = flowOf({
      afterDraw: () => waiters.next(() => alive),
      alive: () => alive,
      focusKey,
      focused: "scenario-active-chip",
    });
    flow.heard({ type: "tile", key: "scenario-chip:product:core" });
    alive = false;
    waiters.gone();
    await Promise.resolve();
    await Promise.resolve();
    expect(focusKey).not.toHaveBeenCalled();
  });
});
