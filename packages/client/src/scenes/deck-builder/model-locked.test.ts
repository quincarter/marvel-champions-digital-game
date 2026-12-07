import { describe, expect, it, vi } from "vitest";
import type { BuilderState } from "./builder-state.js";
import type { ModelEnv } from "./model-env.js";

// Two heroes, one still locked; whether everything is open is swapped per test (issue #1302).
const h = vi.hoisted(() => ({ everything: false }));
vi.mock("./pool-data.js", async () => {
  const { CARDS_BY_ID } = await import("../../content/pool.js");
  const heroes = ["01001a", "05001a"].map((id) => CARDS_BY_ID.get(id));
  return {
    identities: () => heroes,
    heroLockedNow: (id: string) => id === "05001a",
    everythingOpenNow: () => h.everything,
    packInfos: () => [],
  };
});

const { pickerModel, shownHeroes } = await import("./model-identity.js");
const { foldModel, showTogglesModel } = await import("./model-filters.js");

const stateOf = (hideLocked: boolean, identitySearch = ""): BuilderState =>
  ({ filter: { hideLocked }, identitySearch, heroRanking: null, sort: { primary: "match", secondary: null } }) as never;
const env = { cardScale: 1, heroPicture: () => ({ src: null }) } as unknown as ModelEnv;
const ids = (state: BuilderState) => shownHeroes(state).map((hero) => hero.id);

describe("the Locked heroes and Locked packs toggles (issue #1302)", () => {
  it("lists every hero while shown, only the unlocked ones while hidden", () => {
    h.everything = false;
    expect(ids(stateOf(false))).toEqual(["01001a", "05001a"]);
    expect(ids(stateOf(true))).toEqual(["01001a"]);
    expect(pickerModel(stateOf(true), env).locked).toEqual({ label: "Locked heroes", shown: false, unavailable: null });
  });

  it("reads as shown and dimmed, counts for nothing, and hides nothing with everything unlocked", () => {
    h.everything = true;
    expect(ids(stateOf(true))).toEqual(["01001a", "05001a"]);
    expect(pickerModel(stateOf(true), env).locked).toMatchObject({ shown: true, unavailable: expect.any(String) });
    const toggle = showTogglesModel(stateOf(true), "").toggles.find((one) => one.id === "show-locked");
    expect(toggle).toMatchObject({ shown: true, unavailable: expect.any(String) });
    expect(foldModel({ ...stateOf(true), filtersOpen: false } as never).active).toBe(0);
    h.everything = false;
    expect(foldModel({ ...stateOf(true), filtersOpen: false } as never).active).toBe(1);
  });
});
