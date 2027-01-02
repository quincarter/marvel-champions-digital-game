import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";

// The router runs without Phaser's runtime: a scene of plain emitters, whose hit test is what each press passes in.
vi.mock("phaser", () => ({
  default: {
    Input: {
      Events: {
        POINTER_DOWN: "pointerdown",
        POINTER_MOVE: "pointermove",
        POINTER_UP: "pointerup",
        POINTER_UP_OUTSIDE: "pointerupoutside",
      },
    },
    Scenes: { Events: { SHUTDOWN: "shutdown" } },
    GameObjects: { Events: { DESTROY: "destroy" } },
    Geom: { Rectangle: { Contains: () => true } },
  },
}));

import type Phaser from "phaser";
import { bindDragSurface, bindHoldTarget } from "./hold-target.js";
import { addPressShield } from "./press-shield.js";
import { onTap } from "./tap.js";

const RECT = { x: 0, y: 0, width: 100, height: 40 };

/** A scene whose objects draw in the order they are made, as Phaser's do. */
function fakeScene() {
  const input = Object.assign(new EventEmitter(), { _list: [] as unknown[], _pendingInsertion: [] as unknown[] });
  // A new object sits at the end of the list until `depthSort` puts it in its place, as one with a depth does.
  const drawn: { order: number }[] = [];
  let sorted = false;
  const zone = (order: number) => {
    const self = Object.assign(new EventEmitter(), {
      scene: null as unknown,
      order,
      active: true,
      parentContainer: null,
      input: { enabled: true },
      width: RECT.width,
      height: RECT.height,
      originX: 0,
      originY: 0,
      setOrigin: () => self,
      setInteractive: () => self,
      getWorldTransformMatrix: () => ({ tx: RECT.x, ty: RECT.y, scaleX: 1, scaleY: 1 }),
      getIndexList: () => [sorted ? self.order : drawn.indexOf(self)],
      getBounds: () => RECT,
    });
    drawn.push(self);
    self.scene = scene;
    return self;
  };
  const scene = {
    input,
    events: new EventEmitter(),
    add: { zone: () => zone(10) },
    sys: {
      displayList: { depthSort: () => void (sorted = true) },
      game: { scene: { getScenes: () => [scene] } },
    },
  } as Record<string, unknown>;
  const press = (over: unknown): void => {
    const pointer = { id: 1, x: 20, y: 20, downTime: 5, upTime: 60, wasTouch: false, event: null };
    // As Phaser does: the object hears its own press before the scene's listeners hear of it.
    const object = over as EventEmitter;
    object.emit("pointerdown", pointer);
    input.emit("pointerdown", pointer, [over]);
    object.emit("pointerup", pointer);
    input.emit("pointerup", pointer, [over]);
  };
  const button = (order: number) => {
    const made = zone(order);
    const tapped = vi.fn();
    onTap(made as unknown as Phaser.GameObjects.Zone, tapped);
    return tapped;
  };
  /**
   * A press with what a finger or the system does to it. `seen: false` is a press only the scene hears, as when the
   * zones were drawn again under the finger.
   */
  const gesture = (
    object: EventEmitter,
    { canceled = false, path = [] as number[], seen = true, touch = true } = {},
  ): void => {
    const pointer = { id: 1, x: 20, y: 20, downTime: 5, upTime: 60, wasTouch: touch, wasCanceled: false, button: 0 };
    if (seen) object.emit("pointerdown", { ...pointer, rightButtonDown: () => false });
    input.emit("pointerdown", pointer, [object]);
    for (const x of path) input.emit("pointermove", Object.assign(pointer, { x, isDown: true }));
    pointer.wasCanceled = canceled;
    if (seen) object.emit("pointerup", pointer);
    input.emit("pointerup", pointer, [object]);
  };
  return { scene: scene as unknown as Phaser.Scene, zone, button, press, gesture };
}

describe("a press in the event that draws a panel, when only its shield can be hit yet", () => {
  it("presses the button drawn over the shield, once", () => {
    const { scene, button, press } = fakeScene();
    const shield = addPressShield(scene, RECT);
    const tapped = button(20);
    press(shield);
    expect(tapped).toHaveBeenCalledTimes(1);
  });

  it("never reaches a control under the shield, wherever the unsorted list has it", () => {
    const { scene, button, press } = fakeScene();
    const shield = addPressShield(scene, RECT);
    const tapped = button(1);
    press(shield);
    expect(tapped).not.toHaveBeenCalled();
  });

  it("takes a shield whose own tap redraws the screen, and presses nothing drawn in its place", () => {
    const { scene, zone, button, press } = fakeScene();
    const shield = addPressShield(scene, RECT) as unknown as ReturnType<typeof zone>;
    let redrawn: ReturnType<typeof button> | null = null;
    onTap(shield as unknown as Phaser.GameObjects.Zone, () => {
      // As Phaser's `destroy` leaves it: no scene, no display list to take a place in.
      shield.emit("destroy");
      Object.assign(shield, { active: false, scene: undefined, getIndexList: () => shield.scene!.toString() });
      redrawn = button(20);
    });
    expect(() => press(shield)).not.toThrow();
    // The shield's own tap ran (this is the redraw), and the button it drew was not pressed by the same press.
    expect(redrawn).not.toBeNull();
    expect(redrawn!).not.toHaveBeenCalled();
  });

  it("still leaves the press to a zone of another kind on top, such as a scroll region's", () => {
    const { button, press, zone } = fakeScene();
    const tapped = button(20);
    press(zone(30));
    expect(tapped).not.toHaveBeenCalled();
  });
});

describe("a release that is no press", () => {
  const control = () => {
    const made = fakeScene();
    const zone = made.zone(20);
    const tapped = vi.fn();
    onTap(zone as unknown as Phaser.GameObjects.Zone, tapped);
    return { ...made, control: zone, tapped };
  };

  it("is a touch the system cancelled", () => {
    const { control: zone, tapped, gesture } = control();
    gesture(zone, { canceled: true });
    expect(tapped).not.toHaveBeenCalled();
    gesture(zone);
    expect(tapped).toHaveBeenCalledTimes(1);
  });

  it("is a finger that swiped out and came back", () => {
    const { control: zone, tapped, gesture } = control();
    gesture(zone, { path: [70, 20] });
    expect(tapped).not.toHaveBeenCalled();
  });

  it("is a cancelled touch on a card no zone saw go down", () => {
    const { scene, zone, gesture } = fakeScene();
    const card = zone(20);
    const tapped = vi.fn();
    bindHoldTarget(scene, card as unknown as Phaser.GameObjects.Zone, { onTap: tapped, key: "card" });
    gesture(card, { canceled: true, seen: false });
    expect(tapped).not.toHaveBeenCalled();
    gesture(card, { seen: false });
    expect(tapped).toHaveBeenCalledTimes(1);
  });
});

describe("a press that stops a gliding row", () => {
  it("does not also press a tap zone that shares the row's drag surface, such as the facedown cards' reveal", () => {
    const { scene, zone } = fakeScene();
    Object.assign(scene, { time: { now: 0 } });
    const input = scene.input as unknown as EventEmitter;
    const ground = zone(20);
    const revealed = vi.fn();
    onTap(ground as unknown as Phaser.GameObjects.Zone, revealed);
    let gliding = true;
    const onPress = (): boolean => {
      const stopped = gliding;
      gliding = false;
      return stopped;
    };
    bindDragSurface(
      scene,
      ground as unknown as Phaser.GameObjects.Zone,
      { onDrag() {}, onDragEnd() {}, onPress },
      true,
    );
    // One pointer object for the whole press, as Phaser keeps it.
    const tap = (downTime: number): void => {
      const pointer = { id: 1, x: 20, y: 20, downTime, upTime: downTime + 50, wasTouch: true, wasCanceled: false };
      Object.assign(pointer, { button: 0, isDown: true, rightButtonDown: () => false });
      ground.emit("pointerdown", pointer);
      input.emit("pointerdown", pointer, [ground]);
      Object.assign(pointer, { isDown: false });
      ground.emit("pointerup", pointer);
      input.emit("pointerup", pointer, [ground]);
    };
    tap(5);
    expect(revealed).not.toHaveBeenCalled();
    // Once the row is at rest, a tap turns the cards over.
    tap(500);
    expect(revealed).toHaveBeenCalledTimes(1);
  });
});
