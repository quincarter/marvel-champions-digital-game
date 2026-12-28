import type Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";
import type { BoardLayout } from "../../view/layout.js";
import type { TableParts } from "../table-layout.js";
import { cardGroups } from "../card-groups.js";
import { ENTRANCE_MS, enterTable } from "./mat-entrance.js";

const wiped = vi.hoisted(() => ({ at: [] as number[], grounds: [] as unknown[][] }));
vi.mock("./mat-rollout.js", () => ({
  rollMats: (_scene: unknown, _layout: unknown, ground: unknown[]) => {
    wiped.grounds.push(ground);
    return { durationMs: 710, pose: (ms: number) => wiped.at.push(ms) };
  },
}));

type Fake = ReturnType<typeof drawn>;
const drawn = (type: string, x = 0, y = 0, extra: object = {}) => ({
  type,
  x,
  y,
  width: 100,
  height: 140,
  alpha: 1,
  scaleX: 1,
  scaleY: 1,
  scene: {},
  ...extra,
});
const objects = (...fakes: Fake[]) => fakes as unknown as Phaser.GameObjects.GameObject[];
/** A card as the drawers make one: its shapes, then its tap zone. */
const card = (x: number) => [drawn("Graphics"), drawn("Image", x, 0), drawn("Zone", x, 0)];

function table(cards: number) {
  const ground = drawn("Image");
  const felt = drawn("Graphics");
  const title = drawn("Text", 0, 0, { alpha: 0.5 });
  const enemies = Array.from({ length: cards }, (_, i) => card(i * 120));
  const hand = drawn("Container", 0, 0, { list: [drawn("Container", 50, 800), drawn("Container", 170, 800)] });
  const bar = drawn("Container", 0, 900);
  const ring = drawn("Graphics");
  const parts: TableParts = new Map([
    ["enemies", objects(...enemies.flat())],
    ["hand", objects(hand)],
    ["actionBar", objects(bar)],
    ["marks", objects(ring)],
  ]);
  const list = objects(felt, ground, title, ...enemies.flat(), hand, bar, ring);
  let update: (value: number) => void = () => {};
  const remove = vi.fn();
  const scene = {
    children: { list },
    tweens: {
      addCounter: ({ onUpdate }: { onUpdate: (tween: { getValue(): number }) => void }) => {
        update = (value) => onUpdate({ getValue: () => value });
        return { remove };
      },
    },
  } as unknown as Phaser.Scene;
  const finish = enterTable(scene, {} as BoardLayout, parts, [objects(ground)]);
  const images = enemies.map((each) => each[1]!);
  const handCards = (hand as unknown as { list: Fake[] }).list;
  const moving = [...images, ...handCards, title, bar, ring, felt, ground];
  return { at: (ms: number) => update(ms), finish, remove, images, handCards, title, bar, ring, felt, ground, moving };
}

const snapshot = (fakes: readonly Fake[]) =>
  fakes.map(({ x, y, alpha, scaleX, scaleY }) => [x, y, alpha, scaleX, scaleY]);

describe("the table coming in when the layout is changed to", () => {
  it("takes each card by itself, a fanned hand's too", () => {
    const hand = drawn("Container", 0, 0, { list: [drawn("Container", 50, 800), drawn("Container", 170, 800)] });
    const groups = cardGroups(objects(...card(0), ...card(120), drawn("Text"), hand));
    // The caption after the second card goes with it.
    expect(groups.map((group) => group.objects.length)).toEqual([3, 4, 1, 1]);
    expect(groups[1]!.centre).toEqual({ x: 170, y: 70 });
    expect(groups[2]!.centre).toEqual({ x: 50, y: 800 });
  });

  it("starts with the mats bare and drops the cards in one after another, the bars before the marks", () => {
    const t = table(3);
    expect([...t.images, ...t.handCards, t.title, t.bar, t.ring].map((each) => each.alpha)).toEqual(Array(8).fill(0));
    expect([t.felt.alpha, t.ground.alpha]).toEqual([1, 1]);
    expect(wiped.at.at(-1)).toBe(0);
    t.at(500);
    expect(t.images[0]!.alpha).toBeGreaterThan(t.images[2]!.alpha);
    expect(t.images[0]!.y).toBeLessThan(0);
    expect(t.handCards[1]!.alpha).toBe(0);
    t.at(850);
    expect(t.bar.alpha).toBeGreaterThan(0);
    expect(t.ring.alpha).toBe(0);
  });

  it.each([3, 40])("has all %d cards down, each as it was drawn, within 1.23 s", (cards) => {
    const before = table(cards);
    before.finish();
    const drawnAs = snapshot(before.moving);
    const t = table(cards);
    t.at(ENTRANCE_MS - 1);
    expect(t.images.at(-1)!.alpha).toBeGreaterThan(0.9);
    t.at(ENTRANCE_MS);
    expect(ENTRANCE_MS).toBeLessThanOrEqual(1230);
    expect(snapshot(t.moving)).toEqual(drawnAs);
    expect(t.title.alpha).toBe(0.5);
    expect([t.images[0]!.x, t.images[0]!.y]).toEqual([0, 0]);
  });

  it("wipes a scrolling table's bands with the mats, their backing left covering what scrolled under them", () => {
    const [felt, ground, scrolled, backing, band, title] = [
      drawn("Graphics"),
      drawn("Image"),
      drawn("Container"),
      drawn("Graphics"),
      drawn("Image"),
      drawn("Text"),
    ];
    const list = objects(felt, ground, scrolled, backing, band, title);
    const scene = {
      children: { list },
      tweens: { addCounter: () => ({ remove: () => {} }) },
    } as unknown as Phaser.Scene;
    wiped.grounds.length = 0;
    const parts: TableParts = new Map([["team", objects(scrolled)]]);
    enterTable(scene, {} as BoardLayout, parts, [objects(ground), objects(band)]);
    expect(wiped.grounds).toEqual([objects(ground), objects(band)]);
    expect([backing.alpha, band.alpha, title.alpha, scrolled.alpha]).toEqual([1, 1, 0, 0]);
  });

  it("puts everything in place at once when ended early, and stops its clock", () => {
    const t = table(3);
    t.at(200);
    t.finish();
    expect(t.remove).toHaveBeenCalled();
    expect(t.images.map((each) => [each.alpha, each.y, each.scaleX])).toEqual(Array(3).fill([1, 0, 1]));
    expect([t.title.alpha, t.bar.alpha, t.ring.alpha]).toEqual([0.5, 1, 1]);
    expect(wiped.at.at(-1)).toBe(ENTRANCE_MS);
  });
});
