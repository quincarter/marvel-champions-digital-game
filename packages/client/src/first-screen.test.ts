import { describe, expect, it, vi } from "vitest";
import { AppRouter } from "./router/app-router.js";
import { routeForPath } from "./router/routes.js";
import { onFirstScreen } from "./first-screen.js";

/** A rig with Title's create and the frame as events the test fires by hand, and the real router for route changes. */
function rig() {
  const router = new AppRouter(undefined);
  let title: (() => void) | null = null;
  const frames: (() => void)[] = [];
  const run = vi.fn();
  onFirstScreen(
    {
      titleCreated: (cb) => (title = cb),
      routeChanged: (cb) => router.onChange(cb),
      afterFrame: (cb) => frames.push(cb),
    },
    run,
  );
  const frame = (): void => frames.splice(0).forEach((cb) => cb());
  return { router, run, frame, createTitle: () => title?.() };
}

describe("app-wide startup runs once, on the first usable screen", () => {
  it("a cold start into a screen other than Title runs it once, after a frame", () => {
    const { router, run, frame } = rig();
    router.commit(routeForPath("/decks")!);
    expect(run).not.toHaveBeenCalled();
    frame();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("visiting Title afterwards does not run it again", () => {
    const { router, run, frame, createTitle } = rig();
    router.commit(routeForPath("/online")!);
    frame();
    createTitle();
    router.commit(routeForPath("/")!);
    frame();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("Title first runs it once, and later screens do not run it again", () => {
    const { router, run, frame, createTitle } = rig();
    createTitle();
    frame();
    router.commit(routeForPath("/decks")!);
    router.commit(routeForPath("/stats")!);
    frame();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("two triggers before the frame still schedule one run", () => {
    const { router, run, frame, createTitle } = rig();
    createTitle();
    router.commit(routeForPath("/decks")!);
    frame();
    expect(run).toHaveBeenCalledTimes(1);
  });
});
