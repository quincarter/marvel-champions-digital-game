/**
 * Puts Phaser's loop to sleep while only panel screens are up (layer 1 of the Lit routing rewrite).
 *
 * The rAF loop redraws a full-screen canvas about 60 times a second even when nothing changes, which costs battery and
 * heat on a phone. `ui/idle-render.ts` already skips the draw of an identical frame, but the loop itself, the updates and
 * the callbacks still run. This stops the loop with `game.loop.sleep()` after the app has been quiet, and wakes it with
 * `game.loop.wake()` on the first sign of life.
 *
 * Every screen still has a Phaser host in this layer, and a host's scene is driven by the loop (a scene start is queued to
 * the next step, a panel's rect follows the scene's `postupdate`, tweens and timers advance per frame). So sleeping is
 * conservative and falls back to awake on anything it cannot be sure about:
 *  - **Quiet first.** The loop sleeps only after `IDLE_MS` with no input, no store change, no scene change and nothing
 *    else that pokes it (`poke`), and only while `mayRest()` agrees: a routed panel screen is the only screen up, no
 *    overlay or table scene is, no tween, timer, camera effect or label paint is in flight, no controller is
 *    connected (`loop-sleep-wiring.ts`).
 *  - **Any activity wakes it**, before the event's own handlers need a frame: pointer, wheel, key, touch, resize, focus,
 *    visibility, a controller, a store update, a scene operation, a texture arriving.
 *  - **A heartbeat.** While asleep it still wakes for two frames every `PULSE_MS`, so anything a wake trigger missed (an
 *    async result that moved a Phaser object) shows at most that late rather than never. A second of idle is then two
 *    frames, not sixty.
 *
 * Pure: the loop, the clock, the timers and the frame counter are passed in, so `loop-sleep.test.ts` drives it with fakes.
 */

/** The slice of Phaser's `TimeStep` (`game.loop`) this uses. */
export interface LoopControl {
  readonly running: boolean;
  /** True from boot until the loop is stopped or destroyed; a sleeping loop is still started. */
  readonly started: boolean;
  sleep(): void;
  wake(): void;
}

export interface LoopSleepDeps {
  readonly loop: LoopControl;
  /** True when nothing in the game needs the loop right now (see `loop-sleep-wiring.ts`). */
  readonly mayRest: () => boolean;
  readonly now: () => number;
  /** Runs `fn` once after `ms`; returns the way to cancel it. */
  readonly setTimer: (fn: () => void, ms: number) => () => void;
  /** Calls `fn` once, after the loop has drawn `count` more frames; returns the way to cancel it. */
  readonly afterFrames: (count: number, fn: () => void) => () => void;
  /**
   * Milliseconds until something only the loop can finish is due (a shuffled song ending: Phaser notices that in its own
   * update), or null. The heartbeat comes no later than that, so the next song starts without a gap.
   */
  readonly wakeIn?: () => number | null;
  readonly idleMs?: number;
  readonly pulseMs?: number;
}

/** Quiet time before the loop sleeps. Longer than any screen fade, so a transition never meets a sleeping loop. */
export const IDLE_MS = 2000;
/** How often a sleeping loop wakes for a look. */
export const PULSE_MS = 1500;
/** Frames a heartbeat runs: one to apply what changed, one to draw it. */
export const PULSE_FRAMES = 2;

/**
 * Owns one thing: the sleeps it put the loop into. `#slept` is true from the moment it calls `sleep()` until the loop
 * runs again, so it never wakes a loop it did not sleep (Phaser stopped or destroyed it) and notices a loop that something
 * else woke (Phaser's own visibility handling): the next beat of its own timer re-arms the quiet time instead of ending.
 */
export class LoopSleep {
  readonly #deps: LoopSleepDeps;
  readonly #idleMs: number;
  readonly #pulseMs: number;
  #last: number;
  #cancel: (() => void) | null = null;
  #cancelFrames: (() => void) | null = null;
  #slept = false;
  #disposed = false;

  constructor(deps: LoopSleepDeps) {
    this.#deps = deps;
    this.#idleMs = deps.idleMs ?? IDLE_MS;
    this.#pulseMs = deps.pulseMs ?? PULSE_MS;
    this.#last = deps.now();
    this.#arm(this.#idleMs);
  }

  /** Whether the loop is asleep because of this controller. */
  get asleep(): boolean {
    return this.#slept && !this.#deps.loop.running;
  }

  /** Something happened: wake the loop if this put it to sleep, and start the quiet time over. */
  poke(): void {
    if (this.#disposed) return;
    this.#last = this.#deps.now();
    this.#dropFrames();
    const loop = this.#deps.loop;
    if (!loop.started) {
      this.#standDown();
      return;
    }
    if (this.#slept) {
      if (!loop.running) loop.wake();
      this.#slept = false;
      this.#arm(this.#idleMs);
    } else if (!this.#cancel) {
      this.#arm(this.#idleMs);
    }
  }

  /** Stops watching: every timer and frame callback is cancelled, and a loop this put to sleep is woken. */
  dispose(): void {
    if (this.#disposed) return;
    const loop = this.#deps.loop;
    if (this.#slept && loop.started && !loop.running) loop.wake();
    this.#disposed = true;
    this.#standDown();
    this.#dropFrames();
  }

  /** The loop was stopped or destroyed under this: nothing to wake, nothing to time. */
  #standDown(): void {
    this.#cancel?.();
    this.#cancel = null;
    this.#slept = false;
  }

  #dropFrames(): void {
    this.#cancelFrames?.();
    this.#cancelFrames = null;
  }

  #arm(ms: number): void {
    this.#cancel?.();
    this.#cancel = this.#deps.setTimer(() => {
      this.#cancel = null;
      this.#tick();
    }, ms);
  }

  /** The quiet timer fired: sleep if it has been quiet for the whole time and nothing needs the loop. */
  #tick(): void {
    if (this.#disposed) return;
    if (!this.#deps.loop.started) {
      this.#standDown();
      return;
    }
    const quietFor = this.#deps.now() - this.#last;
    if (quietFor < this.#idleMs) {
      this.#arm(this.#idleMs - quietFor);
      return;
    }
    if (!this.#deps.mayRest()) {
      this.#arm(this.#idleMs);
      return;
    }
    this.#rest();
  }

  #rest(): void {
    this.#deps.loop.sleep();
    this.#slept = true;
    this.#armPulse();
  }

  /** While asleep the timer is the heartbeat: wake for a few frames, then rest again if it is still quiet. */
  #armPulse(): void {
    this.#cancel?.();
    this.#cancel = this.#deps.setTimer(() => {
      this.#cancel = null;
      if (this.#disposed) return;
      const loop = this.#deps.loop;
      if (!loop.started) {
        this.#standDown();
        return;
      }
      if (loop.running) {
        // Woken by something else (Phaser's own resume): the quiet time starts over from here.
        this.#slept = false;
        this.#last = this.#deps.now();
        this.#arm(this.#idleMs);
        return;
      }
      loop.wake();
      this.#dropFrames();
      this.#cancelFrames = this.#deps.afterFrames(PULSE_FRAMES, () => {
        this.#cancelFrames = null;
        if (this.#disposed || !this.#deps.loop.started) return;
        if (this.#deps.mayRest()) {
          this.#rest();
        } else {
          // Something needs the loop after all: stay awake and start the quiet time over.
          this.#slept = false;
          this.#last = this.#deps.now();
          this.#arm(this.#idleMs);
        }
      });
    }, this.#nextBeat());
  }

  /** The heartbeat's delay: the usual one, or sooner when a deadline falls before it. */
  #nextBeat(): number {
    const due = this.#deps.wakeIn?.() ?? null;
    return due === null ? this.#pulseMs : Math.max(0, Math.min(this.#pulseMs, due));
  }
}
