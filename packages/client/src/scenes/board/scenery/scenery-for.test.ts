import type Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";
import { sceneryFor } from "./scenery-for.js";
import { BoardMuseumMount } from "./museum-mount.js";

// The mount draws with Phaser; only which game gets it is under test.
vi.mock("./museum-mount.js", () => ({ BoardMuseumMount: class {} }));

const scene = {} as Phaser.Scene;

describe("sceneryFor", () => {
  it.each(["infiltrate-the-museum", "escape-the-museum"])("gives %s the museum, one-off or campaign", (scenarioId) => {
    expect(sceneryFor(scene, { scenarioId }, false)).toBeInstanceOf(BoardMuseumMount);
    expect(sceneryFor(scene, { scenarioId, campaign: {} }, true)).toBeInstanceOf(BoardMuseumMount);
  });

  it("gives other games none", () => {
    expect(sceneryFor(scene, { scenarioId: "rhino" }, false)).toBeNull();
    expect(sceneryFor(scene, { scenarioId: "rhino", campaign: {} }, false)).toBeNull();
    expect(sceneryFor(scene, null, false)).toBeNull();
  });
});
