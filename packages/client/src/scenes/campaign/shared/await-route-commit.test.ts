import { afterEach, describe, expect, it, vi } from "vitest";
import { AppRouter } from "../../../router/app-router.js";
import { isStartAbandoned, isStartCancelled, markStartQueued } from "../../../router/cancelled-starts.js";
import { holdReadyForPage, noteStartReady, pageFailed, pageReady } from "../../../router/start-acks.js";
import { routeForScene, TITLE_ROUTE } from "../../../router/routes.js";
import { SCENES } from "../../keys.js";
import { requestAndAwaitCommit } from "./await-route-commit.js";

const env = {
  location: { pathname: "/", search: "", hash: "" },
  history: { state: null, replaceState: () => undefined },
};
const builder = routeForScene(SCENES.deckBuilder)!;
const decks = routeForScene(SCENES.decks)!;
const fresh = (): object => ({});
/** A start that committed and whose scene's create returned (the bridge's two signals). */
const opens = (router: AppRouter, data: object): void => {
  router.commit(builder, "start", data);
  noteStartReady(data);
};

afterEach(() => vi.useRealTimers());

describe("requestAndAwaitCommit", () => {
  it("a start already in Phaser's queue is not taken back: past the deadline or another commit, it waits for its own", async () => {
    vi.useFakeTimers();
    const router = new AppRouter(env);
    const data = fresh();
    let opened: boolean | null = null;
    const running = requestAndAwaitCommit(
      () => {
        // The hand-over queued the source's stop and this start (the scene bridge marks it queued).
        markStartQueued(data);
        return true;
      },
      SCENES.deckBuilder,
      { router, data, timeoutMs: 500 },
    );
    void running.then((value) => (opened = value));
    await vi.advanceTimersByTimeAsync(600);
    router.commit(decks);
    await Promise.resolve();
    expect(opened).toBeNull();
    expect(isStartCancelled(data)).toBe(false);
    opens(router, data);
    expect(await running).toBe(true);
  });

  it("its own commit alone is not enough: true only once the destination reports ready, false if it fails after committing", async () => {
    const router = new AppRouter(env);
    const data = fresh();
    let done: boolean | null = null;
    const running = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router, data }).then(
      (one) => (done = one),
    );
    await Promise.resolve();
    router.commit(builder, "start", data);
    await Promise.resolve();
    await Promise.resolve();
    expect(done).toBeNull();
    // `create` threw after `Systems.start` committed: the bridge reports the failure by the same data.
    router.startFailed(SCENES.deckBuilder, data);
    expect(await running).toBe(false);

    const next = fresh();
    const second = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router, data: next });
    await Promise.resolve();
    router.commit(builder, "start", next);
    noteStartReady(next);
    expect(await second).toBe(true);
    // Another start's readiness is not this one's.
    const third = fresh();
    const other = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router, data: third });
    await Promise.resolve();
    noteStartReady(fresh());
    await Promise.resolve();
    router.commit(decks);
    expect(await other).toBe(false);
  });

  it("a queued start that then fails ends the wait false", async () => {
    const router = new AppRouter(env);
    const data = fresh();
    const running = requestAndAwaitCommit(
      () => {
        markStartQueued(data);
        return true;
      },
      SCENES.deckBuilder,
      { router, data },
    );
    await Promise.resolve();
    router.startFailed(SCENES.deckBuilder, data);
    expect(await running).toBe(false);
  });

  it("a page-drawn destination: committed and created is not enough, only the page's own ready opens it", async () => {
    const router = new AppRouter(env);
    const data = fresh();
    let done: boolean | null = null;
    const running = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router, data }).then(
      (one) => (done = one),
    );
    await Promise.resolve();
    // The scene's create held readiness for its page and returned; the bridge then reports nothing ready.
    holdReadyForPage(data);
    router.commit(builder, "start", data);
    await Promise.resolve();
    await Promise.resolve();
    expect(done).toBeNull();
    pageReady(data);
    expect(await running).toBe(true);

    // The page's initialization throws after the scene succeeded: the start failed.
    const next = fresh();
    const failing = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router, data: next });
    await Promise.resolve();
    holdReadyForPage(next);
    router.commit(builder, "start", next);
    pageFailed(next);
    // A late ready after the failure changes nothing.
    pageReady(next);
    expect(await failing).toBe(false);
  });

  it("a queued start whose create never comes ends the wait false one deadline later, and not before", async () => {
    vi.useFakeTimers();
    const router = new AppRouter(env);
    const data = fresh();
    let opened: boolean | null = null;
    const running = requestAndAwaitCommit(
      () => {
        markStartQueued(data);
        return true;
      },
      SCENES.deckBuilder,
      { router, data, timeoutMs: 500 },
    );
    void running.then((value) => (opened = value));
    await vi.advanceTimersByTimeAsync(600);
    router.commit(builder, "start", data);
    await vi.advanceTimersByTimeAsync(300);
    expect(opened).toBeNull();
    await vi.advanceTimersByTimeAsync(200);
    expect(await running).toBe(false);
    // Given up on for good before the caller rolls back: the destination, if it finishes later, leaves instead of opening.
    expect(isStartAbandoned(data)).toBe(true);
    // A readiness that comes after it gave up changes nothing.
    noteStartReady(data);
    expect(opened).toBe(false);
  });

  it("does not resolve on an accepted fade, only when the target commits", async () => {
    const router = new AppRouter(env);
    const data = fresh();
    let done: boolean | null = null;
    const running = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router, data }).then(
      (one) => {
        done = one;
        return one;
      },
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(done).toBeNull();
    opens(router, data);
    expect(await running).toBe(true);
  });

  it("hears a start that commits before the request answers", async () => {
    const router = new AppRouter(env);
    const data = fresh();
    const opened = await requestAndAwaitCommit(
      () => {
        opens(router, data);
        return true;
      },
      SCENES.deckBuilder,
      { router, data },
    );
    expect(opened).toBe(true);
  });

  it("is false when the request is refused, and cancels that start", async () => {
    const router = new AppRouter(env);
    const data = fresh();
    expect(await requestAndAwaitCommit(() => false, SCENES.deckBuilder, { router, data })).toBe(false);
    expect(isStartCancelled(data)).toBe(true);
  });

  it("is false when another route wins the navigation", async () => {
    const router = new AppRouter(env);
    const running = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, {
      router,
      data: fresh(),
    });
    await Promise.resolve();
    router.commit(decks);
    expect(await running).toBe(false);
  });

  it("is false at once when its own start fails for good, and keeps waiting through a slow but live start", async () => {
    vi.useFakeTimers();
    const router = new AppRouter(env);
    const slowData = fresh();
    const slow = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router, data: slowData });
    let opened: boolean | null = null;
    void slow.then((value) => (opened = value));
    // A slow chunk: well past the old 15 s, still waiting, and the commit when it lands counts.
    await vi.advanceTimersByTimeAsync(30_000);
    expect(opened).toBeNull();
    opens(router, slowData);
    expect(await slow).toBe(true);

    const data = fresh();
    const failing = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router, data });
    await Promise.resolve();
    router.startFailed(SCENES.decks, data);
    router.startFailed(SCENES.deckBuilder, data);
    expect(await failing).toBe(false);
    vi.useRealTimers();
  });

  it("two same-destination requests: only the commit carrying a request's own data opens it, and a stale failure of the first is not the second's", async () => {
    const router = new AppRouter(env);
    const first = fresh();
    const second = fresh();
    const settled: Record<string, boolean | undefined> = {};
    const one = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router, data: first }).then(
      (value) => (settled.first = value),
    );
    await Promise.resolve();
    // The first start dies for good (a stale failure) and then the second request begins.
    router.startFailed(SCENES.deckBuilder, first);
    await one;
    expect(settled.first).toBe(false);

    const two = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router, data: second }).then(
      (value) => (settled.second = value),
    );
    await Promise.resolve();
    await Promise.resolve();
    // The same failure arrives again, late (and one with no data at all): neither is the second request's.
    router.startFailed(SCENES.deckBuilder, first);
    router.startFailed(SCENES.deckBuilder);
    await Promise.resolve();
    expect(settled.second).toBeUndefined();
    opens(router, second);
    await two;
    expect(settled.second).toBe(true);
  });

  it("a start of the same scene with other hand-off data does not open this request", async () => {
    const router = new AppRouter(env);
    const mine = fresh();
    const someoneElses = fresh();
    const running = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, { router, data: mine });
    await Promise.resolve();
    router.commit(builder, "start", someoneElses);
    expect(await running).toBe(false);
    expect(isStartCancelled(mine)).toBe(true);
    expect(isStartCancelled(someoneElses)).toBe(false);
  });

  it("is false when the accepted start never commits nor fails, cancels it and leaves no listener", async () => {
    vi.useFakeTimers();
    const router = new AppRouter(env);
    const data = fresh();
    const running = requestAndAwaitCommit(() => Promise.resolve(true), SCENES.deckBuilder, {
      router,
      data,
      timeoutMs: 500,
    });
    await vi.advanceTimersByTimeAsync(600);
    expect(await running).toBe(false);
    expect(isStartCancelled(data)).toBe(true);
    // The listener is gone: a later commit is heard by no one and throws nothing.
    router.commit(TITLE_ROUTE);
    router.commit(builder, "start", data);
  });

  it("a request still preparing past the deadline: false at the deadline, and its late accept never activates", async () => {
    vi.useFakeTimers();
    const router = new AppRouter(env);
    const data = fresh();
    let release: () => void = () => undefined;
    const preload = new Promise<void>((resolve) => (release = resolve));
    let activated = false;
    // Stands in for `requestScreenAsync`: the chunk lands late, then it checks the cancellation before it fades and starts.
    const request = async (): Promise<boolean> => {
      await preload;
      if (isStartCancelled(data)) return false;
      activated = true;
      opens(router, data);
      return true;
    };
    const running = requestAndAwaitCommit(request, SCENES.deckBuilder, { router, data, timeoutMs: 500 });
    await vi.advanceTimersByTimeAsync(600);
    expect(await running).toBe(false);
    expect(isStartCancelled(data)).toBe(true);
    release();
    await vi.advanceTimersByTimeAsync(10);
    expect(activated).toBe(false);
  });

  it("a request that never resolves still settles false at the deadline", async () => {
    vi.useFakeTimers();
    const router = new AppRouter(env);
    const data = fresh();
    const running = requestAndAwaitCommit(() => new Promise<boolean>(() => undefined), SCENES.deckBuilder, {
      router,
      data,
      timeoutMs: 500,
    });
    await vi.advanceTimersByTimeAsync(600);
    expect(await running).toBe(false);
    expect(isStartCancelled(data)).toBe(true);
  });

  it("rejects when the request throws, with nothing left listening", async () => {
    const router = new AppRouter(env);
    const data = fresh();
    await expect(
      requestAndAwaitCommit(
        () => {
          throw new Error("boom");
        },
        SCENES.deckBuilder,
        { router, data },
      ),
    ).rejects.toThrow("boom");
    expect(isStartCancelled(data)).toBe(true);
  });
});
