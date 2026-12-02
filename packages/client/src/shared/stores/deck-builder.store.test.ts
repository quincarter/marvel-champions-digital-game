import { describe, expect, it, vi } from "vitest";
import { DeckBuilderStore } from "./deck-builder.store.js";
import { watch } from "./signals.js";

describe("DeckBuilderStore", () => {
  it("wraps the builder state and keeps one BuilderState for the visit", () => {
    const store = new DeckBuilderStore();
    store.st.filterText = "shield";
    expect(store.st.filterText).toBe("shield");
  });

  it("tells a watcher once per batch of changes, and not for a read alone", async () => {
    const store = new DeckBuilderStore();
    const seen = vi.fn();
    const stop = watch(() => store.revision, seen);
    store.st.filterText = "x";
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
