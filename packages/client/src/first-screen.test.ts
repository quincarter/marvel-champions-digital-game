import { describe, expect, it, vi } from "vitest";
import { AppRouter } from "./router/app-router.js";
import { routeForPath } from "./router/routes.js";
import { onFirstScreen } from "./first-screen.js";

/**
 * A rig with Title's create, each routed scene's create and the frame as events the test fires by hand, and the real router
 * for route changes.
 */
function rig() {
  const router = new AppRouter(undefined);
  let title: (() => void) | null = null;
  const created = new Set<string>();
  const waiting = new Map<string, (() => void)[]>();
  const frames: (() => void)[] = [];
  const run = vi.fn();
  onFirstScreen(
    {
      titleCreated: (cb) => (title = cb),
      routeChanged: (cb) => router.onChange((change) => cb(change.route.scene)),
      sceneCreated: (scene, cb) => {
        if (created.has(scene)) cb();
        else waiting.set(scene, [...(waiting.get(scene) ?? []), cb]);
      },
      afterFrame: (cb) => frames.push(cb),
    },
    run,
  );
  const frame = (): void => frames.splice(0).forEach((cb) => cb());
  const create = (path: string): void => {
    const scene = routeForPath(path)!.scene;
    created.add(scene);
    for (const cb of waiting.get(scene) ?? []) cb();
    waiting.delete(scene);
  };
  const commit = (path: string): void => router.commit(routeForPath(path)!);
  return { commit, create, run, frame, createTitle: () => title?.() };
}

describe("app-wide startup runs once, on the first usable screen", () => {
  it("a cold start into a screen other than Title runs it once, after that screen is made and a frame drawn", () => {
    const { commit, create, run, frame } = rig();
    commit("/decks");
    // The route commits as the scene starts, before its chunk and pictures are in: nothing competes with its load yet.
    frame();
    expect(run).not.toHaveBeenCalled();
    create("/decks");
    expect(run).not.toHaveBeenCalled();
    frame();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("a screen made before its route is seen runs it at once (after a frame)", () => {
    const { commit, create, run, frame } = rig();
    create("/stats");
    commit("/stats");
    frame();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("a first screen that is never made does not hold it: the next one does", () => {
    const { commit, create, run, frame } = rig();
    commit("/decks");
    commit("/stats");
    create("/stats");
    frame();
    expect(run).toHaveBeenCalledTimes(1);
    create("/decks");
    frame();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("visiting Title afterwards does not run it again", () => {
    const { commit, create, run, frame, createTitle } = rig();
    commit("/online");
    create("/online");
    frame();
    createTitle();
    commit("/");
    frame();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("Title first runs it once, and later screens do not run it again", () => {
    const { commit, create, run, frame, createTitle } = rig();
    createTitle();
    frame();
    commit("/decks");
    create("/decks");
    commit("/stats");
    create("/stats");
    frame();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("two triggers before the frame still schedule one run", () => {
    const { commit, create, run, frame, createTitle } = rig();
    createTitle();
    commit("/decks");
    create("/decks");
    frame();
    expect(run).toHaveBeenCalledTimes(1);
  });
});
