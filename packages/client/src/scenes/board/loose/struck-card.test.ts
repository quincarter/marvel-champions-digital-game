import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import type { BoardDrawContext } from "../context.js";
import { flashStruck, shakeStruck, strikeStack } from "./struck-card.js";

vi.mock("phaser", () => ({ default: {} }));
vi.mock("../../../ui/card-frame.js", () => ({ fillCardShape: () => undefined }));

const id = "minion" as InstanceId;

/** A table where the card's hit is `at` ms along (negative: still to come). */
function table(at: number | null, looseCards = true) {
  const shown = { x: 0, alpha: 0 };
  const tweens: { config: Record<string, unknown> }[] = [];
  const kept: (() => void)[] = [];
  const box = { setX: (x: number) => void (shown.x = x) };
  const flash = { fillStyle: () => flash, setAlpha: (alpha: number) => ((shown.alpha = alpha), flash) };
  const ctx = {
    looseCards,
    formFactor: "desktop",
    motion: { struckAt: () => at, loose: { keep: (_tween: unknown, end: () => void) => kept.push(end) } },
    scene: {
      children: { list: [{}, {}] },
      add: { container: () => box, graphics: () => flash },
      tweens: { add: (config: Record<string, unknown>) => (tweens.push({ config }), {}) },
    },
  } as unknown as BoardDrawContext;
  const to = (ms: number): void => {
    for (const { config } of tweens)
      (config.onUpdate as (...args: unknown[]) => void)(null, null, null, Math.min(ms, config.duration as number));
  };
  return { ctx, shown, tweens, kept, to };
}

describe("a card drawn as it takes a hit", () => {
  it("shakes and flashes on a tween that waits for its blow", () => {
    const { ctx, shown, tweens, to } = table(-120);
    expect(shakeStruck(ctx, id, 0)).toBe(true);
    flashStruck(ctx, id, { x: 0, y: 0, width: 100, height: 140 });
    expect(tweens.map(({ config }) => config.delay)).toEqual([120, 120]);
    to(60);
    expect(shown.x).toBe(-8);
    expect(shown.alpha).toBeGreaterThan(0);
  });

  it("goes on from where it was when drawn again, and lets a press end it still and unflashed", () => {
    const { ctx, shown, tweens, kept } = table(100);
    shakeStruck(ctx, id, 0);
    flashStruck(ctx, id, { x: 0, y: 0, width: 100, height: 140 });
    expect(tweens.map(({ config }) => config.duration)).toEqual([200, 120]);
    expect(shown.alpha).toBeGreaterThan(0);
    for (const end of kept) end();
    expect(shown).toEqual({ x: 0, alpha: 0 });
  });

  it("draws nothing for a card not hit, a hit already over, or the Classic table", () => {
    for (const [at, loose] of [
      [null, true],
      [400, true],
      [0, false],
    ] as const) {
      const { ctx, tweens } = table(at, loose);
      shakeStruck(ctx, id, 0);
      flashStruck(ctx, id, { x: 0, y: 0, width: 100, height: 140 });
      expect(tweens).toEqual([]);
    }
  });
});

describe("a hit under a stack's top card", () => {
  const front = "front" as InstanceId;
  const rect = { x: 0, y: 0, width: 100, height: 140 };

  it("shakes and flashes the stack, unless the top card takes a hit of its own", () => {
    for (const [hit, tweens] of [
      [[id], 2],
      [[id, front], 0],
      [[], 0],
    ] as const) {
      const made = table(0);
      (made.ctx.motion as { struckAt: (card: InstanceId) => number | null }).struckAt = (card) =>
        (hit as readonly InstanceId[]).includes(card) ? 0 : null;
      strikeStack(made.ctx, front, [id], rect, 0);
      expect(made.tweens).toHaveLength(tweens);
    }
  });
});
