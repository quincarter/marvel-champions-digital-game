import { describe, expect, it, vi } from "vitest";
import { ScenarioSelectState, ScenarioSelectStore } from "./scenario-select.store.js";
import { watch } from "./signals.js";
import type { SetupDraft } from "../../view/setup-draft.js";

const draft = { scenarioId: "rhino", scenarioPicked: false, scenarioFilter: { text: "" } } as unknown as SetupDraft;

describe("a setup screen's store", () => {
  it("keeps one state for the visit, and a fresh New game has no pick until the player taps a villain", () => {
    const store = new ScenarioSelectStore(new ScenarioSelectState(draft));
    expect(store.st.picked).toBe(false);
    store.st.draft = { ...draft, scenarioPicked: true };
    expect(store.st.picked).toBe(true);
    expect(store.st.leaving).toBe(false);
  });

  it("tells a watcher once per batch of changes, and not for a write alone", async () => {
    const store = new ScenarioSelectStore(new ScenarioSelectState(draft));
    const seen = vi.fn();
    const stop = watch(() => store.revision, seen);
    store.st.stagesOpen = true;
    await Promise.resolve();
    expect(seen).not.toHaveBeenCalled();
    store.changed();
    store.changed();
    await Promise.resolve();
    await Promise.resolve();
    expect(seen).toHaveBeenCalledTimes(1);
    expect(store.revision).toBe(2);
    stop();
  });
});
