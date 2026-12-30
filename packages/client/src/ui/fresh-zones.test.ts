// @vitest-environment happy-dom
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type Phaser from "phaser";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { installFreshZones, type ManagerPrototype, type PluginPrototype } from "./fresh-zones.js";

/**
 * Phaser's own input classes, zones and display list, with no game around them: what this guards against is how those
 * work today (a queue emptied once a frame, an order read from the last frame), so a Phaser that changes it fails here.
 */
// Phaser tries out the canvas as it loads, except in a worker, and there is no canvas to draw on here.
vi.stubGlobal("importScripts", () => {});
const require = createRequire(import.meta.url);
const load = (path: string): unknown => require(join(dirname(require.resolve("phaser/package.json")), "src", path));
type ZoneLike = Phaser.GameObjects.Zone;
interface DisplayListLike {
  add(object: unknown): void;
  depthSort(): void;
  queueDepthSort(): void;
}
const InputManager = load("input/InputManager.js") as { prototype: ManagerPrototype };
const InputPlugin = load("input/InputPlugin.js") as {
  new (scene: unknown): PluginPrototype;
  prototype: PluginPrototype;
};
const DisplayList = load("gameobjects/DisplayList.js") as new (scene: unknown) => DisplayListLike;
const Zone = load("gameobjects/zone/Zone.js") as new (scene: unknown, ...rect: number[]) => ZoneLike;
const Container = load("gameobjects/container/Container.js") as new (
  scene: unknown,
  x: number,
  y: number,
  children: unknown[],
) => ZoneLike;
const Matrix = load("gameobjects/components/TransformMatrix.js") as new () => unknown;
const Emitter = load("events/EventEmitter.js") as new () => object;
const { MOUSE_DOWN, MOUSE_UP } = load("input/const.js") as { MOUSE_DOWN: number; MOUSE_UP: number };

/** A game with one scene, its camera and one mouse at (20, 20). `frame` is what Phaser does between two events. */
function table() {
  const renderList: unknown[] = [];
  const camera = {
    id: 1,
    scrollX: 0,
    scrollY: 0,
    renderList,
    getWorldPoint: (x: number, y: number, out: { x: number; y: number }) => Object.assign(out, { x, y }),
  };
  const pointer = { id: 0, x: 20, y: 20, primaryDown: true, upElement: "canvas", camera: null };
  const sys: Record<string, unknown> = {};
  const scene = { sys };
  const manager = Object.assign(Object.create(InputManager.prototype) as ManagerPrototype, {
    enabled: true,
    pointers: [pointer],
    globalTopOnly: true,
    canvas: { style: {} },
    defaultCursor: "",
    game: { canvas: "canvas", scene: { getScenes: () => [scene] } },
    _tempHitTest: [],
    _tempPoint: { x: 0, y: 0 },
    _tempMatrix: new Matrix(),
    _tempMatrix2: new Matrix(),
  });
  Object.assign(sys, { events: new Emitter(), settings: {}, game: { input: manager }, canInput: () => true });
  const list = new DisplayList(scene);
  const input = Object.assign(new InputPlugin(scene), {
    displayList: list,
    cameras: { getCamerasBelowPointer: () => [camera] },
  });
  Object.assign(sys, {
    input,
    displayList: list,
    queueDepthSort: () => list.queueDepthSort(),
    depthSort: () => list.depthSort(),
  });

  const heard: string[] = [];
  const zone = (name: string, on?: (event: string) => void): ZoneLike => {
    const made = new Zone(scene, 0, 0, 100, 100).setOrigin(0, 0).setInteractive();
    for (const event of ["pointerdown", "pointerup", "pointerover", "pointerout"])
      made.on(event, () => {
        heard.push(`${name} ${event.slice(7)}`);
        on?.(event);
      });
    return made;
  };
  const add = (object: ZoneLike): ZoneLike => {
    list.add(object);
    return object;
  };
  const send = (type: number) => manager.updateInputPlugins(type, [pointer as unknown as Phaser.Input.Pointer]);
  return {
    heard,
    zone,
    draw: (name: string, on?: (event: string) => void) => add(zone(name, on)),
    inContainer: (...children: ZoneLike[]) => add(new Container(scene, 0, 0, children)),
    down: () => send(MOUSE_DOWN),
    up: () => send(MOUSE_UP),
    /** The queues are emptied; `drawn` is what the camera drew, when it drew. */
    frame: (...drawn: unknown[]) => {
      input.preUpdate();
      if (drawn.length) renderList.splice(0, Infinity, ...drawn);
    },
  };
}

it("Phaser alone loses a press before the next frame, and gives it to the lower zone before the next drawn one", () => {
  const lost = table();
  lost.draw("card");
  lost.down();
  expect(lost.heard).toEqual([]);

  const under = table();
  under.draw("ground");
  under.draw("card");
  under.frame();
  under.down();
  expect(under.heard[0]).toBe("ground down");
});

describe("with fresh zones", () => {
  beforeAll(() => installFreshZones(InputManager.prototype, InputPlugin.prototype));

  it("a press in the redraw's own moment reaches the topmost of what was just drawn, once", () => {
    const { draw, down, up, heard } = table();
    draw("ground");
    draw("card");
    down();
    up();
    expect(heard).toEqual(["card down", "card over", "card up"]);
  });

  it("the topmost is the one drawn last: by depth, and through containers", () => {
    const byDepth = table();
    byDepth.draw("ground");
    byDepth.draw("raised").setDepth(5);
    byDepth.draw("later");
    byDepth.down();
    expect(byDepth.heard[0]).toBe("raised down");

    const nested = table();
    nested.inContainer(nested.zone("strip"), nested.zone("front"));
    nested.down();
    expect(nested.heard[0]).toBe("front down");
    nested.inContainer(nested.zone("banner"));
    nested.up();
    expect(nested.heard).toContain("banner up");
  });

  it("a new zone is ordered against one that was already on screen", () => {
    const over = table();
    over.frame(over.draw("ground"));
    over.draw("card");
    over.down();
    expect(over.heard[0]).toBe("card down");

    const under = table();
    under.frame(under.draw("overlay").setDepth(9));
    under.draw("card");
    under.down();
    expect(under.heard[0]).toBe("overlay down");
  });

  it("a zone that was destroyed hears nothing more, and the one drawn in its place hears the release", () => {
    const { draw, frame, down, up, heard } = table();
    const old = draw("old");
    frame(old);
    down();
    old.destroy();
    draw("new");
    up();
    expect(heard).toEqual(["old down", "old over", "new up", "new over"]);
  });

  it("the event that draws a control does not reach it", () => {
    const { draw, down, heard } = table();
    const first = draw("first", (event) => {
      if (event !== "pointerdown") return;
      first.destroy();
      draw("second");
    });
    down();
    expect(heard).toEqual(["first down"]);
  });

  it("zones that are all on screen keep the order the camera drew them in", () => {
    const { draw, frame, down, heard } = table();
    const one = draw("one");
    const two = draw("two");
    frame(two, one);
    down();
    expect(heard[0]).toBe("one down");
  });
});
