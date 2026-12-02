import { describe, expect, it, vi } from "vitest";
import { DecksStore } from "./decks.store.js";
import { watch } from "./signals.js";

describe("DecksStore", () => {
  it("wraps the screen state and keeps one DecksState for the visit", () => {
    const store = new DecksStore();
    store.st.selectedDeckId = "a";
    expect(store.st.selectedDeckId).toBe("a");
  });

  it("tells a watcher once per batch of changes, and not for a read alone", async () => {
    const store = new DecksStore();
    const seen = vi.fn();
    const stop = watch(() => store.revision, seen);
    store.st.activeTab = "cards";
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
