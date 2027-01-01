import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_UNLOCK_PREFS, NO_PROGRESS, Unlocks, type UnlockPrefs } from "./unlocks.js";

// The unlocks the screens read, swapped per test (the real store refreshes through a worker).
const h = vi.hoisted(() => ({ current: null as Unlocks | null }));
vi.mock("./progression.js", () => ({ unlocks: () => h.current! }));
const use = (prefs: Partial<UnlockPrefs> = {}): void => {
  h.current = new Unlocks({ progress: NO_PROGRESS, prefs: { ...DEFAULT_UNLOCK_PREFS, ...prefs } });
};

// A storage of its own: the switch is kept on the device.
const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => store.set(key, value),
});

const my = await import("./my-packs.js");
const rhino = { id: "rhino", packCode: "core" } as never;
const goblin = { id: "risky-business", packCode: "gob" } as never;

describe("My packs (issue #1302)", () => {
  beforeEach(() => {
    store.clear();
    use();
  });

  it("is off by default and hides nothing", () => {
    expect(my.onlyMyPacks()).toBe(false);
    expect(my.heroHiddenNow("03001a")).toBe(false);
    expect(my.scenarioHiddenNow(goblin)).toBe(false);
    expect(my.withMyPacks({ aspect: "justice" })).toEqual({ aspect: "justice" });
    expect(my.myPacksChipOf("my-packs")).toEqual({ id: "my-packs", label: "My packs", selected: false });
  });

  it("on, hides locked heroes, scenarios and packs, never the Core Set", () => {
    my.toggleMyPacks();
    expect(my.onlyMyPacks()).toBe(true);
    expect(my.heroHiddenNow("03001a")).toBe(true);
    expect(my.heroHiddenNow("01001a")).toBe(false);
    expect(my.scenarioHiddenNow(goblin)).toBe(true);
    expect(my.scenarioHiddenNow(rhino)).toBe(false);
    const filter = my.withMyPacks({});
    expect(filter.hideLocked).toBe(true);
    expect(filter.lockedPackCodes).toEqual(expect.arrayContaining(["cap", "gob"]));
    expect(filter.lockedPackCodes).not.toContain("core");
    expect(my.myPacksChipOf("my-packs").selected).toBe(true);
  });

  it("follows what Free picks opens", () => {
    my.setMyPacksPref(true);
    use({ freePicks: true, heroIds: ["03001a"] });
    expect(my.heroHiddenNow("03001a")).toBe(false);
    expect(my.lockedPackCodesNow()).not.toContain("cap");
  });

  it("under Free picks a card follows its pack's switches, not wins (issue #1833)", () => {
    const shield = { cycleId: "wave1", setCode: "cap" } as never;
    use({ freePicks: true, freePicksSwitches: {} });
    expect(my.cardLockNow(shield)).toBe("Off in Unlocks");
    use({ freePicks: true, freePicksSwitches: { "hero:03001a": { on: true, at: 1 } }, heroIds: ["03001a"] });
    expect(my.cardLockNow(shield)).toBeNull();
  });

  it("with everything unlocked: hides nothing, reads off, and its chip is dimmed and can't be pressed", () => {
    my.setMyPacksPref(true);
    use({ unlockAll: true });
    expect(my.onlyMyPacks()).toBe(false);
    expect(my.heroHiddenNow("03001a")).toBe(false);
    expect(my.myPacksChipOf("my-packs")).toMatchObject({ selected: false, disabled: expect.any(String) });
    my.toggleMyPacks();
    expect(my.myPacksPref()).toBe(true);
  });

  it("holds the choice in memory when the device's storage fails, until a write works again", () => {
    const full = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: () => {
        throw new Error("quota");
      },
    };
    my.setMyPacksPref(true, full);
    expect(my.myPacksPref()).toBe(true);
    expect(my.onlyMyPacks()).toBe(true);
    my.setMyPacksPref(false, null);
    expect(my.myPacksPref()).toBe(false);
    my.setMyPacksPref(true);
    expect(store.get("mc-my-packs-only")).toBe("1");
    expect(my.myPacksPref()).toBe(true);
  });

  it("reads the last choice when storage can be written but not read", () => {
    const blind = {
      getItem: (): string | null => {
        throw new Error("denied");
      },
      setItem: (key: string, value: string) => void store.set(key, value),
    };
    my.setMyPacksPref(true, blind);
    expect(my.myPacksPref(blind)).toBe(true);
    my.setMyPacksPref(false, blind);
    expect(my.myPacksPref(blind)).toBe(false);
  });
});
