import { afterEach, describe, expect, it, vi } from "vitest";
import { AppRouter } from "../../../router/app-router.js";
import { routeForScene, TITLE_ROUTE } from "../../../router/routes.js";
import { SCENES } from "../../keys.js";
import { requestAndAwaitCommit } from "./await-route-commit.js";

const env = {
  location: { pathname: "/", search: "", hash: "" },
  history: { state: null, replaceState: () => undefined },
};
const builder = routeForScene(SCENES.deckBuilder)!;
const decks = routeForScene(SCENES.decks)!;

afterEach(() => vi.useRealTimers());

describe("requestAndAwaitCommit", () => {
  it("does not resolve on an accepted fade, only when the target commits", async () => {
    const router = new AppRouter(env);
    let done: boolean | null = null;
    const running = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router }).then((one) => {
      done = one;
      return one;
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(done).toBeNull();
    router.commit(builder);
    expect(await running).toBe(true);
  });

  it("hears a start that commits before the request answers", async () => {
    const router = new AppRouter(env);
    const opened = await requestAndAwaitCommit(
      () => {
        router.commit(builder);
        return true;
      },
      SCENES.deckBuilder,
      { router },
    );
    expect(opened).toBe(true);
  });

  it("is false when the request is refused", async () => {
    const router = new AppRouter(env);
    expect(await requestAndAwaitCommit(() => false, SCENES.deckBuilder, { router })).toBe(false);
  });

  it("is false when another route wins the navigation", async () => {
    const router = new AppRouter(env);
    const running = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router });
    await Promise.resolve();
    router.commit(decks);
    expect(await running).toBe(false);
  });

  it("is false at once when the start fails for good, and keeps waiting through a slow but live start", async () => {
    vi.useFakeTimers();
    const router = new AppRouter(env);
    const slow = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router });
    let opened: boolean | null = null;
    void slow.then((value) => (opened = value));
    // A slow chunk: well past the old 15 s, still waiting, and the commit when it lands counts.
    await vi.advanceTimersByTimeAsync(30_000);
    expect(opened).toBeNull();
    router.commit(builder);
    expect(await slow).toBe(true);

    const failing = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router });
    await Promise.resolve();
    router.startFailed(SCENES.decks);
    router.startFailed(SCENES.deckBuilder);
    expect(await failing).toBe(false);
    vi.useRealTimers();
  });

  it("is false when the accepted start never commits nor fails, and leaves no listener", async () => {
    vi.useFakeTimers();
    const router = new AppRouter(env);
    const running = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router, timeoutMs: 500 });
    await vi.advanceTimersByTimeAsync(600);
    expect(await running).toBe(false);
    // The listener is gone: a later commit is heard by no one and throws nothing.
    router.commit(TITLE_ROUTE);
    router.commit(builder);
  });
});
