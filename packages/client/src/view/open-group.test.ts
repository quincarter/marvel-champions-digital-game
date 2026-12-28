import { describe, expect, it } from "vitest";
import type { BoardModel } from "./board-model.js";
import { openGroupOf } from "./open-group.js";

const table = (environments: number, attachments: number): BoardModel =>
  ({
    villain: { instanceId: "v", attachments: Array.from({ length: attachments }, () => ({})) },
    villains: [],
    minions: [{}, {}, {}],
    environments: Array.from({ length: environments }, () => ({})),
  }) as unknown as BoardModel;

describe("opening the minions", () => {
  it("gives them their row's place when only they lie in it", () => {
    expect(openGroupOf(table(0, 0), "enemies")).toEqual({ group: "enemies", alone: true, sideways: false });
  });

  it("leaves the row to the villain's other cards when there are any, so neither lies over the other", () => {
    expect(openGroupOf(table(1, 0), "enemies")?.alone).toBe(false);
    expect(openGroupOf(table(0, 1), "enemies")?.alone).toBe(false);
  });
});
