import { describe, expect, it } from "vitest";
import { IDLE_MS, LoopSleep, PULSE_FRAMES, PULSE_MS } from "./loop-sleep.js";

function rig(mayRest = true, wakeIn?: () => number | null) {
  let now = 0;
  const timers: { at: number; fn: () => void; live: boolean }[] = [];
  const frames: (() => void)[] = [];
  const loop = { running: true, started: true, sleeps: 0, wakes: 0, sleep: () => {}, wake: () => {} };
  loop.sleep = () => {
    loop.running = false;
    loop.sleeps++;
  };
  loop.wake = () => {
    loop.running = true;
    loop.wakes++;
  };
  const state = { mayRest };
  const sleeper = new LoopSleep({
    loop,
    mayRest: () => state.mayRest,
    ...(wakeIn ? { wakeIn } : {}),
    now: () => now,
    setTimer: (fn, ms) => {
      const timer = { at: now + ms, fn, live: true };
      timers.push(timer);
      return () => {
        timer.live = false;
      };
    },
    afterFrames: (_count, fn) => {
      frames.push(fn);
      return () => {
        const at = frames.indexOf(fn);
        if (at >= 0) frames.splice(at, 1);
      };
    },
  });
  const advance = (ms: number): void => {
    const end = now + ms;
    for (;;) {
      const next = timers.filter((t) => t.live && t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      next.live = false;
      now = Math.max(now, next.at);
      next.fn();
    }
    now = end;
  };
  const drawFrames = (): void => {
    for (const fn of frames.splice(0)) fn();
  };
  return { sleeper, loop, state, advance, drawFrames, frames };
}

describe("LoopSleep", () => {
  it("sleeps after the quiet time, not before", () => {
    const { loop, advance } = rig();
    advance(IDLE_MS - 1);
    expect(loop.running).toBe(true);
    advance(1);
    expect(loop.running).toBe(false);
  });

  it("starts the quiet time over on activity", () => {
    const { loop, advance, sleeper } = rig();
    advance(IDLE_MS - 100);
    sleeper.poke();
    advance(IDLE_MS - 100);
    expect(loop.running).toBe(true);
    advance(100);
    expect(loop.running).toBe(false);
  });

  it("wakes on activity and sleeps again after another quiet time", () => {
    const { loop, advance, sleeper } = rig();
    advance(IDLE_MS);
    expect(loop.running).toBe(false);
    sleeper.poke();
    expect(loop.running).toBe(true);
    advance(IDLE_MS - 1);
    expect(loop.running).toBe(true);
    advance(1);
    expect(loop.running).toBe(false);
  });

  it("stays awake while something needs the loop, and rests once it does not", () => {
    const { loop, advance, state } = rig(false);
    advance(IDLE_MS * 3);
    expect(loop.running).toBe(true);
    expect(loop.sleeps).toBe(0);
    state.mayRest = true;
    advance(IDLE_MS);
    expect(loop.running).toBe(false);
  });

  it("wakes for a heartbeat while asleep, then rests again", () => {
    const { loop, advance, drawFrames, frames } = rig();
    advance(IDLE_MS);
    const wakes = loop.wakes;
    advance(PULSE_MS);
    expect(loop.running).toBe(true);
    expect(loop.wakes).toBe(wakes + 1);
    expect(frames).toHaveLength(1);
    drawFrames();
    expect(loop.running).toBe(false);
    expect(PULSE_FRAMES).toBeGreaterThan(0);
  });

  it("stays awake after a heartbeat that finds the game busy", () => {
    const { loop, advance, drawFrames, state } = rig();
    advance(IDLE_MS + PULSE_MS);
    state.mayRest = false;
    drawFrames();
    expect(loop.running).toBe(true);
    advance(IDLE_MS * 2);
    expect(loop.running).toBe(true);
  });

  it("ignores a heartbeat's frames once something woke the loop meanwhile", () => {
    const { loop, advance, drawFrames, sleeper } = rig();
    advance(IDLE_MS + PULSE_MS);
    sleeper.poke();
    drawFrames();
    expect(loop.running).toBe(true);
  });

  it("re-arms the quiet time when something else wakes the loop between its sleep and the heartbeat", () => {
    const { loop, advance } = rig();
    advance(IDLE_MS);
    expect(loop.running).toBe(false);
    // Phaser's own resume, not this controller's poke.
    loop.wake();
    advance(PULSE_MS);
    expect(loop.running).toBe(true);
    advance(IDLE_MS - 1);
    expect(loop.running).toBe(true);
    advance(1);
    expect(loop.running).toBe(false);
  });

  it("never wakes or times a loop that was stopped or destroyed", () => {
    const { loop, advance, sleeper } = rig();
    advance(IDLE_MS);
    loop.running = false;
    loop.started = false;
    const wakes = loop.wakes;
    advance(PULSE_MS * 3);
    sleeper.poke();
    sleeper.dispose();
    expect(loop.wakes).toBe(wakes);
  });

  it("cancels a heartbeat's frame callback when disposed", () => {
    const { advance, sleeper, frames } = rig();
    advance(IDLE_MS + PULSE_MS);
    expect(frames).toHaveLength(1);
    sleeper.dispose();
    expect(frames).toHaveLength(0);
  });

  it("wakes for a deadline that falls before the next heartbeat, then keeps the usual beat", () => {
    let due: number | null = 300;
    const { loop, advance } = rig(true, () => due);
    advance(IDLE_MS);
    expect(loop.running).toBe(false);
    advance(299);
    expect(loop.running).toBe(false);
    advance(1);
    expect(loop.running).toBe(true);
    due = null;
  });

  it("leaves the loop awake when it is disposed, and stops watching", () => {
    const { loop, advance, sleeper } = rig();
    advance(IDLE_MS);
    sleeper.dispose();
    expect(loop.running).toBe(true);
    advance(IDLE_MS * 5);
    expect(loop.running).toBe(true);
  });
});
