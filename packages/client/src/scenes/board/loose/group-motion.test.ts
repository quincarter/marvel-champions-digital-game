import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Rect } from "../../../view/layout.js";
import { FAN_MS } from "../../../view/stack-fan.js";
import { nameForSlide } from "../slide-tag.js";
import { tagCard, tagGlow, tagPicture, tagPlate, tagStamp } from "./card-parts.js";
import { GroupMotion, looksOther, type Drawn } from "./group-motion.js";

vi.mock("../../../ui/card-frame.js", () => ({ fillCardShape: (g: Made) => g }));
vi.mock("../../../ui/idle-render.js", () => ({ markRenderDirty: () => {} }));

beforeEach(() => void vi.useFakeTimers({ toFake: ["performance"] }));
afterEach(() => void vi.useRealTimers());

const strip: Rect = { x: 300, y: 0, width: 60, height: 180 };
const whole: Rect = { x: 200, y: 0, width: 120, height: 180 };
/** The scan behind a strip is twice the size of the whole card: its art fills the height. */
const SCAN = { width: 120, height: 180 };

/** As much of a Phaser object as a card's motion touches. */
class Made {
  x = 0;
  y = 0;
  scaleX = 1;
  scaleY = 1;
  rotation = 0;
  angle = 0;
  alpha = 1;
  visible = true;
  scene: object | undefined = {};
  crop: readonly number[] = [];
  list?: Made[];
  texture = { key: "card" };
  width: number = SCAN.width;
  height: number = SCAN.height;
  constructor(readonly type: string) {}
  set(values: Partial<Made>): this {
    return Object.assign(this, values);
  }
  setOrigin = (): this => this;
  setAlpha = (alpha: number): this => this.set({ alpha });
  setScale = (scale: number): this => this.set({ scaleX: scale, scaleY: scale });
  setPosition = (x: number, y: number): this => this.set({ x, y });
  setRotation = (rotation: number): this => this.set({ rotation });
  setAngle = (angle: number): this => this.set({ angle });
  setVisible = (visible: boolean): this => this.set({ visible });
  setCrop = (...crop: number[]): this => this.set({ crop });
  clear = (): this => this;
  /** How strong what it is filled with is. */
  fill = 0;
  fillStyle = (_color: number, fill: number): this => this.set({ fill });
  /** As Phaser has it: one that is in the container already keeps its place. */
  add = (made: Made): this => {
    if (!this.list!.includes(made)) this.list!.push(made);
    return this;
  };
  moveAbove = (made: Made, other: Made): this => {
    const rest = this.list!.filter((each) => each !== made);
    rest.splice(rest.indexOf(other) + 1, 0, made);
    return this.set({ list: rest });
  };
  sendToBack = (made: Made): this => this.set({ list: [made, ...this.list!.filter((each) => each !== made)] });
  destroy = (): void => void (this.scene = undefined);
}

function table() {
  const updates = new Set<() => void>();
  const list: Made[] = [];
  const scene = {
    events: {
      on: (name: string, run: () => void) => name === "update" && updates.add(run),
      once: () => {},
      off: (_name: string, run: () => void) => updates.delete(run),
    },
    children: {
      list,
      getIndex: (object: Made) => list.indexOf(object),
      moveTo: (object: Made, index: number) => list.splice(index, 0, ...list.splice(list.indexOf(object), 1)),
    },
    add: {
      image: (_x: number, _y: number, key: string) => new Made("Image").set({ texture: { key } }),
      graphics: () => new Made("Graphics"),
      container: (x: number, y: number, held: Made[]) => {
        const made = new Made("Container").set({ x, y, list: held });
        list.push(made);
        return made;
      },
    },
  };
  const frame = (ms: number) => {
    vi.advanceTimersByTime(ms);
    for (const run of [...updates]) run();
  };
  /** What else is drawn on a card, and what becomes of its own drawing (a card with no scan, a sharper one). */
  let extra: (look: string, window: Rect, image: Made) => Made[] = () => [];
  const withExtra = (made: typeof extra): void => void (extra = made);
  /** A card's drawing: its scan, cut to the art on a strip, its health along the foot, and a word of this look alone. */
  const paint = (look: string, window: Rect) => {
    const scale = look === "strip" ? 2 : window.width / SCAN.width;
    const image = new Made("Image").set({ x: look === "strip" ? window.x - 90 : window.x, y: window.y });
    image.setScale(scale);
    tagPicture(image, { window, parts: [] });
    const bar = new Made("Graphics");
    tagPlate([bar], "bar", { ...window, y: window.y + window.height - 20, height: 20 });
    const word = new Made("Text").set({ x: window.x + 10, y: window.y + 30 });
    return { image, bar, word, extra: extra(look, window, image) };
  };
  const all = ({ image, bar, word, extra: more }: ReturnType<typeof paint>): Made[] => [image, bar, word, ...more];
  /** Draws one card, as the table does it, and its old look with it while it loses that. */
  const draw = (
    motion: GroupMotion,
    version: number,
    look: string,
    window: Rect,
    /** Puts the card's drawing in a container of its own, as an exhausted or a shaken card lies. */
    held?: (drawn: Made[]) => Made,
  ) => {
    motion.drawing();
    const middle = { x: window.x + window.width / 2, y: window.y + window.height / 2 };
    const now = paint(look, window);
    const card = new Made("Container").set({
      x: -middle.x,
      y: -middle.y,
      list: held ? [held(all(now))] : all(now),
    });
    const box = new Made("Container").set({ ...middle, list: [card] });
    const was = motion.looks("card", { look, cut: look === "strip", rect: window, draw: () => {} }, version, false);
    const old = was && paint(was.look, was.rect);
    const ghost = old && new Made("Container").set({ list: all(old) });
    if (ghost) {
      card.add(ghost);
      motion.ghost("card", ghost as never);
    }
    motion.put("card", { rect: window, angle: 0 }, { box, card } as never);
    motion.drawn(scene as never, version, () => undefined, [], false);
    /** The picture on the move: its window on the table, and its scan's size. */
    const lens = () => {
      const held = card.list!.find(
        (made) =>
          made.type === "Container" &&
          made.list?.some(({ type }) => type === "Image" && made.list![1]!.crop.length > 0),
      );
      if (!held) return null;
      const image = held.list![1]!;
      const [x, y, width, height] = image.crop as [number, number, number, number];
      const scale = image.scaleX;
      return {
        x: held.x + image.x + x * scale,
        y: held.y + image.y + y * scale,
        width: width * scale,
        height: height * scale,
        scale,
      };
    };
    /** What the card moves as: its ground, its picture where it has one, and what lies over that. */
    const moving = () =>
      card.list!.find((made) => made !== ghost && made.type === "Container" && made.list![0]?.type === "Graphics");
    return { box, card, ghost, lens, old, moving, ...now };
  };
  return { draw, frame, scene, list, withExtra };
}

it("zooms a tapped strip's own picture out into the whole card, and ends in the card as drawn", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const { lens, image, box, card } = draw(motion, 1, "whole", whole);
  // It starts as the strip it was: same place, same cut of the art, and the finished card not seen yet.
  expect(lens()).toMatchObject({ ...strip, scale: 2 });
  expect(image.alpha).toBe(0);
  let { scale, width } = lens()!;
  for (let ms = 0; ms < FAN_MS - 60; ms += 60) {
    frame(60);
    const at = lens()!;
    expect(at.scale).toBeLessThan(scale);
    expect(at.width).toBeGreaterThan(width);
    ({ scale, width } = at);
  }
  frame(FAN_MS);
  expect(image.alpha).toBe(1);
  expect(box).toMatchObject({ x: 260, y: 90 });
  expect(card).toMatchObject({ x: -260, y: -90 });
});

it("keeps the numbers of the new look over the words and the shade of the old one", () => {
  const { draw } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const { card, ghost, bar } = draw(motion, 1, "whole", whole);
  expect(card.list!.indexOf(ghost!)).toBe(1);
  expect(card.list!.indexOf(bar)).toBeGreaterThan(1);
});

it("slides the health along the card's foot and never fades it", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const { bar } = draw(motion, 1, "whole", whole);
  expect(bar).toMatchObject({ alpha: 1, scaleX: 0.5 });
  frame(FAN_MS / 4);
  expect(bar.alpha).toBe(1);
  expect(bar.scaleX).toBeGreaterThan(0.5);
  frame(FAN_MS);
  expect(bar).toMatchObject({ x: 0, y: 0, scaleX: 1, scaleY: 1 });
});

it("leaves a hit's flash and a counting number as their own tweens left them", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const { bar, word } = draw(motion, 1, "whole", whole);
  frame(FAN_MS / 3);
  word.alpha = 0;
  bar.set({ scaleX: 0.9, scaleY: 0.9 });
  frame(FAN_MS / 3);
  frame(FAN_MS);
  expect(word.alpha).toBe(0);
  expect(bar).toMatchObject({ scaleX: 0.9, scaleY: 0.9 });
});

it("goes on to a place that changes on the way, and never covers the card with its old look", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  draw(motion, 1, "whole", whole);
  frame(FAN_MS / 4);
  const { box, lens, old } = draw(motion, 1, "whole", { ...whole, x: 190 });
  expect(lens()).not.toBeNull();
  expect(old!.image.alpha).toBe(0);
  frame(FAN_MS);
  expect(box.x).toBe(250);
});

it("turns the moving picture with a card that exhausts meanwhile, and sets off tilted the next time", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const pivot = new Made("Container").set({ x: 260, y: 90 });
  const held = (list: Made[]): Made => pivot.set({ list: [new Made("Container").set({ x: -260, y: -90, list })] });
  const { card } = draw(motion, 1, "whole", whole, held);
  const moving = () => card.list!.find((made) => made.list?.some(({ crop }) => crop.length > 0))!;
  expect(moving().rotation).toBe(0);
  pivot.rotation = 0.2;
  frame(FAN_MS / 2);
  expect(moving().rotation).toBeCloseTo(0.2);
  frame(FAN_MS);
  const next = draw(motion, 2, "strip", strip);
  const lens = next.card.list!.find((made) => made.list?.some(({ crop }) => crop.length > 0))!;
  expect(lens.rotation).toBeCloseTo(0.2);
});

it("shakes the moving picture with its card, at the size that holds it, and sets off from there", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const nudge = new Made("Container");
  const held = (list: Made[]): Made => nudge.set({ list });
  const { card, lens } = draw(motion, 1, "whole", whole, held);
  const moving = card.list!.find((made) => made.list?.some(({ crop }) => crop.length > 0))!;
  frame(FAN_MS / 2);
  const rest = moving.x;
  nudge.x = 8;
  frame(0);
  expect(moving.x).toBeCloseTo(rest + 8);
  nudge.set({ x: 0, scaleX: 0.95 });
  frame(0);
  expect(moving.scaleX).toBeCloseTo(0.95);
  expect(lens()).not.toBeNull();
  nudge.set({ x: 8, scaleX: 1 });
  frame(FAN_MS);
  // Its strip starts where the shaken card is, 8 to the right of its place.
  const next = draw(motion, 2, "strip", strip);
  expect(next.lens()!.x).toBeCloseTo(whole.x + 8);
});

it("lets the old picture go on and fade, ground and all, where the new look has none", () => {
  const { draw, scene, frame } = table();
  const motion = new GroupMotion();
  const ground = new Made("Graphics");
  motion.drawing();
  draw(motion, 0, "strip", strip);
  motion.drawing();
  const was = motion.looks("card", { look: "whole", cut: false, rect: whole, draw: () => {} }, 1, false)!;
  const image = new Made("Image").set({ x: was.rect.x, y: was.rect.y });
  tagPicture(image, { window: was.rect, parts: [ground] as never });
  const ghost = new Made("Container").set({ list: [ground, image] });
  const card = new Made("Container").set({ x: -260, y: -90, list: [new Made("Text"), ghost] });
  motion.ghost("card", ghost as never);
  motion.put("card", { rect: whole, angle: 0 }, {
    box: new Made("Container").set({ x: 260, y: 90, list: [card] }),
    card,
  } as never);
  motion.drawn(scene as never, 1, () => undefined, [], false);
  // The moving picture stands for both, as solid as they were.
  expect([ground.alpha, image.alpha]).toEqual([0, 0]);
  const moving = card.list!.find((made) => made.list?.some(({ crop }) => crop.length > 0))!;
  expect(moving.alpha).toBe(1);
  frame(FAN_MS / 4);
  expect(moving.alpha).toBeGreaterThan(0);
  expect(moving.alpha).toBeLessThan(1);
  frame(FAN_MS);
  expect(moving.scene).toBeUndefined();
});

it("lets the words of the old look go before those of the new one come", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const { word, old } = draw(motion, 1, "whole", whole);
  expect(old!.word.alpha).toBe(1);
  expect(word.alpha).toBeCloseTo(0);
  for (let ms = 0; ms < FAN_MS; ms += 20) {
    frame(20);
    expect(Math.min(old!.word.alpha, word.alpha)).toBeLessThan(0.1);
  }
  expect(word).toMatchObject({ alpha: 1, x: 210, y: 30 });
});

it("goes on from where it is when the table is drawn again on the way", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const first = draw(motion, 1, "whole", whole);
  frame(FAN_MS / 4);
  const again = draw(motion, 1, "whole", whole);
  expect(again.lens()).toEqual(first.lens());
  frame(FAN_MS);
  expect(again.image.alpha).toBe(1);
});

it("turns back from the picture it shows by then, as a swipe back and forth makes it", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const out = draw(motion, 1, "whole", whole);
  frame(FAN_MS / 6);
  const here = out.lens()!;
  const back = draw(motion, 2, "strip", strip).lens()!;
  for (const key of ["x", "width", "scale"] as const) expect(back[key]).toBeCloseTo(here[key]);
});

it("only moves a card that stays the same strip", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const { box, lens, image } = draw(motion, 1, "strip", { ...strip, x: 100 });
  expect(lens()).toBeNull();
  expect(image.alpha).toBe(1);
  expect(box.x).toBe(330);
  frame(FAN_MS);
  expect(box.x).toBe(130);
});

it("gives no old look to a card the table did not show just before", () => {
  const { scene } = table();
  const motion = new GroupMotion();
  const draw = (version: number, key: string, look: string) => {
    motion.drawing();
    const was = motion.looks(key, { look, cut: look === "strip", rect: strip, draw: () => {} }, version, false);
    motion.put(key, { rect: strip, angle: 0 }, null);
    motion.drawn(scene as never, version, () => undefined, [], false);
    return was;
  };
  draw(0, "hers", "whole");
  draw(1, "his", "whole");
  expect(draw(2, "hers", "strip")).toBeNull();
});

it("loses a look only to another one, or to the same one laid out for another size", () => {
  const drawn = (look: string, rect: Rect): Drawn => ({ look, cut: look !== "whole", rect, draw: () => {} });
  expect(looksOther(drawn("whole", whole), drawn("whole", { ...whole, x: 0, width: 116 }))).toBe(false);
  expect(looksOther(drawn("strip", whole), drawn("whole", whole))).toBe(true);
  expect(looksOther(drawn("whole", whole), drawn("whole", strip))).toBe(true);
});

it("draws the group that comes out over the cards that make way for it, and under what lies on the table", () => {
  const { scene, list } = table();
  const motion = new GroupMotion();
  const names = ["first", "second", "in the way", "panel"];
  const [first, second, inTheWay, panel] = names.map(() => new Made("Graphics"));
  const draw = (version: number, y: number) => {
    list.splice(0, Infinity, first!, second!, inTheWay!, panel!);
    motion.drawing();
    [first!, second!, inTheWay!].forEach((made, index) =>
      motion.put(names[index]!, { rect: { ...strip, y }, angle: 0 }, made as never),
    );
    motion.over([first, second] as never);
    motion.drawn(scene as never, version, () => undefined, [], false);
    return [...list];
  };
  expect(draw(0, 0)).toEqual([first, second, inTheWay, panel]);
  const after = draw(1, 100);
  expect(after.map((made) => [first, second, inTheWay, panel].indexOf(made))).toEqual([2, 0, 1, 3]);
});

it("moves a card lying loose on the table by its picture too", () => {
  const { scene, list } = table();
  const motion = new GroupMotion();
  const draw = (version: number, rect: Rect) => {
    const image = new Made("Image").set({ x: rect.x, y: rect.y }).setScale(rect.width / SCAN.width);
    tagPicture(image, { window: rect, parts: [] });
    nameForSlide(image, "scheme");
    list.splice(0, Infinity, image);
    motion.drawing();
    motion.looks("scheme", { look: "whole", cut: false, rect, draw: () => {} }, version, false);
    motion.drawn(scene as never, version, () => rect, [], false);
    return image;
  };
  draw(0, whole);
  const image = draw(1, { x: 0, y: 0, width: 110, height: 165 });
  expect(image.alpha).toBe(0);
  motion.finish();
  expect(image.alpha).toBe(1);
});

it("lays a loose card's picture under its old words, and those under its new ones", () => {
  const { scene, list } = table();
  const motion = new GroupMotion();
  const under = new Made("Graphics");
  const draw = (version: number, look: string, rect: Rect) => {
    const made = (): Made => {
      const image = new Made("Image").set({ x: rect.x, y: rect.y }).setScale(rect.width / SCAN.width);
      tagPicture(image, { window: rect, parts: [] });
      return image;
    };
    const image = made();
    nameForSlide(image, "scheme");
    list.splice(0, Infinity, under, image);
    motion.drawing();
    const ghost = motion.looks("scheme", { look, cut: look !== "whole", rect, draw: () => {} }, version, false)
      ? new Made("Container").set({ list: [made()] })
      : null;
    if (ghost) {
      list.push(ghost);
      motion.ghost("scheme", ghost as never);
    }
    motion.drawn(scene as never, version, () => rect, [], false);
    return { image, ghost };
  };
  draw(0, "whole", whole);
  const { image, ghost } = draw(1, "tile", { x: 0, y: 0, width: 60, height: 90 });
  expect(list.indexOf(ghost!)).toBe(2);
  expect(list.indexOf(image)).toBe(3);
  expect(list[1]!.list!.some(({ crop }) => crop.length > 0)).toBe(true);
});

it("leaves what lies behind a loose card behind its moving picture, and drops what lay behind its old one", () => {
  const { scene, list } = table();
  const motion = new GroupMotion();
  const draw = (version: number, rect: Rect) => {
    const made = () => {
      const edge = new Made("Graphics");
      const image = new Made("Image").set({ x: rect.x, y: rect.y }).setScale(rect.width / SCAN.width);
      tagPicture(image, { window: rect, parts: [] });
      return [edge, image] as const;
    };
    const [edge, image] = made();
    for (const each of [edge, image]) nameForSlide(each, "villain");
    list.splice(0, Infinity, edge, image);
    motion.drawing();
    const old = motion.looks("villain", { look: "whole", cut: false, rect, draw: () => {} }, version, false)
      ? made()
      : null;
    if (old) {
      const ghost = new Made("Container").set({ list: [...old] });
      list.push(ghost);
      motion.ghost("villain", ghost as never);
    }
    motion.drawn(scene as never, version, () => rect, [], false);
    return { edge, image, old };
  };
  draw(0, whole);
  const { edge, image, old } = draw(1, { x: 0, y: 0, width: 60, height: 90 });
  const lens = list.findIndex((made) => made.list?.some(({ crop }) => crop.length > 0));
  expect(lens).toBeGreaterThan(list.indexOf(edge));
  expect(lens).toBeLessThan(list.indexOf(image));
  expect(old![0].alpha).toBeCloseTo(0);
});

it("knows a card's box as its own, and what holds one, and nothing else", () => {
  const { draw } = table();
  const motion = new GroupMotion();
  const { box } = draw(motion, 0, "strip", strip);
  expect(motion.has(box)).toBe(true);
  expect(motion.has({ list: [{}, box] })).toBe(true);
  expect(motion.has({})).toBe(false);
});

it("puts the cards where they are going when told to finish, also in the next draw", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const { box, image } = draw(motion, 1, "whole", whole);
  frame(FAN_MS / 4);
  motion.finish();
  expect(box).toMatchObject({ x: 260, y: 90 });
  expect(image.alpha).toBe(1);
  expect(draw(motion, 1, "whole", whole).box).toMatchObject({ x: 260, y: 90 });
});

/** Takes a drawn card's scan off it: only the ground it lay on is left. */
const unscanned = (window: Rect, image: Made): void => {
  tagCard(null, window, () => {}, Object.assign(image, { type: "Graphics" }) as never);
};

it("keeps a card without a picture solid all the way, and only lets its words fade", () => {
  const { draw, frame, withExtra } = table();
  withExtra((_look, window, image) => (unscanned(window, image), []));
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const { moving, image } = draw(motion, 1, "whole", whole);
  for (let ms = 0; ms < FAN_MS - 20; ms += 20) {
    expect(moving()!.list![0]!.alpha).toBe(1);
    frame(20);
  }
  frame(FAN_MS);
  expect(image.alpha).toBe(1);
});

it("lets the picture come up on a card whose old look showed it only as a part (a scheme tile with its small card)", () => {
  const { draw, frame, withExtra } = table();
  withExtra((look, window, image) => (look === "strip" && unscanned(window, image), []));
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const { moving } = draw(motion, 1, "whole", whole);
  const scan = () => moving()!.list!.find(({ type }) => type === "Image")!.alpha;
  expect(scan()).toBe(0);
  frame(FAN_MS / 10);
  expect(scan()).toBeGreaterThan(0);
  expect(scan()).toBeLessThan(1);
  frame(FAN_MS * 0.8);
  expect(scan()).toBe(1);
});

it("lays a hit's flash over what shows of the card, as bright as its own tween has it", () => {
  const { draw, frame, withExtra } = table();
  withExtra(() => {
    const flash = new Made("Graphics").set({ alpha: 0.9 });
    tagGlow(flash);
    return [flash];
  });
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const { extra, old } = draw(motion, 1, "whole", whole);
  expect(extra[0]!.alpha).toBeCloseTo(0.9);
  // As narrow as the strip it still is, and not twice as bright for being drawn on both looks.
  expect(extra[0]!.scaleX).toBeCloseTo(strip.width / whole.width);
  expect(old!.extra[0]!.alpha).toBeLessThan(0.01);
  extra[0]!.alpha = 0.4;
  frame(FAN_MS / 4);
  expect(extra[0]!.alpha).toBeCloseTo(0.4);
});

it("moves a plate that is being stamped on with its card, its stamp going on inside", () => {
  const { draw, frame, withExtra } = table();
  withExtra((_look, window) => {
    const at = { x: window.x + 5, y: 5, width: 20, height: 10 };
    const words = new Made("Text");
    tagPlate([words], "tough", at);
    const popping = new Made("Container").set({ x: at.x + 10, y: at.y + 5, scaleX: 1.6, scaleY: 1.6, list: [words] });
    const box = new Made("Container").set({ list: [popping] });
    tagStamp(box, [words]);
    return [box];
  });
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const { extra } = draw(motion, 1, "whole", whole);
  // From its place on the strip, not from wherever its stamp would throw it.
  const [popping] = extra[0]!.list!;
  const middle = () => extra[0]!.x + popping!.x;
  expect(middle()).toBeCloseTo(strip.x + 15);
  let last = middle();
  for (let ms = 0; ms < FAN_MS; ms += 40) {
    popping!.y -= 2;
    frame(40);
    expect(middle()).toBeLessThanOrEqual(last);
    expect(extra[0]!.y).toBeCloseTo(0);
    last = middle();
  }
  frame(FAN_MS);
  expect(middle()).toBeCloseTo(whole.x + 15);
});

it("takes the moving picture off the table with the card it is of, also by the box that card lies in", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const nudge = new Made("Container");
  const { moving } = draw(motion, 1, "whole", whole, (list) => nudge.set({ list }));
  expect(moving()!.visible).toBe(true);
  nudge.visible = false;
  frame(20);
  expect(moving()!.visible).toBe(false);
});

it("goes on losing its old words when another card sets off in the same draw", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  draw(motion, 1, "whole", whole);
  frame(FAN_MS / 10);
  // This card is asked for its look before the other one comes forward, which raises the version.
  const looks = motion.looks.bind(motion);
  motion.looks = (key, now, _version, still) => looks(key, now, 1, still);
  const before = draw(motion, 1, "whole", whole).old!.word.alpha;
  expect(before).toBeLessThan(0.9);
  const { old, word } = draw(motion, 2, "whole", whole);
  expect(old!.word.alpha).toBeCloseTo(before);
  expect(word.alpha).toBeLessThan(0.1);
});

it("zooms the sharper of a card's two copies, and never another card's", () => {
  for (const [key, used] of [
    ["card#full", "card#full"],
    ["other#full", "card"],
  ]) {
    const { draw, withExtra } = table();
    withExtra((look, _window, image) => {
      if (look === "strip") image.set({ texture: { key: key! }, width: 240, height: 360 }).setScale(1);
      return [];
    });
    const motion = new GroupMotion();
    draw(motion, 0, "strip", strip);
    const { moving } = draw(motion, 1, "whole", whole);
    expect(moving()!.list!.find(({ type }) => type === "Image")!.texture.key).toBe(used);
  }
});

it("stretches the health and a flash along a leaning card's own sides, over the picture", () => {
  const { draw, frame, withExtra } = table();
  withExtra(() => {
    const flash = new Made("Graphics");
    tagGlow(flash);
    return [flash];
  });
  const motion = new GroupMotion();
  const lean = 0.11;
  const middleOf = (at: Rect) => ({ x: at.x + at.width / 2, y: at.y + at.height / 2 });
  const leaning = (at: Rect) => (list: Made[]) => {
    const { x, y } = middleOf(at);
    return new Made("Container").set({
      x,
      y,
      rotation: lean,
      list: [new Made("Container").set({ x: -x, y: -y, list })],
    });
  };
  // Painted far from their own origin, as the table draws them.
  const far = (at: Rect): Rect => ({ ...at, y: 700 });
  draw(motion, 0, "strip", far(strip), leaning(far(strip)));
  const { extra, moving } = draw(motion, 1, "whole", far(whole), leaning(far(whole)));
  /** Where a flash's middle is seen: it was painted round the card's own. */
  const seen = () => {
    const [flash, home] = [extra[0]!, middleOf(far(whole))];
    const [x, y] = [flash.x + home.x * flash.scaleX - home.x, flash.y + home.y * flash.scaleY - home.y];
    const [cos, sin] = [Math.cos(lean), Math.sin(lean)];
    return { x: home.x + x * cos - y * sin, y: home.y + x * sin + y * cos };
  };
  for (let ms = 0; ms < FAN_MS - 60; ms += 60) {
    expect(seen().x).toBeCloseTo(moving()!.x);
    expect(seen().y).toBeCloseTo(moving()!.y);
    frame(60);
  }
});

it("keeps the numbers on a strip that is tapped while it still slides", () => {
  const { draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  draw(motion, 1, "strip", { ...strip, x: 100 });
  frame(FAN_MS / 6);
  const { lens, bar } = draw(motion, 2, "whole", { ...whole, x: 100 });
  const home = { x: 100, width: 120 };
  // Where the bar, painted across the whole card, is seen to start and end.
  const left = bar.x + home.x * bar.scaleX;
  expect(lens()!.x).toBeGreaterThan(110);
  expect(left).toBeCloseTo(lens()!.x);
  expect(home.width * bar.scaleX).toBeCloseTo(lens()!.width);
});

it("keeps a card dark all the way that is dark in both its looks, and fades in what only the new one has", () => {
  for (const both of [true, false]) {
    const { draw, frame, withExtra } = table();
    withExtra((look, window, image) => {
      const over = both || look === "whole" ? { over: () => {} } : {};
      tagPicture(image, { window, parts: [], ...over });
      return [];
    });
    const motion = new GroupMotion();
    draw(motion, 0, "strip", strip);
    const { moving } = draw(motion, 1, "whole", whole);
    const dark = () => moving()!.list!.at(-1)!.alpha;
    if (!both) expect(dark()).toBe(0);
    for (let ms = 0; both && ms < FAN_MS - 20; ms += 20) {
      expect(dark()).toBe(1);
      frame(20);
    }
  }
});

it("turns a sliding card round from where it is, when it lies loose in a box of its own", () => {
  const { scene, list, frame } = table();
  const motion = new GroupMotion();
  const draw = (version: number, x: number) => {
    const rect = { ...whole, x };
    const image = new Made("Image").set({ x, y: 0 });
    tagPicture(image, { window: rect, parts: [] });
    const box = new Made("Container").set({ list: [image] });
    nameForSlide(box, "ally");
    list.splice(0, Infinity, box);
    motion.drawing();
    motion.looks("ally", { look: "whole", cut: false, rect, draw: () => {} }, version, false);
    motion.drawn(scene as never, version, () => rect, [], false);
    return () => x + box.x;
  };
  draw(0, 300);
  const seen = draw(1, 100);
  expect(seen()).toBeCloseTo(300);
  frame(FAN_MS / 6);
  const here = seen();
  expect(here).toBeLessThan(290);
  expect(draw(2, 300)()).toBeCloseTo(here);
});

/** A number that only the whole card has, in its top corner. */
const onlyWhole = (look: string, window: Rect): Made[] => {
  if (look !== "whole") return [];
  const chip = new Made("Text").set({ x: window.x + 100, y: 20 });
  tagPlate([chip], "chip", { x: window.x + 90, y: 10, width: 20, height: 20 });
  return [chip];
};

it("goes on fading a card's words and numbers when another stack sets the cards moving again", () => {
  const { draw, frame, withExtra } = table();
  withExtra(onlyWhole);
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const before = draw(motion, 1, "whole", whole);
  frame(FAN_MS / 20);
  const { ghost, old, word, extra } = draw(motion, 2, "whole", whole);
  expect(ghost).toBeTruthy();
  expect(old!.word.alpha).toBeCloseTo(before.old!.word.alpha);
  expect(old!.word.alpha).toBeGreaterThan(0.05);
  expect(word.alpha).toBeLessThan(0.05);
  expect(extra[0]!.alpha).toBeLessThan(0.05);
  frame(FAN_MS);
  expect([word.alpha, extra[0]!.alpha]).toEqual([1, 1]);
});

it("takes away a number only the old look has from where that had got to, as a card is turned back", () => {
  const { draw, frame, withExtra } = table();
  withExtra(onlyWhole);
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const there = draw(motion, 1, "whole", whole);
  frame(FAN_MS / 8);
  const chip = { ...there.extra[0]! };
  expect(Math.abs(chip.x - (whole.x + 100))).toBeGreaterThan(5);
  const { old } = draw(motion, 2, "strip", strip);
  expect(old!.extra[0]!.x).toBeCloseTo(chip.x);
  expect(old!.extra[0]!.alpha).toBeCloseTo(chip.alpha);
});

it("keeps the dark of an exhausted card over the box it leans in, its numbers too, all the way", () => {
  const { draw, frame, withExtra } = table();
  withExtra((_look, window, image) => {
    tagPicture(image, { window, parts: [], dark: { alpha: 0.42, grow: 3, all: true } });
    return [];
  });
  const motion = new GroupMotion();
  let leaning!: Made;
  const lean = (list: Made[]) => (leaning = new Made("Container").set({ list }));
  draw(motion, 0, "strip", strip, lean);
  const { card } = draw(motion, 1, "whole", whole, lean);
  const veil = card.list![card.list!.indexOf(leaning) + 1]!;
  expect(veil.type).toBe("Graphics");
  for (let ms = 0; ms < FAN_MS - 20; ms += 20) {
    expect(veil.fill).toBeCloseTo(0.42);
    frame(20);
  }
  frame(FAN_MS);
  expect(veil.scene).toBeUndefined();
});

it("never lights an exhausted card up between its strip's dark and its tile's, each with an edge of its own", () => {
  const { draw, frame, withExtra } = table();
  withExtra((look, window, image) => {
    const dark = look === "strip" ? { alpha: 0.62, grow: 0, all: false } : { alpha: 0.42, grow: 3, all: true };
    tagPicture(image, { window, parts: [], over: () => {}, dark });
    return [];
  });
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  for (const [version, look, window, first] of [
    [1, "whole", whole, 0.62],
    [2, "strip", strip, 0.42],
  ] as const) {
    const { moving, card, ghost } = draw(motion, version, look, window);
    const veil = card.list!.find((made) => made.type === "Graphics" && made.fill > 0) ?? card.list!.at(-1)!;
    const seen = () => 1 - moving()!.list!.reduce((light, { fill }) => light * (1 - fill), 1 - veil.fill);
    expect(ghost).toBeTruthy();
    expect(seen()).toBeCloseTo(first);
    for (let ms = 0; ms < FAN_MS - 20; ms += 20) {
      expect(seen()).toBeGreaterThan(0.4);
      expect(seen()).toBeLessThan(0.65);
      frame(20);
    }
    frame(FAN_MS);
  }
});

it("lets the scan go on over the ground and fade where only the old look has one, never black at once", () => {
  const { draw, frame, withExtra } = table();
  withExtra((look, window, image) => (look === "strip" && unscanned(window, image), []));
  const motion = new GroupMotion();
  draw(motion, 0, "whole", whole);
  const { moving } = draw(motion, 1, "strip", strip);
  const scan = () => moving()!.list!.find(({ type }) => type === "Image")!;
  expect(scan().alpha).toBe(1);
  expect(scan().crop.length).toBeGreaterThan(0);
  frame(FAN_MS / 10);
  expect(scan().alpha).toBeGreaterThan(0);
  expect(scan().alpha).toBeLessThan(1);
});

it("goes on from how far a picture has come up when another stack sets the cards moving again", () => {
  const { draw, frame, withExtra } = table();
  withExtra((look, window, image) => (look === "strip" && unscanned(window, image), []));
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const scan = ({ moving }: ReturnType<typeof draw>) => moving()!.list!.find(({ type }) => type === "Image")!.alpha;
  const before = draw(motion, 1, "whole", whole);
  frame(FAN_MS / 10);
  const risen = scan(before);
  expect(risen).toBeGreaterThan(0.1);
  expect(scan(draw(motion, 2, "whole", whole))).toBeCloseTo(risen);
});

it("knows nothing of a card's look once that was drawn some other way", () => {
  const { draw, scene, list } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  const image = new Made("Image").set({ x: whole.x, y: 0 });
  tagPicture(image, { window: whole, parts: [] });
  nameForSlide(image, "card");
  list.splice(0, Infinity, image);
  motion.drawing();
  motion.drawn(scene as never, 1, () => whole, [], false);
  motion.drawing();
  const again = motion.looks("card", { look: "whole", cut: false, rect: whole, draw: () => {} }, 2, false);
  expect(again).toBeNull();
});

it("lets a loose card come out of a leaning fan leaning, and straightens it on the way", () => {
  const { scene, list, draw, frame } = table();
  const motion = new GroupMotion();
  draw(motion, 0, "strip", strip);
  motion.drawing();
  motion.put("card", { rect: strip, angle: 4 }, null);
  motion.drawn(scene as never, 1, () => undefined, [], true);
  const image = new Made("Image").set({ x: whole.x, y: 0 });
  tagPicture(image, { window: whole, parts: [] });
  const bar = new Made("Graphics");
  tagPlate([bar], "bar", { ...whole, y: whole.y + whole.height - 20, height: 20 });
  for (const made of [image, bar]) nameForSlide(made, "card");
  list.splice(0, Infinity, image, bar);
  motion.drawing();
  motion.looks("card", { look: "whole", cut: false, rect: whole, draw: () => {} }, 2, false);
  motion.drawn(scene as never, 2, () => whole, [], false);
  const moving = list.find((made) => made.list?.some(({ crop }) => crop.length > 0))!;
  expect(moving.rotation).toBeCloseTo((4 * Math.PI) / 180);
  expect(bar.rotation).toBeCloseTo(moving.rotation);
  frame(FAN_MS / 4);
  expect(moving.rotation).toBeGreaterThan(0);
  expect(moving.rotation).toBeLessThan((4 * Math.PI) / 180);
  expect(bar.rotation).toBeCloseTo(moving.rotation);
  frame(FAN_MS);
  expect(bar).toMatchObject({ x: 0, y: 0, rotation: 0 });
});

it("leaves an exhausted loose card in its own lean as it comes out of a fan at the same size", () => {
  const { scene, list } = table();
  const motion = new GroupMotion();
  const exhausted = (x: number): Made => {
    const image = new Made("Image").set({ x: -40, y: -60 });
    tagPicture(image, { window: { x: -40, y: -60, width: 80, height: 120 }, parts: [] });
    return new Made("Container").set({ x, y: 100, rotation: 0.2, angle: 11, list: [image] });
  };
  const turned = exhausted(100);
  nameForSlide(turned, "card");
  const at = { x: 60, y: 40, width: 80, height: 120 };
  motion.drawing();
  const card = new Made("Container").set({ x: -240, y: -100, list: [exhausted(240)] });
  const box = new Made("Container").set({ x: 240, y: 100, list: [card] });
  motion.put("card", { rect: { ...at, x: 200 }, angle: 4 }, { box, card } as never);
  motion.drawn(scene as never, 1, () => undefined, [], false);
  list.push(turned);
  motion.drawing();
  motion.drawn(scene as never, 2, () => at, [], false);
  motion.finish();
  expect(turned).toMatchObject({ x: 100, y: 100, rotation: 0.2, angle: 11 });
});
