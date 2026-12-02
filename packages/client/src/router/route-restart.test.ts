// @vitest-environment happy-dom
import { html } from "lit";
import type Phaser from "phaser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../scenes/keys.js";
import { AppRouter } from "./app-router.js";
import "./mc-app.js";
import type { McApp } from "./mc-app.js";
import { McRoutePage } from "./route-page.js";
import { installSceneBridge, type SceneClasses } from "./scene-bridge.js";

vi.mock("../ui/transitions.js", () => ({ requestScreen: vi.fn(() => true) }));

class RestartPage extends McRoutePage {
  protected override createRenderRoot(): HTMLElement {
    return this;
  }
}
if (!customElements.get("mc-restart-page")) customElements.define("mc-restart-page", RestartPage);

/** Just enough of Phaser's `Systems`: the bridge wraps `start` and `wake` on this prototype. */
class FakeSystems {
  status: "off" | "running" | "sleeping" = "off";
  data: unknown;
  constructor(readonly settings: { key: string }) {}
  isActive(): boolean {
    return this.status === "running";
  }
  isPaused(): boolean {
    return false;
  }
  start(data?: unknown): void {
    this.status = "running";
    this.data = data;
  }
  wake(): void {
    this.status = "running";
  }
}

function rig() {
  const decks = new FakeSystems({ key: SCENES.decks });
  const scenes = [{ sys: decks }];
  const manager = {
    scenes,
    getScenes: (active: boolean) => scenes.filter((scene) => !active || scene.sys.isActive()),
    // A restart is a stop then a start, as Phaser's manager does it.
    start(key: string, data?: unknown) {
      const sys = scenes.find((scene) => scene.sys.settings.key === key)!.sys;
      sys.status = "off";
      sys.start(data);
    },
  };
  const classes = { ScenePlugin: class {}, Systems: FakeSystems } as unknown as SceneClasses;
  const game = { scene: manager } as unknown as Phaser.Game;
  return { decks, game, classes };
}

const undo: (() => void)[] = [];
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  for (const fn of undo.splice(0).reverse()) fn();
  vi.useRealTimers();
});

async function shell(): Promise<{ app: McApp; router: AppRouter; decks: FakeSystems; game: Phaser.Game }> {
  const { decks, game, classes } = rig();
  const router = new AppRouter(undefined);
  undo.push(installSceneBridge(game, router, classes));
  const app = document.createElement("mc-app");
  app.pages = new Map([["decks", () => html`<mc-restart-page></mc-restart-page>`]]);
  document.body.append(app);
  undo.push(() => app.remove(), app.follow(router));
  await app.updateComplete;
  return { app, router, decks, game };
}

const page = (app: McApp) => app.querySelector<RestartPage>("mc-restart-page");

describe("a scene-backed page and the router's visits", () => {
  it("is made afresh when the same screen restarts with new hand-off data, and the old visit's work stops", async () => {
    const { app, decks, game } = await shell();
    game.scene.start(SCENES.decks, { focusDeckId: "a" });
    await app.updateComplete;
    const first = page(app)!;
    expect(first).not.toBeNull();
    let release: (value: string) => void = () => {};
    const late = vi.fn();
    const timer = vi.fn();
    first.visit.then(new Promise<string>((resolve) => (release = resolve)), late);
    first.visit.setTimeout(timer, 100);

    game.scene.start(SCENES.decks, { focusDeckId: "b" });
    await app.updateComplete;
    const second = page(app)!;
    expect(decks.data).toEqual({ focusDeckId: "b" });
    expect(second).not.toBe(first);
    expect(first.isConnected).toBe(false);
    expect(first.visit.alive).toBe(false);
    expect(second.visit.alive).toBe(true);
    release("late");
    await vi.advanceTimersByTimeAsync(500);
    expect(late).not.toHaveBeenCalled();
    expect(timer).not.toHaveBeenCalled();
  });

  it("keeps the page when the screen that is up wakes", async () => {
    const { app, router, decks, game } = await shell();
    game.scene.start(SCENES.decks);
    await app.updateComplete;
    const first = page(app)!;
    const visit = router.visit;
    decks.status = "sleeping";
    decks.wake();
    await app.updateComplete;
    expect(router.visit).toBe(visit);
    expect(page(app)).toBe(first);
    expect(first.visit.alive).toBe(true);
  });
});
