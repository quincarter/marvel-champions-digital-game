import { describe, expect, it } from "vitest";
import type { BoardModel } from "./board-model.js";
import { openGroupOf } from "./open-group.js";

const table = (minions: number, environments: number, attachments: number): BoardModel =>
  ({
    villain: { instanceId: "v", attachments: Array.from({ length: attachments }, () => ({})) },
    villains: [],
    minions: Array.from({ length: minions }, () => ({ instanceId: "m", attachments: [] })),
    environments: Array.from({ length: environments }, () => ({})),
    sideSchemes: [],
    scenarioPlayAreas: [],
    myPlayArea: [],
  }) as unknown as BoardModel;

describe("the group a small table gives a row", () => {
  it("is any with a card in it, one alone too: its heading does as every other", () => {
    expect(openGroupOf(table(3, 0, 0), "enemies")).toEqual({ group: "enemies", sideways: false });
    expect(openGroupOf(table(1, 0, 0), "enemies")).toEqual({ group: "enemies", sideways: false });
    expect(openGroupOf(table(0, 2, 0), "environments")).toEqual({ group: "environments", sideways: false });
    expect(openGroupOf(table(0, 1, 0), "environments")).toEqual({ group: "environments", sideways: false });
    expect(openGroupOf(table(0, 0, 1), "attached")).toEqual({ group: "attached", sideways: false });
  });

  it("is none once its host or its cards have left, so no empty row is left behind", () => {
    expect(openGroupOf(table(0, 0, 0), "attached")).toBeNull();
    expect(openGroupOf(table(0, 0, 0), "enemies")).toBeNull();
    expect(openGroupOf(table(0, 0, 0), "environments")).toBeNull();
    expect(openGroupOf(table(3, 0, 0), "on:m")).toBeNull();
    expect(openGroupOf(table(0, 0, 0), "upgrade")).toBeNull();
    expect(openGroupOf(table(0, 0, 0), "schemes")).toBeNull();
  });
});
