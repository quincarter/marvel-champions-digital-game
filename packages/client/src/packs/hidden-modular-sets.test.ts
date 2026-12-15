import { describe, expect, test } from "vitest";
import type { PackSetting } from "@mc/content";
import { hiddenModularSets, hiddenModularSetsAt } from "./hidden-modular-sets.js";

const set = (id: string, extra: object = {}) => ({ id, name: id, packCodes: ["x"], ...extra }) as never;
const toggle = (
  id: string,
  effect?: PackSetting extends infer S ? (S extends { effect?: infer E } ? E : never) : never,
) => ({ id, kind: "toggle", default: false, label: "L", ...(effect ? { effect } : {}) }) as PackSetting;

const pack = {
  id: "mypack",
  encounterSets: [
    set("mypack-villain"),
    set("mypack-a"),
    set("mypack-b"),
    set("mypack-nemesis", { nemesisOfIdentityId: "mypack.hero" }),
  ],
  scenarios: [{ id: "mypack-scn", encounterSetIds: ["mypack-villain"] }] as never,
  settings: [
    toggle("hide-all", { kind: "hideModularSets" }),
    toggle("hide-b", { kind: "hideModularSets", sets: ["mypack-b", "mypack-nope", "base-set"] }),
    toggle("plain"),
  ],
};

describe("hiddenModularSets", () => {
  test("nothing is hidden while the toggles are off", () => {
    expect(hiddenModularSets([pack], {}).size).toBe(0);
  });

  test("a toggle with no sets hides every modular set the pack brings, not its scenario's or nemesis set", () => {
    const hidden = hiddenModularSets([pack], { mypack: { "hide-all": true } });
    expect([...hidden.keys()].sort()).toEqual(["mypack-a", "mypack-b", "mypack-villain"]);
    expect(hidden.get("mypack-a")).toBe("mypack");
  });

  test("named sets hide only those the pack brings as modular sets", () => {
    const hidden = hiddenModularSets([pack], { mypack: { "hide-b": true } });
    expect([...hidden.keys()]).toEqual(["mypack-b"]);
  });

  test("a default-on toggle acts with no saved value; a plain toggle acts on nothing", () => {
    const on = { ...pack, settings: [{ ...pack.settings[0]!, default: true } as PackSetting] };
    expect(hiddenModularSets([on], {}).size).toBe(3);
    expect(hiddenModularSets([pack], { mypack: { plain: true } }).size).toBe(0);
  });
});

describe("hiddenModularSetsAt", () => {
  const hidden = hiddenModularSets([pack], { mypack: { "hide-all": true } });

  test("a base scenario loses the hidden sets", () => {
    expect([...hiddenModularSetsAt(hidden, { id: "rhino", encounterSetIds: ["rhino"] } as never, [pack])]).toHaveLength(
      3,
    );
  });

  test("the pack's own scenario keeps them, so it stays playable", () => {
    expect(hiddenModularSetsAt(hidden, { id: "mypack-scn", encounterSetIds: [] } as never, [pack]).size).toBe(0);
    expect(hiddenModularSetsAt(hidden, { id: "other", encounterSetIds: ["mypack-a"] } as never, [pack]).size).toBe(0);
  });
});
