import { afterEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { RouteVisit } from "../router/route-visit.js";
import { currentLaunchTicket } from "../scenes/launch-ticket.js";
import { hostOfScene, resetOverlayOwnersForTests, visitScreenHost } from "./screen-host.js";

/** A scene with a manager whose running set the test reads, a game event bus and its own shutdown. */
function fakeScene() {
  const running = new Set<string>();
  const handlers = new Map<string, Set<() => void>>();
  const bus = {
    once: (event: string, fn: () => void) => {
      const set = handlers.get(event) ?? new Set();
      set.add(fn);
      handlers.set(event, set);
    },
    off: (event: string, fn: () => void) => void handlers.get(event)?.delete(fn),
    emit: (event: string) => {
      const set = handlers.get(event);
      handlers.delete(event);
      for (const fn of set ?? []) fn();
    },
    count: (event: string) => handlers.get(event)?.size ?? 0,
  };
  const shutdown = new Set<() => void>();
  const scene = {
    sys: { isActive: () => true },
    input: { enabled: true },
    events: {
      once: (_: string, fn: () => void) => void shutdown.add(fn),
      off: (_: string, fn: () => void) => void shutdown.delete(fn),
    },
    game: { events: bus },
    scene: {
      key: "Decks",
      isActive: (key: string) => running.has(key),
      // As the router's queue does (scene-bridge.ts): the launch's ticket is used when its start runs, and one taken back
      // never starts.
      launch: (key: string) => {
        const ticket = currentLaunchTicket();
        if (ticket && !ticket.use()) return;
        running.add(key);
      },
      start: vi.fn(),
      manager: {
        getScene: () => null,
        getScenes: () => [],
        stop: (key: string) => void running.delete(key),
      },
    },
  };
  return { scene: scene as unknown as Phaser.Scene, running, bus, shutdown };
}

afterEach(() => resetOverlayOwnersForTests());

describe("overlay ownership", () => {
  it("a scene host stops what it launched", () => {
    const { scene, running } = fakeScene();
    const host = hostOfScene(scene);
    host.launch("Picker");
    host.stopOwn("Picker");
    expect(running.has("Picker")).toBe(false);
  });

  it("a host never stops an overlay it did not launch", () => {
    const { scene, running } = fakeScene();
    running.add("Picker");
    hostOfScene(scene).stopOwn("Picker");
    expect(running.has("Picker")).toBe(true);
  });

  it("an old visit's host cannot stop the overlay the next visit launched", () => {
    const { scene, running } = fakeScene();
    const first = new RouteVisit();
    const old = visitScreenHost(hostOfScene(scene), first);
    old.launch("Picker");
    // The page restarts over the same scene: the overlay is opened again by the new visit.
    const next = new RouteVisit();
    const current = visitScreenHost(hostOfScene(scene), next);
    current.launch("Picker");
    old.stopOwn("Picker");
    expect(running.has("Picker")).toBe(true);
    first.end();
    old.stopOwn("Picker");
    expect(running.has("Picker")).toBe(true);
    current.stopOwn("Picker");
    expect(running.has("Picker")).toBe(false);
  });

  it("the scene host behind a visit cannot stop the visit's overlay", () => {
    const { scene, running } = fakeScene();
    const behind = hostOfScene(scene);
    const visit = new RouteVisit();
    visitScreenHost(behind, visit).launch("Picker");
    behind.stopOwn("Picker");
    expect(running.has("Picker")).toBe(true);
  });

  it("an ended visit gives up its overlays without closing them, but a teardown can still stop one", () => {
    const { scene, running } = fakeScene();
    const visit = new RouteVisit();
    const host = visitScreenHost(hostOfScene(scene), visit);
    host.launch("Kept");
    host.launch("Notice");
    host.onEnd(() => host.stopOwn("Notice"));
    visit.end();
    expect(running.has("Kept")).toBe(true);
    expect(running.has("Notice")).toBe(false);
    host.stopOwn("Kept");
    expect(running.has("Kept")).toBe(true);
  });

  it("launching an overlay that is already up keeps the new claim through Phaser's restart", () => {
    const { scene, running } = fakeScene();
    // An overlay scene with its own events: a launch of a running scene shuts the old run down, then starts it again.
    const handlers = new Map<string, (() => void)[]>();
    const emit = (event: string): void => {
      const list = handlers.get(event) ?? [];
      handlers.delete(event);
      for (const fn of list) fn();
    };
    const overlay = {
      sys: { isActive: () => running.has("Inspect"), isPaused: () => false, isSleeping: () => false },
      events: {
        once: (event: string, fn: () => void) => void handlers.set(event, [...(handlers.get(event) ?? []), fn]),
      },
    };
    const raw = scene as unknown as {
      scene: { launch: (key: string) => void; manager: { getScene: (key: string) => unknown } };
    };
    raw.scene.manager.getScene = (key) => (key === "Inspect" ? overlay : null);
    // Phaser queues a launch for the next step.
    const queue: (() => void)[] = [];
    const step = (): void => {
      for (const op of queue.splice(0)) op();
    };
    raw.scene.launch = (key) => {
      const ticket = currentLaunchTicket();
      queue.push(() => {
        if (ticket && !ticket.use()) return;
        if (running.has(key)) emit("shutdown");
        running.add(key);
        emit("start");
      });
    };
    const host = visitScreenHost(hostOfScene(scene), new RouteVisit());
    host.launch("Inspect");
    step();
    // Launched again while it is up (an inspect pressed twice).
    host.launch("Inspect");
    step();
    host.stopOwn("Inspect");
    expect(running.has("Inspect")).toBe(false);
    // The restarted overlay closing still ends the claim: a later open by someone else is not this host's to stop.
    host.launch("Inspect");
    step();
    host.launch("Inspect");
    step();
    emit("shutdown");
    host.stopOwn("Inspect");
    expect(running.has("Inspect")).toBe(true);
  });

  it("an ended visit launches nothing", () => {
    const { scene, running } = fakeScene();
    const visit = new RouteVisit();
    const host = visitScreenHost(hostOfScene(scene), visit);
    visit.end();
    host.launch("Picker");
    expect(running.has("Picker")).toBe(false);
  });
});

describe("holdInput", () => {
  it("an ended visit takes no input, but a teardown still gives it back", () => {
    const { scene } = fakeScene();
    const input = (scene as unknown as { input: { enabled: boolean } }).input;
    const visit = new RouteVisit();
    const host = visitScreenHost(hostOfScene(scene), visit);
    host.holdInput(true);
    host.onEnd(() => host.holdInput(false));
    visit.end();
    expect(input.enabled).toBe(true);
    host.holdInput(true);
    expect(input.enabled).toBe(true);
  });

  it("a dead visit's late release does not give back the input a newer visit of the same scene holds", () => {
    const { scene } = fakeScene();
    const input = (scene as unknown as { input: { enabled: boolean } }).input;
    const first = new RouteVisit();
    const a = visitScreenHost(hostOfScene(scene), first);
    a.holdInput(true);
    // The scene restarts for a new visit, which holds input for its own modal.
    first.end();
    const b = visitScreenHost(hostOfScene(scene), new RouteVisit());
    b.holdInput(true);
    // A's async `finally` runs now.
    a.holdInput(false);
    expect(input.enabled).toBe(false);
    b.holdInput(false);
    expect(input.enabled).toBe(true);
  });

  it("overlapping holds on one scene: A's teardown release leaves B's hold, and B's end gives the input back", () => {
    const { scene } = fakeScene();
    const input = (scene as unknown as { input: { enabled: boolean } }).input;
    const first = new RouteVisit();
    const second = new RouteVisit();
    const a = visitScreenHost(hostOfScene(scene), first);
    const b = visitScreenHost(hostOfScene(scene), second);
    a.holdInput(true);
    a.onEnd(() => a.holdInput(false));
    b.holdInput(true);
    first.end();
    expect(input.enabled, "B still holds").toBe(false);
    // B ends without giving its hold back: the visit's end does it.
    second.end();
    expect(input.enabled).toBe(true);
  });

  it("a release by a host that holds nothing changes nothing", () => {
    const { scene } = fakeScene();
    const input = (scene as unknown as { input: { enabled: boolean } }).input;
    const holder = hostOfScene(scene);
    holder.holdInput(true);
    const visit = new RouteVisit();
    const other = visitScreenHost(hostOfScene(scene), visit);
    other.holdInput(false);
    visit.end();
    expect(input.enabled).toBe(false);
    holder.holdInput(false);
    expect(input.enabled).toBe(true);
  });
});

describe("onceGame", () => {
  it("an event that never fires leaves no listener after the visit ends", () => {
    const { scene, bus } = fakeScene();
    const visit = new RouteVisit();
    const fn = vi.fn();
    visitScreenHost(hostOfScene(scene), visit).onceGame("closed", fn);
    expect(bus.count("closed")).toBe(1);
    visit.end();
    expect(bus.count("closed")).toBe(0);
    expect(visit.held).toBe(0);
    bus.emit("closed");
    expect(fn).not.toHaveBeenCalled();
  });

  it("fires once while the visit lasts and leaves nothing held", () => {
    const { scene, bus } = fakeScene();
    const visit = new RouteVisit();
    const fn = vi.fn();
    const host = visitScreenHost(hostOfScene(scene), visit);
    const held = visit.held;
    host.onceGame("closed", fn);
    bus.emit("closed");
    expect(fn).toHaveBeenCalledOnce();
    expect(visit.held).toBe(held);
  });

  it("the returned function removes the listener sooner", () => {
    const { scene, bus, shutdown } = fakeScene();
    const off = hostOfScene(scene).onceGame("closed", vi.fn());
    expect(bus.count("closed")).toBe(1);
    off();
    expect(bus.count("closed")).toBe(0);
    expect(shutdown.size).toBe(0);
  });

  it("a scene host's event firing drops its shutdown listener too", () => {
    const { scene, bus, shutdown } = fakeScene();
    const fn = vi.fn();
    hostOfScene(scene).onceGame("closed", fn);
    expect(shutdown.size).toBe(1);
    bus.emit("closed");
    expect(fn).toHaveBeenCalledOnce();
    expect(shutdown.size).toBe(0);
  });

  it("a scene host drops the listener when its scene shuts down", () => {
    const { scene, bus, shutdown } = fakeScene();
    hostOfScene(scene).onceGame("closed", vi.fn());
    for (const fn of [...shutdown]) fn();
    expect(bus.count("closed")).toBe(0);
  });
});
