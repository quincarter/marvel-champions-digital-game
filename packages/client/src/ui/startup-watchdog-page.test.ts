// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type Phaser from "phaser";
import { installStartupWatchdog } from "./startup-watchdog.js";

/** A game that never draws: Phaser's loop asleep under a Lit page; `booting` while its Boot scene still runs. */
function sleepingGame(booting = false): Phaser.Game {
  const listeners = new Map<string, Set<() => void>>();
  const on = (name: string, fn: () => void): void =>
    void listeners.set(name, (listeners.get(name) ?? new Set()).add(fn));
  const events = { on, once: on, off: (name: string, fn: () => void) => void listeners.get(name)?.delete(fn) };
  return {
    events,
    canvas: document.createElement("canvas"),
    scene: { getScenes: () => [], isActive: (key: string) => booting && key === "Boot" },
  } as unknown as Phaser.Game;
}

const panel = (): HTMLElement | null => document.getElementById("mc-startup-failure");
const boot = (): { stage: string } => (globalThis as unknown as { __mcBoot: { stage: string } }).__mcBoot;

describe("a Lit page as the first screen (the installed app's first launch, #1486)", () => {
  // Each watchdog listens on window: the ones a test installed go with it.
  const added: [string, EventListenerOrEventListenerObject][] = [];
  const addEventListener = window.addEventListener.bind(window);
  beforeEach(() => {
    vi.spyOn(window, "addEventListener").mockImplementation((type, listener, options) => {
      added.push([type, listener]);
      addEventListener(type, listener, options);
    });
    vi.useFakeTimers();
    (globalThis as unknown as { __mcBoot: { stage: string } }).__mcBoot = { stage: "page" };
    document.body.innerHTML = "<mc-app></mc-app>";
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
    delete (globalThis as { __mcBoot?: unknown }).__mcBoot;
    for (const [type, listener] of added.splice(0)) window.removeEventListener(type, listener);
    vi.restoreAllMocks();
  });

  test("reaches a screen and shows no failure while the page hides the canvas", async () => {
    installStartupWatchdog()(sleepingGame());
    document.querySelector("mc-app")?.setAttribute("data-canvas", "hidden");
    await vi.advanceTimersByTimeAsync(0);
    expect(boot().stage).toBe("screen");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(panel()).toBeNull();
  });

  test("a page already up when the game starts counts too", async () => {
    document.querySelector("mc-app")?.setAttribute("data-canvas", "hidden");
    installStartupWatchdog()(sleepingGame());
    expect(boot().stage).toBe("screen");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(panel()).toBeNull();
  });

  test("once the page goes, the canvas gets the full wait before the failure shows", async () => {
    installStartupWatchdog()(sleepingGame());
    const app = document.querySelector("mc-app");
    app?.setAttribute("data-canvas", "hidden");
    await vi.advanceTimersByTimeAsync(39_900);
    app?.removeAttribute("data-canvas");
    await vi.advanceTimersByTimeAsync(19_000);
    expect(panel()).toBeNull();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(panel()?.textContent).toContain("nothing was drawn");
  });

  test("a frame drawn after the page does not move the stage back", async () => {
    const game = sleepingGame();
    const draws: (() => void)[] = [];
    (game.events as unknown as { once: (name: string, fn: () => void) => void }).once = (name, fn) => {
      if (name === "postrender") draws.push(fn);
    };
    installStartupWatchdog()(game);
    document.querySelector("mc-app")?.setAttribute("data-canvas", "hidden");
    await vi.advanceTimersByTimeAsync(0);
    for (const draw of draws) draw();
    expect(boot().stage).toBe("screen");
  });

  test("an error under the page while Boot runs still reports a failed start", async () => {
    installStartupWatchdog()(sleepingGame(true));
    document.querySelector("mc-app")?.setAttribute("data-canvas", "hidden");
    await vi.advanceTimersByTimeAsync(0);
    window.dispatchEvent(new ErrorEvent("error", { error: new Error("boot broke"), message: "boot broke" }));
    expect(panel()?.textContent).toContain("an error stopped the game before its first screen");
  });

  test("an error on the page once Boot is done is not a failed start", async () => {
    installStartupWatchdog()(sleepingGame());
    document.querySelector("mc-app")?.setAttribute("data-canvas", "hidden");
    await vi.advanceTimersByTimeAsync(0);
    window.dispatchEvent(new ErrorEvent("error", { error: new Error("download failed"), message: "download failed" }));
    expect(panel()).toBeNull();
  });

  test("a page restored before Boot ends proves nothing: a Boot that hangs under it is still reported", async () => {
    document.querySelector("mc-app")?.setAttribute("data-canvas", "hidden");
    installStartupWatchdog()(sleepingGame(true));
    expect(boot().stage).not.toBe("screen");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(panel()?.textContent).toContain("nothing was drawn");
  });

  test("a page up while Boot ran counts once Boot is done", async () => {
    document.querySelector("mc-app")?.setAttribute("data-canvas", "hidden");
    let booting = true;
    const game = sleepingGame();
    const steps: (() => void)[] = [];
    (game.scene as unknown as { isActive: (key: string) => boolean }).isActive = (key) => booting && key === "Boot";
    (game.events as unknown as { on: (name: string, fn: () => void) => void }).on = (name, fn) => {
      if (name === "poststep") steps.push(fn);
    };
    installStartupWatchdog()(game);
    expect(boot().stage).not.toBe("screen");
    booting = false;
    for (const step of [...steps]) step();
    expect(boot().stage).toBe("screen");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(panel()).toBeNull();
  });

  test("a canvas that never draws with no page still shows the failure", async () => {
    installStartupWatchdog()(sleepingGame());
    await vi.advanceTimersByTimeAsync(20_000);
    expect(panel()?.textContent).toContain("nothing was drawn");
  });
});
