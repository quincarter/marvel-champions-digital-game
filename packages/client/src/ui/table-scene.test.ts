import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { sceneZones, type TableSceneDraw } from "./table-scene.js";

const presses = vi.hoisted(() => new Map<string, () => void>());
vi.mock("phaser", () => ({ default: {} }));
vi.mock("./tap.js", () => ({
  onTap: (_zone: unknown, press: () => void, id: string) => void presses.set(id, press),
}));
vi.mock("./card-hover-preview.js", () => ({ noteHoverCardId: () => undefined }));
vi.mock("./campaign-chrome.js", () => ({ bangers: () => ({}) }));
vi.mock("./theme.js", () => ({ textStyle: () => ({}) }));

const zone = { setOrigin: () => zone, setInteractive: () => zone };
const scene = { add: { zone: () => zone } };
const rect = { x: 0, y: 0, width: 10, height: 14 };

describe("a card still facedown on a table scene", () => {
  it("takes no press of its own until its face is up", () => {
    const went: string[] = [];
    let up = false;
    const draw = {
      game: { instances: {}, cardPool: {} },
      view: rect,
      onPress: () => went.push("on"),
      onInspect: (id: InstanceId) => went.push(`read ${id}`),
    } as unknown as TableSceneDraw;
    sceneZones(scene as never, draw, "versus", [{ id: "card" as InstanceId, rect, ready: () => up }]);
    presses.get("versus:card")!();
    up = true;
    presses.get("versus:card")!();
    expect(went).toEqual(["on", "read card"]);
  });
});
