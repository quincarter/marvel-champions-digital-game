import type Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";
import { sceneriesFor, type SceneryGame } from "./scenery-for.js";
import { BoardMuseumMount } from "./museum-mount.js";
import { BoardCellDoorMount } from "./cell-door-mount.js";
import { BoardTitleCardMount } from "./title-card-mount.js";
import { BoardGauntletMount } from "./gauntlet-mount.js";
import { BoardBlackFlowerMount } from "./black-flower-mount.js";

// The mount draws with Phaser; only which game gets it is under test.
vi.mock("./museum-mount.js", () => ({ BoardMuseumMount: class {} }));

vi.mock("./cell-door-mount.js", () => ({ BoardCellDoorMount: class {} }));
vi.mock("./title-card-mount.js", () => ({ BoardTitleCardMount: class {} }));
vi.mock("./gauntlet-mount.js", () => ({ BoardGauntletMount: class {} }));
vi.mock("./black-flower-mount.js", () => ({ BoardBlackFlowerMount: class {} }));

const scene = {} as Phaser.Scene;

const made = (game: SceneryGame | null, replay = false) =>
  sceneriesFor(scene, game, replay)?.all.map((each) => each.scenery.constructor) ?? [];

describe("sceneriesFor", () => {
  it.each(["infiltrate-the-museum", "escape-the-museum"])("gives %s the museum, one-off or campaign", (scenarioId) => {
    expect(made({ scenarioId })).toEqual([BoardMuseumMount]);
    expect(made({ scenarioId, campaign: {} }, true)).toEqual([BoardMuseumMount]);
  });

  it("gives The Rise of Red Skull's campaign the cell door, and its scenarios alone none", () => {
    expect(made({ scenarioId: "taskmaster", campaign: { campaignId: "trors" } })).toEqual([BoardCellDoorMount]);
    expect(made({ scenarioId: "taskmaster" })).toEqual([]);
  });

  it.each(["magog", "spiral", "mojo"])("gives %s the title card, one-off or campaign", (scenarioId) => {
    expect(made({ scenarioId })).toEqual([BoardTitleCardMount]);
    expect(made({ scenarioId, campaign: { campaignId: "mojo" } })).toEqual([BoardTitleCardMount]);
  });

  it("gives the Gauntlet's own scenarios the six sockets", () => {
    expect(made({ scenarioId: "thanos" })).toEqual([BoardGauntletMount]);
    expect(made({ scenarioId: "loki", campaign: { campaignId: "mts" } })).toEqual([BoardGauntletMount]);
  });

  it("gives a game that added the Gauntlet's set as an extra one the sockets too", () => {
    expect(made({ scenarioId: "rhino", houseModularSetIds: ["infinity_gauntlet"] })).toEqual([BoardGauntletMount]);
    expect(made({ scenarioId: "rhino", modularSetIds: ["bomb_scare"], houseModularSetIds: [] })).toEqual([]);
  });

  it("gives Shadowland's campaign the black flower, and its scenarios alone none", () => {
    expect(made({ scenarioId: "heart-of-shadow", campaign: { campaignId: "shadowland" } })).toEqual([
      BoardBlackFlowerMount,
    ]);
    expect(made({ scenarioId: "heart-of-shadow" })).toEqual([]);
  });

  it.each([
    ["the museum", { scenarioId: "escape-the-museum" }, BoardMuseumMount],
    ["Shadowland", { scenarioId: "heart-of-shadow", campaign: { campaignId: "shadowland" } }, BoardBlackFlowerMount],
    ["Mojo Mania", { scenarioId: "magog" }, BoardTitleCardMount],
    ["The Rise of Red Skull", { scenarioId: "taskmaster", campaign: { campaignId: "trors" } }, BoardCellDoorMount],
  ])("keeps %s's own scenery beside a borrowed Gauntlet", (_where, game, own) => {
    expect(made({ ...game, modularSetIds: ["infinity_gauntlet"] })).toEqual([BoardGauntletMount, own]);
  });

  it("gives other games none", () => {
    expect(sceneriesFor(scene, { scenarioId: "rhino" }, false)).toBeNull();
    expect(sceneriesFor(scene, { scenarioId: "rhino", campaign: {} }, false)).toBeNull();
    expect(sceneriesFor(scene, null, false)).toBeNull();
  });
});
