import { describe, expect, it, vi } from "vitest";
import { DEFAULT_UNLOCK_PREFS, NO_PROGRESS, Unlocks, type UnlockPrefs } from "../../progression/unlocks.js";

// The unlocks the screen reads, swapped per test (the real store refreshes through a worker).
const h = vi.hoisted(() => ({ current: null as Unlocks | null }));
vi.mock("../../progression/progression.js", () => ({ unlocks: () => h.current! }));
const use = (prefs: Partial<UnlockPrefs> = {}): void => {
  h.current = new Unlocks({ progress: NO_PROGRESS, prefs: { ...DEFAULT_UNLOCK_PREFS, ...prefs } });
};

const { everythingOpenNow, heroLockedNow, withLockedPacks } = await import("./pool-data.js");

describe("withLockedPacks (issue #1302)", () => {
  it("lists the locked packs while the toggle hides them, and drops a stale list once it shows them", () => {
    use();
    const hidden = withLockedPacks({ hideLocked: true });
    expect(hidden.lockedPackCodes).toEqual(expect.arrayContaining(["cap", "gob"]));
    expect(hidden.lockedPackCodes).not.toContain("core");
    expect(withLockedPacks({ hideLocked: false, lockedPackCodes: ["cap"] })).not.toHaveProperty("lockedPackCodes");
  });

  it("works the list out again from the unlocks each time", () => {
    use();
    expect(withLockedPacks({ hideLocked: true }).lockedPackCodes).toContain("cap");
    use({ freePicks: true, heroIds: ["03001a"] });
    expect(heroLockedNow("03001a")).toBe(false);
    expect(withLockedPacks({ hideLocked: true }).lockedPackCodes).not.toContain("cap");
    use({ unlockAll: true });
    expect(everythingOpenNow()).toBe(true);
    expect(withLockedPacks({ hideLocked: true }).lockedPackCodes).toEqual([]);
  });
});
