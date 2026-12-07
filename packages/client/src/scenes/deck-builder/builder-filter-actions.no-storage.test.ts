import { describe, expect, it, vi } from "vitest";
import { DEFAULT_UNLOCK_PREFS, NO_PROGRESS, Unlocks } from "../../progression/unlocks.js";
import type { BuilderHost } from "./builder-host.js";

// The device's storage refuses every read and write (private mode, a full quota): the builder's Locked packs toggle and
// the shared "My packs" switch every other screen reads must still agree (issue #1302).
vi.mock("../../progression/progression.js", () => ({
  unlocks: () => new Unlocks({ progress: NO_PROGRESS, prefs: DEFAULT_UNLOCK_PREFS }),
}));
vi.mock("./pool-data.js", () => ({ packInfos: () => [], withLockedPacks: (filter: object) => filter }));
vi.stubGlobal("localStorage", {
  getItem: () => {
    throw new Error("denied");
  },
  setItem: () => {
    throw new Error("quota");
  },
});

const { handleFilterEvent } = await import("./builder-filter-actions.js");
const { myPacksPref, onlyMyPacks } = await import("../../progression/my-packs.js");

const host = {
  state: { filter: { hideLocked: false } },
  rememberView: () => undefined,
  resetPool: () => undefined,
  compose: () => undefined,
} as unknown as BuilderHost;

describe("Locked packs with no storage (issue #1302)", () => {
  it("keeps the builder and the shared switch in step for the page's life", () => {
    handleFilterEvent(host, { type: "show", key: "hideLocked" });
    expect(myPacksPref()).toBe(true);
    expect(onlyMyPacks()).toBe(true);
    expect(host.state.filter.hideLocked).toBe(true);
    handleFilterEvent(host, { type: "show", key: "hideLocked" });
    expect(myPacksPref()).toBe(false);
    expect(host.state.filter.hideLocked).toBe(false);
  });
});
