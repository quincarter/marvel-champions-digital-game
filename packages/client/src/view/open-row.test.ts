import { describe, expect, it } from "vitest";
import { rectsOverlap, type Rect } from "./layout.js";
import { MAIN_BAR } from "./card-group.js";
import { insertOpenRow } from "./open-row.js";

/** A phone's upright table: the two faces, the schemes across it, and two columns under them. */
const zones: Record<string, Rect | null> = {
  me: { x: 0, y: 40, width: 205, height: 190 },
  villain: { x: 207, y: 40, width: 205, height: 190 },
  threat: { x: 6, y: 262, width: 400, height: 84 },
  playArea: { x: 6, y: 352, width: 197, height: 388 },
  myPiles: { x: 6, y: 690, width: 102, height: 50 },
  enemies: { x: 209, y: 352, width: 197, height: 332 },
  encounter: { x: 209, y: 690, width: 197, height: 50 },
  team: null,
};
const FACES = ["me", "villain"];

describe("a small table's opened row", () => {
  it.each(["support", "ally", "enemies", "on:m"] as const)("lies under the schemes across the table: %s", (group) => {
    const { zones: out, opened } = insertOpenRow(zones, { group, sideways: false }, 924, FACES);
    const row = opened.rect;
    expect(row.x).toBe(6);
    expect(row.width).toBe(400);
    expect(row.height).toBeGreaterThanOrEqual(140);
    expect(out["threat"]).toEqual(zones["threat"]);
    expect(out["me"]).toEqual(zones["me"]);
    for (const name of ["playArea", "enemies", "myPiles", "encounter"]) {
      const rect = out[name]!;
      expect(rectsOverlap(rect, row), name).toBe(false);
      expect(rect.y + rect.height, name).toBeLessThanOrEqual(740);
    }
    // The piles keep their height, and the minions end over theirs.
    expect(out["encounter"]!.height).toBe(50);
    expect(out["enemies"]!.y + out["enemies"]!.height).toBeLessThan(out["encounter"]!.y);
    expect(out["enemies"]!.height).toBeGreaterThan(120);
  });

  it("draws the main scheme down to a bar over its side schemes", () => {
    const { zones: out, opened } = insertOpenRow(zones, { group: "schemes", sideways: true }, 924, FACES);
    expect(out["threat"]!.height).toBe(MAIN_BAR);
    expect(opened.rect.y).toBeGreaterThan(out["threat"]!.y + MAIN_BAR);
    expect(opened.rect.y).toBeLessThan(zones["threat"]!.y + zones["threat"]!.height);
  });

  it("lies under your hero on a mat beside the villain's, when held sideways", () => {
    const sideways: Record<string, Rect> = {
      threat: { x: 12, y: 41, width: 214, height: 130 },
      enemies: { x: 12, y: 177, width: 267, height: 110 },
      playArea: { x: 343, y: 41, width: 312, height: 246 },
      me: { x: 343, y: 41, width: 97, height: 130 },
    };
    const { zones: out, opened } = insertOpenRow(sideways, { group: "enemies", sideways: false }, 375);
    expect(out).toEqual(sideways);
    expect(opened.rect).toEqual({ x: 343, y: 177, width: 312, height: 110 });
  });

  it("lies over your hero, on your own mat, for your own cards where that mat is under the villain's", () => {
    const mats: Record<string, Rect> = {
      threat: { x: 12, y: 48, width: 270, height: 120 },
      villain: { x: 288, y: 48, width: 112, height: 120 },
      enemies: { x: 12, y: 176, width: 330, height: 180 },
      encounter: { x: 350, y: 176, width: 50, height: 180 },
      me: { x: 12, y: 380, width: 130, height: 170 },
      playArea: { x: 12, y: 380, width: 388, height: 330 },
    };
    const own = insertOpenRow(mats, { group: "upgrade", sideways: false }, 924);
    const theirs = insertOpenRow(mats, { group: "enemies", sideways: false }, 924);
    const foot = (rect: Rect | null | undefined): number => rect!.y + rect!.height;
    for (const name of ["enemies", "encounter"]) expect(foot(own.zones[name]), name).toBeLessThan(own.opened.rect.y);
    expect(foot(own.opened.rect)).toBeLessThan(own.zones["me"]!.y);
    expect(foot(theirs.opened.rect)).toBeLessThan(theirs.zones["enemies"]!.y);
    expect(own.zones["me"]).toEqual(theirs.zones["me"]);
  });

  it("leaves a scheme beside the villain's card as it is", () => {
    const beside = { ...zones, threat: { x: 6, y: 262, width: 270, height: 84 } };
    const { zones: out } = insertOpenRow(beside, { group: "schemes", sideways: true }, 924, FACES);
    expect(out["threat"]).toEqual(beside.threat);
  });
});

it("keeps the row under a villain who stands beside the main scheme", () => {
  const zones = {
    villain: { x: 372, y: 49, width: 102, height: 118 },
    threat: { x: 6, y: 49, width: 420, height: 60 + 58 },
    enemies: { x: 6, y: 175, width: 468, height: 120 },
  };
  const { opened } = insertOpenRow(zones, { group: "schemes", sideways: true }, 665);
  expect(opened.rect.y).toBeGreaterThanOrEqual(zones.villain.y + zones.villain.height);
});
