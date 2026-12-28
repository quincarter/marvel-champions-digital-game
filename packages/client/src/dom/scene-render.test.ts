// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { SceneRender } from "./scene-render.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

/** An element that never finishes updating (a child not connected yet): the settle cannot succeed. */
function stuckPage(): HTMLElement {
  const page = document.createElement("div");
  Object.defineProperty(page, "updateComplete", { value: new Promise(() => undefined) });
  document.body.append(page);
  return page;
}

const plainPage = (): HTMLElement => {
  const page = document.createElement("div");
  document.body.append(page);
  return page;
};

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe("SceneRender", () => {
  it("calls done for a page that settled", async () => {
    const turns = new SceneRender();
    const done = vi.fn();
    turns.render(plainPage(), done);
    await vi.waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  });

  it("does not call done for a page that failed to settle", async () => {
    vi.useFakeTimers();
    const errors = vi.fn();
    const turns = new SceneRender(() => true, { timeoutMs: 100, onError: errors });
    const done = vi.fn();
    turns.render(stuckPage(), done);
    await vi.advanceTimersByTimeAsync(200);
    await flush();
    expect(errors).toHaveBeenCalledTimes(1);
    expect(done).not.toHaveBeenCalled();
  });

  it("tells a scene whose latest turn did not settle, so it can clear what it held while waiting", async () => {
    vi.useFakeTimers();
    const turns = new SceneRender(() => true, { timeoutMs: 100, onError: () => undefined });
    const done = vi.fn();
    const failed = vi.fn();
    turns.render(stuckPage(), done, failed);
    await vi.advanceTimersByTimeAsync(200);
    await flush();
    expect(failed).toHaveBeenCalledTimes(1);
    expect(done).not.toHaveBeenCalled();
    // A superseded turn says neither.
    const old = vi.fn();
    turns.render(stuckPage(), done, old);
    turns.render(plainPage(), () => undefined);
    await vi.advanceTimersByTimeAsync(200);
    await flush();
    expect(old).not.toHaveBeenCalled();
  });

  it("ends the previous wait at once when a newer render starts, and only the newer one finishes", async () => {
    vi.useFakeTimers();
    const errors = vi.fn();
    const turns = new SceneRender(() => true, { timeoutMs: 60_000, onError: errors });
    const first = vi.fn();
    const second = vi.fn();
    turns.render(stuckPage(), first);
    turns.render(plainPage(), second);
    await vi.advanceTimersByTimeAsync(50);
    await flush();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    // The obsolete wait was aborted, not left to run to its (here minute-long) timeout and report one.
    expect(errors).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cancel ends the turn in flight and a pending after() without closing, so a later turn still runs", async () => {
    const turns = new SceneRender();
    const old = vi.fn();
    turns.render(plainPage(), old);
    const step = vi.fn();
    const pending = turns.after(plainPage(), step);
    turns.cancel();
    expect(await pending).toBe(false);
    await flush();
    expect(old).not.toHaveBeenCalled();
    expect(step).not.toHaveBeenCalled();
    const fresh = vi.fn();
    turns.render(plainPage(), fresh);
    await vi.waitFor(() => expect(fresh).toHaveBeenCalledTimes(1));
  });

  it("runs nothing after close, and a rapid close then reopen finishes only the new turn", async () => {
    const turns = new SceneRender();
    const old = vi.fn();
    turns.render(plainPage(), old);
    turns.close();
    turns.reopen();
    const fresh = vi.fn();
    turns.render(plainPage(), fresh);
    await vi.waitFor(() => expect(fresh).toHaveBeenCalledTimes(1));
    expect(old).not.toHaveBeenCalled();
    turns.close();
    const late = vi.fn();
    turns.render(plainPage(), late);
    await flush();
    expect(late).not.toHaveBeenCalled();
  });

  it("ends a pending after() at once on a newer turn and on close, not at the settle timeout", async () => {
    vi.useFakeTimers();
    const errors = vi.fn();
    const turns = new SceneRender(() => true, { timeoutMs: 60_000, onError: errors });
    turns.render(plainPage(), () => undefined);
    const ran = vi.fn();
    const superseded = turns.after(stuckPage(), ran);
    turns.render(plainPage(), () => undefined);
    await vi.advanceTimersByTimeAsync(0);
    expect(await superseded).toBe(false);
    const closing = turns.after(stuckPage(), ran);
    turns.close();
    await vi.advanceTimersByTimeAsync(0);
    expect(await closing).toBe(false);
    expect(ran).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("reports a wiring callback that throws to one policy, and never rejects a promise nobody handles", async () => {
    const wiring = vi.fn();
    const turns = new SceneRender(() => true, { onWiringError: wiring });
    const boom = new Error("wire");
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    turns.render(plainPage(), () => {
      throw boom;
    });
    await vi.waitFor(() => expect(wiring).toHaveBeenCalledWith(boom));
    expect(
      await turns.after(plainPage(), () => {
        throw boom;
      }),
    ).toBe(false);
    expect(wiring).toHaveBeenCalledTimes(2);
    await flush();
    process.off("unhandledRejection", unhandled);
    expect(unhandled).not.toHaveBeenCalled();
    // A later turn still works after a throwing one.
    const done = vi.fn();
    turns.render(plainPage(), done);
    await vi.waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  });

  it("guards a later step the same way: not for a failed settle, a superseded turn or a closed scene", async () => {
    vi.useFakeTimers();
    const turns = new SceneRender(() => true, { timeoutMs: 100, onError: () => undefined });
    const ran = vi.fn();
    const stuck = turns.after(stuckPage(), ran);
    await vi.advanceTimersByTimeAsync(200);
    expect(await stuck).toBe(false);
    vi.useRealTimers();
    expect(await turns.after(plainPage(), ran)).toBe(true);
    expect(ran).toHaveBeenCalledTimes(1);
    const superseded = turns.after(plainPage(), ran);
    turns.render(plainPage(), () => undefined);
    expect(await superseded).toBe(false);
    turns.close();
    expect(await turns.after(plainPage(), ran)).toBe(false);
    expect(ran).toHaveBeenCalledTimes(1);
  });

  it("keeps a request through an overtaken turn and runs it once, after the next settled one is wired", async () => {
    const turns = new SceneRender();
    const ran: string[] = [];
    turns.next(() => ran.push("request"));
    turns.render(plainPage(), () => ran.push("overtaken"));
    turns.render(plainPage(), () => ran.push("wired"));
    await vi.waitFor(() => expect(ran).toEqual(["wired", "request"]));
    turns.render(plainPage(), () => ran.push("later"));
    await vi.waitFor(() => expect(ran).toEqual(["wired", "request", "later"]));
  });

  it("drops a request when its turn fails to settle, when it is taken back, and when the scene closes", async () => {
    vi.useFakeTimers();
    const turns = new SceneRender(() => true, { timeoutMs: 100, onError: () => undefined });
    const request = vi.fn();
    const settles = async (): Promise<void> => {
      const done = vi.fn();
      turns.render(plainPage(), done);
      await vi.advanceTimersByTimeAsync(50);
      await flush();
      expect(done).toHaveBeenCalledTimes(1);
    };
    turns.next(request);
    turns.render(stuckPage(), () => undefined);
    await vi.advanceTimersByTimeAsync(200);
    await settles();
    turns.next(request);
    turns.next(null);
    await settles();
    turns.next(request);
    turns.close();
    turns.reopen();
    await settles();
    expect(request).not.toHaveBeenCalled();
  });
});
