import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { CardLift, cardSlot, ownArt } from "./card-lift.js";

function part(visible = true, type = "Image") {
  const self = {
    type,
    scene: {} as object | undefined,
    visible,
    setVisible: (on: boolean) => void (self.visible = on),
  };
  return self;
}
const parts = (...all: ReturnType<typeof part>[]) => all as unknown as Phaser.GameObjects.GameObject[];

describe("a card taken off the table while its copy moves", () => {
  it("comes back only when the last motion holding it lets go", () => {
    const [card, bar] = [part(), part()];
    const one = new CardLift();
    const two = new CardLift();
    const first = cardSlot(one, () => parts(card, bar)).setVisible(true);
    const second = cardSlot(two, () => parts(card, bar)).setVisible(true);
    first.setVisible(false);
    expect([card.visible, bar.visible]).toEqual([false, false]);
    second.setVisible(false);
    expect([card.visible, bar.visible]).toEqual([true, true]);
  });

  it("leaves hidden what was hidden for a reason of its own, and leaves a destroyed object alone", () => {
    const [own, gone] = [part(false), part()];
    const lift = new CardLift();
    lift.set({}, parts(own, gone), true);
    gone.scene = undefined;
    lift.clear();
    expect([own.visible, gone.visible]).toEqual([false, false]);
  });

  it("records what was drawn for a card, never the zone that is pressed", () => {
    const frame = { cardArt: new Map<InstanceId, readonly Phaser.GameObjects.GameObject[]>() };
    const [ground, face, zone, plate] = [part(), part(), part(true, "Zone"), part()];
    const list = parts(ground, face, zone);
    const scene = { children: { list } } as unknown as Phaser.Scene;
    ownArt(frame, scene, "ally" as InstanceId, 1);
    list.push(...parts(plate));
    ownArt(frame, scene, "ally" as InstanceId, 3);
    expect(frame.cardArt.get("ally" as InstanceId)).toEqual([face, plate]);
  });
});

it("records what a box draws round its press zone, never the box that would take the zone with it", () => {
  const [face, zone, plate] = [part(), part(true, "Zone"), part()];
  const inner = Object.assign(part(true, "Container"), { list: [face, zone] });
  const box = Object.assign(part(true, "Container"), { list: [inner] });
  const whole = Object.assign(part(true, "Container"), { list: [plate] });
  const frame = { cardArt: new Map<InstanceId, readonly Phaser.GameObjects.GameObject[]>() };
  ownArt(frame, { children: { list: parts(box, whole) } } as unknown as Phaser.Scene, "ally" as InstanceId, 0);
  expect(frame.cardArt.get("ally" as InstanceId)).toEqual([face, whole]);
});
