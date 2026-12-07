import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_UNLOCK_PREFS, NO_PROGRESS, Unlocks } from "../../progression/unlocks.js";
import { initialSetupDraft } from "../../view/setup-draft.js";

const h = vi.hoisted(() => ({ current: null as Unlocks | null }));
vi.mock("../../progression/progression.js", () => ({ unlocks: () => h.current! }));

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => store.set(key, value),
  removeItem: (key: string) => store.delete(key),
});

const { myPacksPref } = await import("../../progression/my-packs.js");
const { applyChip } = await import("./seats-filters-model.js");

describe("Take your seats' My packs chip (issue #1302)", () => {
  beforeEach(() => {
    store.clear();
    h.current = new Unlocks({ progress: NO_PROGRESS, prefs: DEFAULT_UNLOCK_PREFS });
  });

  it("flips the shared switch and hands back a new draft, so the roster lists again", () => {
    const draft = initialSetupDraft({ scenarioId: "rhino", seatDeckId: null, seed: 1 });
    const next = applyChip(draft, "my-packs");
    expect(myPacksPref()).toBe(true);
    expect(next).not.toBe(draft);
    expect(next).toEqual(draft);
    applyChip(next, "my-packs");
    expect(myPacksPref()).toBe(false);
  });
});
