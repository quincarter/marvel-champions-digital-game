import { describe, expect, it } from "vitest";
import type Phaser from "phaser";
import { installLoopSleep, loopSleepWanted, type WakeTarget } from "./loop-sleep-wiring.js";

/** A just-enough emitter, window and game, counting what is still attached. */
function rig() {
  const handlers = new Map<string, Set<() => void>>();
  const on = (type: string, fn: () => void): void => {
    (handlers.get(type) ?? handlers.set(type, new Set()).get(type)!).add(fn);
  };
  const off = (type: string, fn: () => void): void => {
    const set = handlers.get(type);
    set?.delete(fn);
    for (const one of [...(set ?? [])]) if ((one as { original?: () => void }).original === fn) set!.delete(one);
  };
  const emit = (type: string): void => {
    for (const fn of [...(handlers.get(type) ?? [])]) fn();
  };
  const windowHandlers = new Map<string, Set<() => void>>();
  const timers = new Set<number>();
  let nextTimer = 1;
  const target: WakeTarget = {
    addEventListener: (type, fn) => {
      (windowHandlers.get(type) ?? windowHandlers.set(type, new Set()).get(type)!).add(fn);
    },
    removeEventListener: (type, fn) => windowHandlers.get(type)?.delete(fn),
    setTimeout: () => {
      const id = nextTimer++;
      timers.add(id);
      return id;
    },
    clearTimeout: (id) => timers.delete(id),
  };
  const loop = { running: true, started: true, sleep: () => (loop.running = false), wake: () => (loop.running = true) };
  const game = {
    loop,
    events: {
      on,
      off,
      once: (type: string, fn: () => void) => {
        const wrapped = (): void => {
          off(type, wrapped);
          fn();
        };
        (wrapped as { original?: () => void }).original = fn;
        on(type, wrapped);
      },
    },
    textures: { on, off },
    scene: { getScenes: () => [] },
  } as unknown as Phaser.Game;
  const attached = (): number =>
    [...handlers.values(), ...windowHandlers.values()].reduce((sum, set) => sum + set.size, 0) + timers.size;
  return { game, target, emit, attached, loop, windowHandlers };
}

describe("installLoopSleep", () => {
  it("is on unless ?loopsleep=off, in every build", () => {
    expect(loopSleepWanted("")).toBe(true);
    expect(loopSleepWanted("?loopsleep=on")).toBe(true);
    expect(loopSleepWanted("?loopsleep=off")).toBe(false);
  });

  it("installs nothing where it is off", () => {
    const { game, target, attached } = rig();
    expect(
      installLoopSleep(
        game,
        "?loopsleep=off",
        () => false,
        () => null,
        () => () => {},
        target,
      ),
    ).toBeNull();
    expect(attached()).toBe(0);
  });

  it("leaves nothing attached after a teardown, including the caller's own wake triggers", () => {
    const { game, target, attached } = rig();
    let triggers = 0;
    const installed = installLoopSleep(
      game,
      "",
      () => false,
      () => null,
      () => {
        triggers++;
        return () => {
          triggers--;
        };
      },
      target,
    )!;
    expect(attached()).toBeGreaterThan(0);
    expect(triggers).toBe(1);
    installed.dispose();
    installed.dispose();
    expect(attached()).toBe(0);
    expect(triggers).toBe(0);
  });

  it("tears down when the game is destroyed, and a second install stacks nothing on the first", () => {
    const { game, target, attached, emit } = rig();
    const first = installLoopSleep(
      game,
      "",
      () => false,
      () => null,
      () => () => {},
      target,
    )!;
    const during = attached();
    emit("destroy");
    expect(attached()).toBe(0);
    first.dispose();
    const second = installLoopSleep(
      game,
      "",
      () => false,
      () => null,
      () => () => {},
      target,
    )!;
    expect(attached()).toBe(during);
    second.dispose();
    expect(attached()).toBe(0);
  });

  it("does not wake a loop it did not put to sleep", () => {
    const { game, target, loop, windowHandlers } = rig();
    const installed = installLoopSleep(
      game,
      "",
      () => false,
      () => null,
      () => () => {},
      target,
    )!;
    loop.running = false;
    // Not ours to wake: the controller only wakes a loop it slept, and nothing has slept it yet.
    for (const fn of windowHandlers.get("pointerdown") ?? []) fn();
    expect(loop.running).toBe(false);
    installed.dispose();
  });
});
