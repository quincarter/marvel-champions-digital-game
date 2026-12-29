import { describe, expect, it } from "vitest";
import type { EnvironmentPanel } from "./board-model.js";
import type { CardMark } from "./loose-marks.js";
import { wideTileFramed, wideTilePlates, type WideTileFacts } from "./wide-tile.js";

const env = (over: Partial<EnvironmentPanel> = {}): EnvironmentPanel =>
  ({
    instanceId: "i1",
    subtitle: "Environment",
    counters: [],
    attachments: [],
    tucked: [],
    tuckedCount: 0,
    damage: 0,
    art: null,
    place: "place",
    ...over,
  }) as unknown as EnvironmentPanel;
const mark = (kind: CardMark["kind"], words: string): CardMark => ({ kind, words, tone: "info" });
const facts = (over: Partial<WideTileFacts> = {}): WideTileFacts => ({
  ability: null,
  refused: [],
  marks: [],
  width: 200,
  ...over,
});
const words = (environment: EnvironmentPanel, over: Partial<WideTileFacts> = {}) =>
  wideTilePlates(environment, "Nebula's Ship", facts(over)).map((plate) => plate.words);

describe("what a wide tile says", () => {
  it("says the marks, the ability by its words, each count with what it counts, and why it cannot be used", () => {
    const said = words(
      env({
        counters: [
          { name: "evasion", count: 3 },
          { name: "synergy", count: 0, limit: 1 },
        ],
      }),
      { ability: "▶ spend up to 2 resources", refused: ["Hero form only"], marks: [mark("current", "IN PLAY")] },
    );
    expect(said).toEqual(
      expect.arrayContaining(["IN PLAY", "▶ SPEND UP TO 2 RESOURCES", "3 evasion", "0/1 synergy", "Hero form only"]),
    );
  });

  it("says Location where nothing else says where it stands", () => {
    expect(words(env({ place: "location" }))).toEqual(["Location"]);
    expect(words(env({ place: "location" }), { marks: [mark("current", "IN PLAY")] })).toEqual(["IN PLAY"]);
  });

  it("says a goal's outcome once and leaves its count to the bar", () => {
    const goalEnv = env({
      goal: { name: "chime", count: 2, max: 3, outcome: "loss" } as never,
      counters: [{ name: "chime", count: 2, limit: 3 }],
    });
    const said = words(goalEnv);
    expect(said).toHaveLength(1);
    expect(said[0]).not.toContain("2/3");
  });

  it("leaves the damage to the bar that counts it, and says it where there is no bar", () => {
    const damaged = { damage: 4, counters: [{ name: "damage", count: 4, limit: 36 }] };
    const goal = { name: "damage", count: 4, max: 36, outcome: "loss" } as never;
    expect(words(env({ ...damaged, goal })).join(" ")).not.toMatch(/4/);
    // As the table gives it: a count with no limit is a bare number, so the word is said.
    expect(words(env({ damage: 4, counters: [{ name: "damage", count: 4 }] }))).toContain("4 damage");
    // A bar that counts something else says nothing of it.
    const other = { name: "chime", count: 2, max: 3, outcome: "loss" } as never;
    expect(words(env({ damage: 4, goal: other }))).toContain("4 damage");
  });

  it("frames the one you can use, stand in, have in play, or the only Location", () => {
    expect(wideTileFramed(env(), true, [], 0)).toBe(true);
    expect(wideTileFramed(env(), false, [mark("yourSpot", "YOU ARE HERE")], 0)).toBe(true);
    expect(wideTileFramed(env(), false, [mark("villainSpot", "VILLAIN HERE")], 0)).toBe(false);
    expect(wideTileFramed(env({ place: "location" }), false, [], 1)).toBe(true);
    expect(wideTileFramed(env({ place: "location" }), false, [], 3)).toBe(false);
  });
});
