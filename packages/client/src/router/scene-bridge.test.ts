import { afterEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { SCENES } from "../scenes/keys.js";
import { onSceneLifecycle } from "../services/scene-lifecycle.js";
import { AppRouter } from "./app-router.js";
import { routeForPath } from "./routes.js";
import { installSceneBridge, type SceneClasses } from "./scene-bridge.js";

const requestScreen = vi.hoisted(() => vi.fn<(...args: unknown[]) => boolean>());
vi.mock("../ui/transitions.js", () => ({ requestScreen }));

type Status = "off" | "running" | "paused" | "sleeping";

/** Just enough of Phaser's scene lifecycle: a queue the step flushes, and `Systems.start` / `wake` on a prototype. */
class FakeSystems {
  status: Status = "off";
  constructor(readonly settings: { key: string }) {}
  isActive = (): boolean => this.status === "running";
  isPaused = (): boolean => this.status === "paused";
  start(): void {
    this.status = "running";
  }
  wake(): void {
    this.status = "running";
  }
}

class FakeScenes {
  readonly scenes: { sys: FakeSystems }[] = [];
  readonly queue: (() => void)[] = [];
  failing = new Set<string>();
  add(key: string, status: Status = "off"): void {
    const sys = new FakeSystems({ key });
    sys.status = status;
    this.scenes.push({ sys });
  }
  get(key: string): FakeSystems {
    return this.scenes.find((scene) => scene.sys.settings.key === key)!.sys;
  }
  getScenes(active: boolean): { sys: FakeSystems }[] {
    return this.scenes.filter((scene) => !active || scene.sys.isActive());
  }
  startNow(key: string): void {
    if (this.failing.has(key)) throw new Error(`cannot start ${key}`);
    this.get(key).start();
  }
  start(key: string): void {
    this.startNow(key);
  }
  flush(): void {
    for (const op of this.queue.splice(0)) op();
  }
}

function rig() {
  const manager = new FakeScenes();
  class Plugin {
    constructor(readonly key: string) {}
    start(key?: string, _data?: object): void {
      const target = key ?? this.key;
      manager.queue.push(() => {
        manager.get(this.key).status = "off";
        manager.startNow(target);
      });
    }
    launch(key: string): void {
      manager.queue.push(() => manager.startNow(key));
    }
    run(key: string): void {
      manager.queue.push(() => manager.startNow(key));
    }
    switch(key: string): void {
      manager.queue.push(() => {
        manager.get(this.key).status = "sleeping";
        const target = manager.get(key);
        if (target.status === "sleeping") target.wake();
        else target.start();
      });
    }
  }
  const classes = { ScenePlugin: Plugin, Systems: FakeSystems } as unknown as SceneClasses;
  const game = { scene: manager } as unknown as Phaser.Game;
  return { manager, Plugin, classes, game };
}

const fresh = () => new AppRouter(undefined);

afterEach(() => requestScreen.mockReset());

describe("the scene bridge commits a route when its scene starts", () => {
  it("not before: a queued start has not committed until the step runs it", () => {
    const { manager, Plugin, classes, game } = rig();
    for (const key of [SCENES.title, SCENES.decks]) manager.add(key);
    manager.get(SCENES.title).status = "running";
    const router = fresh();
    installSceneBridge(game, router, classes);
    new Plugin(SCENES.title).start(SCENES.decks);
    expect(router.current.id).toBe("title");
    manager.flush();
    expect(router.current.id).toBe("decks");
  });

  it("never, for a start that fails", () => {
    const { manager, Plugin, classes, game } = rig();
    for (const key of [SCENES.title, SCENES.decks]) manager.add(key);
    manager.get(SCENES.title).status = "running";
    manager.failing.add(SCENES.decks);
    const router = fresh();
    installSceneBridge(game, router, classes);
    new Plugin(SCENES.title).start(SCENES.decks);
    expect(() => manager.flush()).toThrow();
    expect(router.current.id).toBe("title");
  });

  it("when a deferred start (the scene loader's wait on a chunk) finally runs", async () => {
    const { manager, Plugin, classes, game } = rig();
    for (const key of [SCENES.title, SCENES.extras]) manager.add(key);
    manager.get(SCENES.title).status = "running";
    const router = fresh();
    installSceneBridge(game, router, classes);
    const plugin = new Plugin(SCENES.title);
    // The loader sits below the bridge and defers the call behind an import.
    const queued = plugin.start.bind(plugin);
    await Promise.resolve();
    expect(router.current.id).toBe("title");
    queued(SCENES.extras);
    manager.flush();
    expect(router.current.id).toBe("extras");
  });

  it("for a switch, which sleeps the screen it leaves", () => {
    const { manager, Plugin, classes, game } = rig();
    for (const key of [SCENES.title, SCENES.credits]) manager.add(key);
    manager.get(SCENES.title).status = "running";
    const router = fresh();
    installSceneBridge(game, router, classes);
    new Plugin(SCENES.title).switch(SCENES.credits);
    manager.flush();
    expect(router.current.id).toBe("credits");
    // And back: the sleeping screen wakes rather than starts.
    new Plugin(SCENES.credits).switch(SCENES.title);
    manager.flush();
    expect(router.current.id).toBe("title");
  });

  it("not for a routed scene launched or run over a screen that stays up (an overlay)", () => {
    const { manager, Plugin, classes, game } = rig();
    for (const key of [SCENES.title, SCENES.playerStats]) manager.add(key);
    manager.get(SCENES.title).status = "running";
    const router = fresh();
    installSceneBridge(game, router, classes);
    new Plugin(SCENES.title).launch(SCENES.playerStats);
    manager.flush();
    expect(router.current.id).toBe("title");
    manager.get(SCENES.playerStats).status = "off";
    new Plugin(SCENES.title).run(SCENES.playerStats);
    manager.flush();
    expect(router.current.id).toBe("title");
    // Started as a screen of its own (the caller stops first), it commits.
    manager.get(SCENES.playerStats).status = "off";
    new Plugin(SCENES.title).start(SCENES.playerStats);
    manager.flush();
    expect(router.current.id).toBe("stats");
  });

  it("for a direct game.scene.start, whatever else is up", () => {
    const { manager, classes, game } = rig();
    for (const key of [SCENES.title, SCENES.board]) manager.add(key);
    manager.get(SCENES.title).status = "running";
    const router = fresh();
    installSceneBridge(game, router, classes);
    manager.start(SCENES.board);
    expect(router.current.id).toBe("table");
  });

  it("ignores scenes that are not routed", () => {
    const { manager, Plugin, classes, game } = rig();
    for (const key of [SCENES.title, SCENES.settings]) manager.add(key);
    manager.get(SCENES.title).status = "running";
    const router = fresh();
    installSceneBridge(game, router, classes);
    new Plugin(SCENES.title).launch(SCENES.settings);
    manager.flush();
    expect(router.current.id).toBe("title");
  });

  it("wakes the loop on every queued operation", () => {
    const { manager, Plugin, classes, game } = rig();
    manager.add(SCENES.title);
    manager.get(SCENES.title).status = "running";
    const wake = vi.fn();
    installSceneBridge(game, fresh(), classes, wake);
    const plugin = new Plugin(SCENES.title);
    plugin.start(SCENES.title);
    plugin.launch(SCENES.settings);
    expect(wake).toHaveBeenCalledTimes(2);
  });
});

describe("the scene lifecycle signal", () => {
  it("hooks create only for a start: sleep and wake cycles leave no create listeners behind", () => {
    const { manager, classes, game } = rig();
    // A Systems class of this test's own, with its own start and wake, so no other test's install has wrapped them.
    class Systems extends FakeSystems {
      events = { once: (event: string, fn: () => void) => void (event === "create" && creates.push(fn)) };
      override start(): void {
        this.status = "running";
      }
      override wake(): void {
        this.status = "running";
      }
    }
    const creates: (() => void)[] = [];
    const sys = new Systems({ key: SCENES.decks });
    manager.scenes.push({ sys });
    const undo = installSceneBridge(game, fresh(), { ...classes, Systems } as unknown as SceneClasses);
    for (let i = 0; i < 5; i++) {
      sys.status = "sleeping";
      sys.wake();
    }
    expect(creates).toHaveLength(0);
    sys.status = "off";
    sys.start();
    const heard = vi.fn();
    const off = onSceneLifecycle(heard);
    for (const fn of creates.splice(0)) fn();
    off();
    undo();
    expect(heard).toHaveBeenCalledOnce();
  });
});

describe("a route drawn by a page", () => {
  it("opens the page when its scene key is started, stopping the caller, with the data", () => {
    const { manager, Plugin, classes, game } = rig();
    for (const key of [SCENES.title, SCENES.decks]) manager.add(key);
    manager.get(SCENES.decks).status = "running";
    const router = fresh();
    router.registerPage(routeForPath("/")!);
    const opened: object[] = [];
    router.onChange((change) => opened.push({ id: change.route.id, data: router.pageData }));
    installSceneBridge(game, router, classes);
    (Plugin.prototype as unknown as { stop: () => void }).stop = function (this: { key: string }) {
      manager.queue.push(() => (manager.get(this.key).status = "off"));
    };
    new Plugin(SCENES.decks).start(SCENES.title, { replayProblem: "x" });
    manager.flush();
    expect(opened).toEqual([{ id: "title", data: { replayProblem: "x" } }]);
    expect(manager.get(SCENES.decks).status).toBe("off");
    // No scene was started for it.
    expect(manager.get(SCENES.title).status).toBe("off");
  });

  it("replaces the screen that is up for a direct start on the manager", () => {
    const { manager, classes, game } = rig();
    for (const key of [SCENES.title, SCENES.decks]) manager.add(key);
    manager.get(SCENES.decks).status = "running";
    const router = fresh();
    router.registerPage(routeForPath("/")!);
    (manager as unknown as { stop: (key: string) => void }).stop = (key) => (manager.get(key).status = "off");
    installSceneBridge(game, router, classes);
    manager.start(SCENES.title);
    expect(router.current.id).toBe("title");
    expect(manager.get(SCENES.decks).status).toBe("off");
  });

  it("leaves a route with no page registered to its scene", () => {
    const { manager, Plugin, classes, game } = rig();
    for (const key of [SCENES.title, SCENES.decks]) manager.add(key);
    manager.get(SCENES.title).status = "running";
    const router = fresh();
    installSceneBridge(game, router, classes);
    new Plugin(SCENES.title).start(SCENES.decks);
    manager.flush();
    expect(router.current.id).toBe("decks");
  });
});

describe("entry points", () => {
  it("commits a start with no key (a screen restarting itself) and wakes the loop", () => {
    const { manager, Plugin, classes, game } = rig();
    manager.add(SCENES.decks);
    manager.get(SCENES.decks).status = "running";
    const router = fresh();
    const wake = vi.fn();
    installSceneBridge(game, router, classes, wake);
    new Plugin(SCENES.decks).start();
    expect(wake).toHaveBeenCalledTimes(1);
    manager.flush();
    expect(router.current.id).toBe("decks");
  });

  it("notes a start made straight on the manager, and wakes the loop", () => {
    const { manager, classes, game } = rig();
    manager.add(SCENES.credits);
    const router = fresh();
    const wake = vi.fn();
    installSceneBridge(game, router, classes, wake);
    manager.start(SCENES.credits);
    expect(wake).toHaveBeenCalledTimes(1);
    expect(router.current.id).toBe("credits");
  });

  it("tells listeners once when a requested route's scene starts: the echo is not a second change", () => {
    const { manager, Plugin, classes, game } = rig();
    for (const key of [SCENES.title, SCENES.decks]) manager.add(key);
    manager.get(SCENES.title).status = "running";
    const router = fresh();
    installSceneBridge(game, router, classes);
    const seen: string[] = [];
    router.onChange((change) => seen.push(change.route.id));
    requestScreen.mockImplementationOnce(() => {
      new Plugin(SCENES.title).start(SCENES.decks);
      return true;
    });
    expect(router.navigate(routeForPath("/decks")!)).toBe(true);
    manager.flush();
    expect(seen).toEqual(["decks"]);
    // The screen restarting itself is a real start: a new visit of the same route, which the shell remounts for.
    new Plugin(SCENES.decks).start(SCENES.decks);
    manager.flush();
    expect(seen).toEqual(["decks", "decks"]);
  });

  it("commits a wake as no change when the woken screen is already the current route", () => {
    const { manager, classes, game } = rig();
    manager.add(SCENES.decks);
    const router = fresh();
    installSceneBridge(game, router, classes);
    const seen: number[] = [];
    router.onChange((change) => seen.push(change.visit));
    game.scene.start(SCENES.decks);
    manager.get(SCENES.decks).status = "sleeping";
    manager.get(SCENES.decks).wake();
    expect(seen).toEqual([1]);
    expect(router.current.id).toBe("decks");
  });
});

describe("the bridge as the router's driver", () => {
  it("opens a requested route from the screen that is up, and reports what requestScreen answered", () => {
    const { manager, classes, game } = rig();
    manager.add(SCENES.title);
    manager.get(SCENES.title).status = "running";
    const router = fresh();
    installSceneBridge(game, router, classes);
    requestScreen.mockReturnValueOnce(true).mockReturnValueOnce(false);
    expect(router.navigate(routeForPath("/decks")!, { a: 1 })).toBe(true);
    expect(router.navigate(routeForPath("/extras")!)).toBe(false);
    expect(requestScreen.mock.calls[0]?.slice(1)).toEqual([SCENES.decks, { a: 1 }]);
    expect(router.pending?.route.id).toBe("decks");
    expect(router.current.id).toBe("title");
  });
});

describe("the driver's source screen", () => {
  it("is the committed route's scene, not the first running routed scene, after a direct start beside another", () => {
    const { manager, classes, game } = rig();
    for (const key of [SCENES.title, SCENES.decks]) manager.add(key);
    manager.get(SCENES.title).status = "running";
    const router = fresh();
    installSceneBridge(game, router, classes);
    // A forced manager start commits Decks while Title (first in iteration order) is still running.
    manager.start(SCENES.decks);
    expect(router.current.id).toBe("decks");
    expect(manager.get(SCENES.title).status).toBe("running");
    requestScreen.mockReturnValueOnce(true);
    expect(router.navigate(routeForPath("/extras")!)).toBe(true);
    const from = requestScreen.mock.calls[0]?.[0] as { sys: FakeSystems };
    expect(from.sys.settings.key).toBe(SCENES.decks);
  });

  it("falls back to a running routed scene when the committed one is not running", () => {
    const { manager, classes, game } = rig();
    for (const key of [SCENES.title, SCENES.decks]) manager.add(key);
    manager.get(SCENES.title).status = "running";
    const router = fresh();
    installSceneBridge(game, router, classes);
    manager.start(SCENES.decks);
    manager.get(SCENES.decks).status = "sleeping";
    requestScreen.mockReturnValueOnce(true);
    router.navigate(routeForPath("/extras")!);
    const from = requestScreen.mock.calls[0]?.[0] as { sys: FakeSystems };
    expect(from.sys.settings.key).toBe(SCENES.title);
  });
});

describe("teardown", () => {
  it("restores every prototype, and a second install over a destroyed game stacks nothing", () => {
    const { manager, Plugin, classes, game } = rig();
    manager.add(SCENES.title);
    const originals = { start: Plugin.prototype.start, sysStart: FakeSystems.prototype.start };
    const wakes = vi.fn();
    const first = installSceneBridge(game, fresh(), classes, wakes);
    first();
    expect(Plugin.prototype.start).toBe(originals.start);
    expect(FakeSystems.prototype.start).toBe(originals.sysStart);
    const router = fresh();
    const second = installSceneBridge(game, router, classes, wakes);
    manager.get(SCENES.title).status = "running";
    new Plugin(SCENES.title).start(SCENES.title);
    expect(wakes).toHaveBeenCalledTimes(1);
    second();
    first();
    expect(Plugin.prototype.start).toBe(originals.start);
    expect(router.navigate(routeForPath("/decks")!)).toBe(false);
  });
});
