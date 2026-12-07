import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_UNLOCK_PREFS, NO_PROGRESS, Unlocks } from "../../progression/unlocks.js";

// A fresh profile: Risky Business (Green Goblin) is locked, Rhino is open (issue #1302).
const h = vi.hoisted(() => ({ current: null as Unlocks | null }));
vi.mock("../../progression/progression.js", () => ({ unlocks: () => h.current! }));

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => store.set(key, value),
  removeItem: (key: string) => store.delete(key),
});

const { setMyPacksPref } = await import("../../progression/my-packs.js");
const { chipsOf, rosterShelvesOf } = await import("./roster.js");

const shownIds = (pickedId: string | null): readonly string[] =>
  rosterShelvesOf({ ranking: null, product: null, pickedId, folded: new Set() }).flatMap((shelf) =>
    shelf.items.flatMap((item) => ("builderTile" in item ? [] : [item.id as string])),
  );

describe("Scenario select with My packs (issue #1302)", () => {
  beforeEach(() => {
    store.clear();
    h.current = new Unlocks({ progress: NO_PROGRESS, prefs: DEFAULT_UNLOCK_PREFS });
  });

  it("hides a locked scenario while on, but keeps the picked one", () => {
    expect(shownIds(null)).toContain("risky-business");
    setMyPacksPref(true);
    expect(shownIds(null)).not.toContain("risky-business");
    expect(shownIds(null)).toContain("rhino");
    expect(shownIds("risky-business")).toContain("risky-business");
  });

  it("leads the chips with My packs", () => {
    setMyPacksPref(true);
    expect(chipsOf(null)[0]).toMatchObject({ id: "my-packs", selected: true });
    expect(chipsOf(null)[1]!.id).toMatch(/^product:/);
  });
});
