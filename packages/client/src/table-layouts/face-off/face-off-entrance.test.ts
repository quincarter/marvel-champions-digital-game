import { beforeEach, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import type { BoardLayout, Rect, TableSide } from "../../view/layout.js";
import type { TablePart } from "../table-layout.js";
import { ENTRANCE_MS, enterFaceOff, faceOffMoves } from "./face-off-entrance.js";

const hush = vi.fn();
const playAnimationSound = vi.fn((_sound: string) => hush);
vi.mock("../../session.js", () => ({ appSession: () => ({ music: { playAnimationSound } }) }));
beforeEach(() => vi.clearAllMocks());

const rect = (x: number): Rect => ({ x, y: 0, width: 300, height: 800 });
const side = (x: number, edge: "left" | "right"): TableSide => ({
  rect: rect(x),
  info: rect(x),
  lean: { edge, by: 50 },
});
const layout = {
  viewport: { x: 0, y: 0, width: 1400, height: 800 },
  sides: { hero: side(0, "right"), villain: side(1100, "left") },
} as BoardLayout;

function table() {
  const objects = new Map<TablePart, { x: number; y: number; alpha: number; active: boolean }>(
    (["me", "villain", "enemies", "hand"] as const).map((part) => [part, { x: 10, y: 20, alpha: 0.8, active: true }]),
  );
  let step = (_ms: number): void => {};
  let complete = (): void => {};
  let removed = false;
  const scene = {
    tweens: {
      addCounter: (config: { onUpdate: (tween: { getValue: () => number }) => void; onComplete: () => void }) => {
        complete = config.onComplete;
        step = (ms) => config.onUpdate({ getValue: () => ms });
        return { remove: () => (removed = true) };
      },
    },
  } as unknown as Phaser.Scene;
  const parts = new Map(
    [...objects].map(([part, object]) => [part, [object as unknown as Phaser.GameObjects.GameObject]]),
  );
  const end = enterFaceOff(scene, layout, parts);
  return {
    at: (part: TablePart) => objects.get(part)!,
    step: (ms: number) => step(ms),
    complete: () => complete(),
    end,
    removed: () => removed,
  };
}

it("starts with both sides off their own edges and no card showing, and ends with everything in its place", () => {
  const { at, step } = table();
  expect(at("me").x + 300).toBeLessThan(0);
  expect(at("villain").x + 1100).toBeGreaterThan(1400);
  expect(at("enemies").alpha).toBe(0);
  step(500);
  expect(at("me").x).toBe(10);
  expect(at("villain").x).toBe(10);
  expect(at("hand").alpha).toBe(0);
  step(ENTRANCE_MS);
  for (const part of ["me", "villain", "enemies", "hand"] as const)
    expect(at(part)).toMatchObject({ x: 10, y: 20, alpha: 0.8 });
});

it("takes each side a little past its place and back, with no gap at the edge of the screen worth seeing", () => {
  const { at, step } = table();
  step(360);
  expect(at("me").x).toBeGreaterThan(10);
  expect(at("me").x).toBeLessThan(18);
  expect(at("villain").x).toBeLessThan(10);
  expect(at("villain").x).toBeGreaterThan(2);
});

it("puts everything in place at once when it is cut short", () => {
  const { at, step, end, removed } = table();
  step(200);
  end();
  expect(removed()).toBe(true);
  expect(at("villain")).toMatchObject({ x: 10, y: 20, alpha: 0.8 });
  expect(at("hand")).toMatchObject({ x: 10, y: 20, alpha: 0.8 });
});

it("lets go of whatever something else moves meanwhile, such as a row that is scrolled", () => {
  const { at, step, end } = table();
  step(800);
  at("enemies").x = -120;
  step(900);
  expect(at("enemies").x).toBe(-120);
  end();
  expect(at("enemies")).toMatchObject({ x: -120, alpha: 0.8 });
  at("hand").x = -60;
  end();
  expect(at("hand").x).toBe(-60);
});

it("brings in every part of the table, so none stands on the field before the sides arrive", () => {
  const parts: Readonly<Record<Exclude<TablePart, "marks">, true>> = {
    threat: true,
    encounter: true,
    enemies: true,
    me: true,
    villain: true,
    basics: true,
    playArea: true,
    myPiles: true,
    team: true,
    hand: true,
    actionBar: true,
  };
  expect(
    faceOffMoves(layout)
      .map((move) => move.part)
      .sort(),
  ).toEqual(Object.keys(parts).sort());
});

it("sounds the sides once, and cuts that short only when they had not stopped", () => {
  const whole = table();
  whole.step(200);
  whole.step(ENTRANCE_MS);
  expect(playAnimationSound.mock.calls).toEqual([["sides-slide-in"]]);
  whole.complete();
  expect(hush).not.toHaveBeenCalled();
  // The table swap may end the way in by the clock, a frame before the tween says it is complete.
  const late = table();
  late.step(ENTRANCE_MS - 10);
  late.end();
  expect(hush).not.toHaveBeenCalled();
  const pressed = table();
  pressed.step(200);
  pressed.end();
  expect(hush).toHaveBeenCalledOnce();
});
