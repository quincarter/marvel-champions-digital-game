import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { installDrainTracker, stopAndDrain, type DrainTarget } from "./async-drain.js";

/**
 * A browser-like window over Node's timers: numeric ids shared by timeouts and intervals, callbacks called with the
 * window as `this` and the extra arguments, a string handler run as code. The "native" side of the parity tests.
 */
function fakeWindow(fetchImpl?: DrainTarget["fetch"]) {
  let next = 1;
  const handles = new Map<number, ReturnType<typeof setTimeout>>();
  const w = { ran: [] as string[] } as DrainTarget & { ran: string[] };
  w.setTimeout = function (handler: TimerHandler, timeout?: number, ...args: unknown[]): number {
    const id = next++;
    handles.set(
      id,
      setTimeout(() => {
        handles.delete(id);
        if (typeof handler === "function") Reflect.apply(handler, w, args);
        else w.ran.push(handler);
      }, timeout),
    );
    return id;
  } as DrainTarget["setTimeout"];
  w.clearTimeout = (id) => {
    if (id === undefined) return;
    clearTimeout(handles.get(id));
    handles.delete(id);
  };
  w.clearInterval = w.clearTimeout;
  if (fetchImpl) w.fetch = fetchImpl;
  return w;
}

const tick = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** What a scenario sees of a window's timers, to compare a wrapped window with a native one. */
async function timerBehaviour(w: DrainTarget & { ran: string[] }) {
  const seen: unknown[] = [];
  const first = w.setTimeout(
    function (this: unknown, a: unknown, b: unknown) {
      seen.push(this === w, a, b);
    },
    5,
    "a",
    2,
  );
  const second = w.setTimeout(() => seen.push("cancelled by clearTimeout"), 5);
  const third = w.setTimeout(() => seen.push("cancelled by clearInterval"), 5);
  w.clearTimeout(second);
  w.clearInterval!(third);
  w.setTimeout("string handler" as unknown as TimerHandler, 5);
  w.clearTimeout(w.setTimeout(() => seen.push("long"), 6000));
  await tick(30);
  return { ids: [typeof first, second - first, third - second], seen, ran: w.ran };
}

describe("installDrainTracker", () => {
  const natives: { proto: Record<string, unknown>; saved: Record<string, unknown> }[] = [];
  afterEach(() => {
    for (const { proto, saved } of natives.splice(0)) Object.assign(proto, saved);
  });
  const trackResponses = () => {
    const proto = Response.prototype as unknown as Record<string, unknown>;
    natives.push({
      proto,
      saved: { json: proto.json, text: proto.text, arrayBuffer: proto.arrayBuffer, blob: proto.blob },
    });
    return Response;
  };

  it("leaves a timer's receiver, arguments, ids and cancelling as the native ones", async () => {
    const native = await timerBehaviour(fakeWindow());
    const wrapped = fakeWindow();
    installDrainTracker(wrapped);
    expect(await timerBehaviour(wrapped)).toEqual(native);
    expect(native.seen).toEqual([true, "a", 2]);
    expect(native.ran).toEqual(["string handler"]);
  });

  it("waits for a timer that an old timer schedules, though it was armed after the reset began", async () => {
    const w = fakeWindow();
    const drain = installDrainTracker(w);
    const log: string[] = [];
    w.setTimeout(() => w.setTimeout(() => log.push("the second timer wrote"), 40), 10);
    drain.markOld();
    await drain.drained(1000);
    expect(log).toEqual(["the second timer wrote"]);
  });

  it("does not wait for a timer that new work arms after the reset began", async () => {
    const w = fakeWindow();
    const drain = installDrainTracker(w);
    drain.markOld();
    const id = w.setTimeout(() => undefined, 300);
    await drain.drained(50);
    expect(drain.pending().timers).toBe(1);
    w.clearTimeout(id);
  });

  it("follows an old fetch to the end of reading its body and the code awaiting it", async () => {
    const log: string[] = [];
    // Headers at once, the body 60 ms later.
    const slowBody = () =>
      Promise.resolve(
        new Response(
          new ReadableStream({
            start(controller) {
              setTimeout(() => {
                controller.enqueue(new TextEncoder().encode('{"late":true}'));
                controller.close();
              }, 60);
            },
          }),
        ),
      );
    const w = fakeWindow(slowBody);
    const drain = installDrainTracker(w, { response: trackResponses() });
    void w.fetch!("/settings")
      .then((response) => response.json())
      .then((body) => log.push(`wrote ${JSON.stringify(body)}`));
    drain.markOld();
    await drain.drained(1000);
    expect(log).toEqual(['wrote {"late":true}']);
  });

  it("follows a body read that started before the reset, to the write that follows it", async () => {
    const log: string[] = [];
    let finishBody = (): void => undefined;
    const streamed = () =>
      Promise.resolve(
        new Response(
          new ReadableStream({
            start(controller) {
              finishBody = () => {
                controller.enqueue(new TextEncoder().encode('{"late":true}'));
                controller.close();
              };
            },
          }),
        ),
      );
    const w = fakeWindow(streamed);
    const drain = installDrainTracker(w, { response: trackResponses() });
    // Headers in and the body read started, all before the reset: the screen is awaiting the body when it is stopped.
    const response = await w.fetch!("/settings");
    await tick(5);
    const reading = response.json().then((body) => log.push(`wrote ${JSON.stringify(body)}`));
    drain.markOld();
    const drained = drain.drained(1000);
    setTimeout(finishBody, 40);
    await drained;
    expect(log).toEqual(['wrote {"late":true}']);
    await reading;
  });

  it("drains after the last pass too: a write armed while the final pass finds no screen still lands first", async () => {
    const w = fakeWindow();
    const drain = installDrainTracker(w);
    const log: string[] = [];
    let screens = ["Title"];
    let passes = 0;
    await stopAndDrain(
      drain,
      {
        stopAll: async () => {
          passes++;
          const stopped = screens;
          screens = [];
          // The final pass stops nothing, and something still arms a write while it runs.
          if (stopped.length === 0) w.setTimeout(() => log.push("written in the final pass"), 40);
          return stopped;
        },
        settle: async () => {
          await tick(1);
        },
        anyRunning: () => screens.length > 0,
      },
      1000,
    );
    expect(passes).toBe(2);
    expect(log).toEqual(["written in the final pass"]);
  });

  it("stops a screen that old work opens, and drains again", async () => {
    const w = fakeWindow();
    const drain = installDrainTracker(w);
    let screens = ["Title"];
    const stops: string[][] = [];
    w.setTimeout(() => (screens = ["Credits"]), 20);
    await stopAndDrain(
      drain,
      {
        stopAll: async () => {
          stops.push(screens);
          screens = [];
          return stops.at(-1)!;
        },
        settle: async () => {
          await tick(1);
        },
        anyRunning: () => screens.length > 0,
      },
      1000,
    );
    expect(stops).toEqual([["Title"], ["Credits"], []]);
  });

  it("rejects, naming the work, when old work outlasts the limit", async () => {
    const w = fakeWindow();
    const drain = installDrainTracker(w);
    const id = w.setTimeout(() => undefined, 400);
    drain.markOld();
    await expect(drain.drained(30)).rejects.toThrow(/a 400 ms timer/);
    w.clearTimeout(id);
  });

  it("waits for an old IndexedDB transaction, and for one its completion opens", async () => {
    const w = fakeWindow();
    const drain = installDrainTracker(w, { idbDatabase: IDBDatabase });
    const db = await new Promise<IDBDatabase>((resolve) => {
      const open = indexedDB.open("mc-drain-test", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("rows");
      open.onsuccess = () => resolve(open.result);
    });
    const log: string[] = [];
    const tx = db.transaction("rows", "readwrite");
    tx.objectStore("rows").put({ first: true }, "a");
    tx.oncomplete = () => {
      const next = db.transaction("rows", "readwrite");
      next.objectStore("rows").put({ second: true }, "b");
      next.oncomplete = () => log.push("second transaction done");
    };
    drain.markOld();
    await drain.drained(1000);
    expect(log).toEqual(["second transaction done"]);
    db.close();
  });
});
