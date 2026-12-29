import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FAN_MS } from "../../../view/stack-fan.js";
import { nameForSlide } from "../slide-tag.js";
import { GroupMotion, looksOther, type Drawn } from "./group-motion.js";

vi.mock("../../../ui/idle-render.js", () => ({ markRenderDirty: () => {} }));

beforeEach(() => void vi.useFakeTimers({ toFake: ["performance"] }));
afterEach(() => void vi.useRealTimers());

const strip = { x: 0, y: 0, width: 60, height: 90 };
const whole = { x: 200, y: 10, width: 120, height: 180 };

function table() {
  const updates = new Set<() => void>();
  const events = {
    on: (name: string, run: () => void) => name === "update" && updates.add(run),
    once: () => {},
    off: (_name: string, run: () => void) => updates.delete(run),
  };
  const list: object[] = [];
  const children = {
    list,
    getIndex: (object: object) => list.indexOf(object),
    moveTo: (object: object, index: number) => list.splice(index, 0, ...list.splice(list.indexOf(object), 1)),
  };
  const scene = { events, children };
  const frame = (ms: number) => {
    vi.advanceTimersByTime(ms);
    for (const run of [...updates]) run();
  };
  /** Draws one card at `rect`, with the look it is losing over it once it is set moving. */
  const draw = (motion: GroupMotion, version: number, rect: typeof strip, folding: boolean) => {
    const middle = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    const box = { ...middle, scaleX: 1, scaleY: 1, angle: 0, visible: true, scene };
    const ghost = {
      scene,
      parentContainer: box,
      alpha: 1,
      scale: 1,
      setAlpha: (alpha: number) => (ghost.alpha = alpha),
      setScale: (scale: number) => (ghost.scale = scale),
    };
    nameForSlide(box, "card");
    motion.drawing();
    const drawn = { look: folding ? "strip" : "whole", rect, draw: () => {} };
    if (motion.looks("card", drawn, version, false)) motion.ghost("card", ghost as never);
    else ghost.alpha = 0;
    motion.put("card", { rect, angle: 0 }, box as never);
    motion.drawn(scene as never, version, () => rect, [], false);
    return { box, ghost };
  };
  return { draw, frame, scene };
}

it("starts a card where it lay, still looking as it did, and ends it in place with the old look gone", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, strip, false);
  const { box, ghost } = draw(motion, 1, whole, false);
  expect(box).toMatchObject({ x: 30, y: 45, scaleX: 0.5 });
  expect(ghost.alpha).toBe(1);
  // Drawn that much larger on the shrunk card, the old look starts at its own size.
  expect(box.scaleX * ghost.scale).toBeCloseTo(1);
  frame(FAN_MS / 3);
  expect(ghost.alpha).toBeGreaterThan(0);
  expect(ghost.alpha).toBeLessThan(1);
  frame(FAN_MS);
  expect(box).toMatchObject({ x: 260, y: 100, scaleX: 1 });
  expect(ghost.alpha).toBe(0);
});

it("keeps a card that folds under its neighbors solid until most of the way is gone", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, whole, false);
  const { box, ghost } = draw(motion, 1, strip, true);
  frame(FAN_MS / 3);
  expect(box.x).toBeLessThan(100);
  expect(ghost.alpha).toBe(1);
  frame(FAN_MS);
  expect(ghost.alpha).toBe(0);
});

it("goes on fading the old look when the table is drawn again on the way", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, strip, true);
  const first = draw(motion, 1, whole, false);
  frame(FAN_MS / 4);
  const again = draw(motion, 1, whole, false);
  expect(again.ghost).toMatchObject({ alpha: first.ghost.alpha, scale: first.ghost.scale });
  expect(again.box.x).toBeCloseTo(first.box.x);
  frame(FAN_MS);
  expect(again.ghost.alpha).toBe(0);
  expect(draw(motion, 1, whole, false).ghost.alpha).toBe(0);
});

it("sizes an old look that lies loose over its card by itself", () => {
  const { scene } = table();
  const motion = new GroupMotion();
  const draw = (version: number, rect: typeof strip) => {
    const made = () => {
      const object = { x: 0, y: 0, scaleX: 1, scaleY: 1, angle: 0, visible: true, scene, setAlpha: () => {} };
      return Object.assign(object, { setScale: (scale: number) => (object.scaleX = object.scaleY = scale) });
    };
    const [card, ghost] = [made(), made()];
    for (const object of [card, ghost]) nameForSlide(object, "scheme");
    scene.children.list.splice(0, Infinity, card, ghost);
    motion.drawing();
    if (motion.looks("scheme", { look: "tile", rect, draw: () => {} }, version, false))
      motion.ghost("scheme", ghost as never);
    motion.drawn(scene as never, version, () => rect, [], false);
    return { card, ghost };
  };
  draw(0, whole);
  const { card, ghost } = draw(1, strip);
  expect(card.scaleX).toBeCloseTo(2);
  expect(ghost.scaleX).toBeCloseTo(1);
});

it("turns a card back from as much of each look as it shows", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, strip, true);
  const out = draw(motion, 1, whole, false);
  frame(FAN_MS / 4);
  expect(out.ghost.alpha).toBeGreaterThan(0.5);
  expect(draw(motion, 2, strip, true).ghost.alpha).toBeCloseTo(1 - out.ghost.alpha);
});

it("gives no old look to a card the table did not show just before", () => {
  const { scene } = table();
  const motion = new GroupMotion();
  const draw = (version: number, key: string, look: string) => {
    motion.drawing();
    const was = motion.looks(key, { look, rect: strip, draw: () => {} }, version, false);
    motion.put(key, { rect: strip, angle: 0 }, null);
    motion.drawn(scene as never, version, () => undefined, [], false);
    return was;
  };
  draw(0, "hers", "whole");
  draw(1, "his", "whole");
  expect(draw(2, "hers", "strip")).toBeNull();
});

it("never swells the old look of a tile that turns from tall to wide", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, { x: 0, y: 0, width: 60, height: 80 }, false);
  const { box, ghost } = draw(motion, 1, { x: 0, y: 0, width: 150, height: 32 }, false);
  expect(box.scaleX * ghost.scale).toBeCloseTo(1);
  for (let ms = 0; ms < FAN_MS; ms += 40) {
    frame(40);
    expect(box.scaleX * ghost.scale).toBeLessThanOrEqual(1);
  }
  expect(box.scaleX * ghost.scale).toBeCloseTo(0.4);
});

it("fades only a card that looks different: another look, or the same one laid out for another size", () => {
  const drawn = (look: string, rect: typeof strip): Drawn => ({ look, rect, draw: () => {} });
  expect(looksOther(drawn("whole", whole), drawn("whole", { ...whole, x: 0, width: 116 }))).toBe(false);
  expect(looksOther(drawn("strip", whole), drawn("whole", whole))).toBe(true);
  expect(looksOther(drawn("whole", whole), drawn("whole", strip))).toBe(true);
  expect(looksOther(drawn("whole", strip), drawn("whole", whole))).toBe(true);
});

it("draws the group that comes out over the cards that make way for it, and under what lies on the table", () => {
  const { scene } = table();
  const motion = new GroupMotion();
  const card = (name: string) => ({ name, x: 0, y: 0, scaleX: 1, scaleY: 1, angle: 0, visible: true, scene });
  const [first, second, inTheWay, panel] = ["first", "second", "in the way", "panel"].map(card);
  const draw = (version: number, y: number) => {
    scene.children.list.splice(0, Infinity, first!, second!, inTheWay!, panel!);
    motion.drawing();
    for (const made of [first!, second!, inTheWay!])
      motion.put(made.name, { rect: { ...strip, y }, angle: 0 }, made as never);
    motion.over([first, second] as never);
    motion.drawn(scene as never, version, () => undefined, [], false);
    return scene.children.list;
  };
  expect(draw(0, 0)).toEqual([first, second, inTheWay, panel]);
  expect(draw(1, 100)).toEqual([inTheWay, first, second, panel]);
});

it("knows a card's box as its own, and what holds one, and nothing else", () => {
  const { draw } = table();
  const motion = new GroupMotion();
  const { box, ghost } = draw(motion, 0, strip, false);
  expect(motion.has(box)).toBe(true);
  expect(motion.has({ list: [{}, box] })).toBe(true);
  expect(motion.has({ list: [ghost] })).toBe(false);
  expect(motion.has({})).toBe(false);
});

it("puts the cards where they are going when told to finish, also in the next draw", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, strip, false);
  const { box } = draw(motion, 1, whole, false);
  frame(FAN_MS / 4);
  expect(box.x).not.toBe(260);
  motion.finish();
  expect(box).toMatchObject({ x: 260, y: 100, scaleX: 1 });
  expect(draw(motion, 1, whole, false).box).toMatchObject({ x: 260, y: 100, scaleX: 1 });
});
