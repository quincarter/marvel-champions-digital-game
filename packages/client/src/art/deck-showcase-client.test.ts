import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  heldPicture,
  SHOWCASE_TIMEOUT_MS,
  startShowcase,
  type ShowcaseDeps,
  type ShowcasePicture,
} from "./deck-showcase-client.js";
import type { ShowcaseReply, ShowcaseRequest } from "./deck-showcase-protocol.js";
import type { ShowcaseSpec } from "../view/deck-showcase-model.js";

/** A stand-in worker: records what it is sent, answers when the test says, and knows whether it was ended. */
class FakeWorker {
  sent: ShowcaseRequest[] = [];
  terminated = false;
  onmessage: ((event: MessageEvent<ShowcaseReply>) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  postMessage(request: ShowcaseRequest): void {
    this.sent.push(request);
  }
  terminate(): void {
    this.terminated = true;
  }
  /** Answers the last request with `kind` (and `blob`), under the job's id. */
  reply(kind: "jpeg" | "png" | "failed", blob: Blob | null = null): void {
    const id = this.sent[0]!.id;
    const data = kind === "failed" ? { id, kind } : { id, kind, blob };
    this.onmessage?.({ data } as MessageEvent<ShowcaseReply>);
  }
}

const spec = {} as ShowcaseSpec;
const jpeg = new Blob(["jpeg"], { type: "image/jpeg" });
const png = new Blob(["png"], { type: "image/png" });
const flush = () => new Promise<void>((resolve) => queueMicrotask(resolve)).then(() => Promise.resolve());

function setup(painted: ShowcasePicture | null = null) {
  const worker = new FakeWorker();
  const onMainThread = vi.fn<ShowcaseDeps["onMainThread"]>(() => Promise.resolve(painted));
  const deps: ShowcaseDeps = { spawn: () => worker as unknown as Worker, fonts: () => [], onMainThread };
  return { worker, onMainThread, deps };
}

describe("the Showcase picture's worker job", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test("a computer's job: the JPEG first, the PNG only when Copy asks, then the worker ends", async () => {
    const { worker, deps } = setup();
    const job = startShowcase(spec, { keepForPng: true }, deps);
    expect(worker.sent).toEqual([expect.objectContaining({ kind: "paint", keep: true })]);
    worker.reply("jpeg", jpeg);
    const picture = await job.picture;
    expect(picture?.jpeg).toBe(jpeg);
    // Kept for Copy, and nothing more asked of it yet: no PNG is encoded unasked.
    expect(worker.terminated).toBe(false);
    expect(worker.sent).toHaveLength(1);
    const copied = picture!.png();
    expect(worker.sent[1]).toEqual({ kind: "png", id: worker.sent[0]!.id });
    worker.reply("png", png);
    expect(await copied).toBe(png);
    expect(worker.terminated).toBe(true);
    // A second Copy hands out the same PNG, without asking the ended worker again.
    expect(await picture!.png()).toBe(png);
    expect(worker.sent).toHaveLength(2);
  });

  test("a phone's job never keeps the canvas: the worker ends with the JPEG and Copy gets nothing", async () => {
    const { worker, deps } = setup();
    const job = startShowcase(spec, { keepForPng: false }, deps);
    expect(worker.sent[0]).toEqual(expect.objectContaining({ kind: "paint", keep: false }));
    worker.reply("jpeg", jpeg);
    const picture = await job.picture;
    expect(picture?.jpeg).toBe(jpeg);
    expect(worker.terminated).toBe(true);
    expect(await picture!.png()).toBeNull();
    expect(worker.sent).toHaveLength(1);
  });

  test("a worker that can't paint hands the picture to the main thread", async () => {
    const made: ShowcasePicture = { jpeg, png: () => Promise.resolve(png) };
    const { worker, deps, onMainThread } = setup(made);
    const job = startShowcase(spec, { keepForPng: true }, deps);
    worker.reply("failed");
    expect(await job.picture).toBe(made);
    expect(onMainThread).toHaveBeenCalledOnce();
    expect(worker.terminated).toBe(true);
  });

  test("a worker error fails the job over to the main thread too", async () => {
    const { worker, deps, onMainThread } = setup();
    const job = startShowcase(spec, { keepForPng: true }, deps);
    worker.onerror?.();
    expect(await job.picture).toBeNull();
    expect(onMainThread).toHaveBeenCalledOnce();
  });

  test("a worker that never answers is given up after the time limit, not painted again", async () => {
    const { worker, deps, onMainThread } = setup();
    const job = startShowcase(spec, { keepForPng: true }, deps);
    let settled: ShowcasePicture | null | undefined;
    void job.picture.then((picture) => (settled = picture));
    await vi.advanceTimersByTimeAsync(SHOWCASE_TIMEOUT_MS - 1);
    expect(settled).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBeNull();
    expect(worker.terminated).toBe(true);
    expect(onMainThread).not.toHaveBeenCalled();
  });

  test("a PNG that never comes is given up after the time limit", async () => {
    const { worker, deps } = setup();
    const job = startShowcase(spec, { keepForPng: true }, deps);
    worker.reply("jpeg", jpeg);
    const picture = await job.picture;
    const copied = picture!.png();
    await vi.advanceTimersByTimeAsync(SHOWCASE_TIMEOUT_MS);
    expect(await copied).toBeNull();
    expect(worker.terminated).toBe(true);
  });

  test("a PNG that failed is not kept: the next Copy paints the picture again in a fresh worker", async () => {
    const workers: FakeWorker[] = [];
    const deps: ShowcaseDeps = {
      spawn: () => {
        const worker = new FakeWorker();
        workers.push(worker);
        return worker as unknown as Worker;
      },
      fonts: () => [],
      onMainThread: () => Promise.resolve(null),
    };
    const job = startShowcase(spec, { keepForPng: true }, deps);
    workers[0]!.reply("jpeg", jpeg);
    const picture = (await job.picture)!;
    const first = picture.png();
    await vi.advanceTimersByTimeAsync(SHOWCASE_TIMEOUT_MS);
    expect(await first).toBeNull();
    expect(workers[0]!.terminated).toBe(true);
    // The second Copy: a new worker paints the picture again, kept for its PNG.
    const second = picture.png();
    await flush();
    expect(workers).toHaveLength(2);
    expect(workers[1]!.sent[0]).toEqual(expect.objectContaining({ kind: "paint", keep: true }));
    workers[1]!.reply("jpeg", jpeg);
    await flush();
    await flush();
    expect(workers[1]!.sent[1]).toEqual({ kind: "png", id: workers[1]!.sent[0]!.id });
    workers[1]!.reply("png", png);
    expect(await second).toBe(png);
    expect(workers[1]!.terminated).toBe(true);
    // Made now, and kept: a third Copy asks no one.
    expect(await picture.png()).toBe(png);
    expect(workers).toHaveLength(2);
  });

  test("a PNG the worker could not encode is not kept either", async () => {
    const workers: FakeWorker[] = [];
    const deps: ShowcaseDeps = {
      spawn: () => {
        const worker = new FakeWorker();
        workers.push(worker);
        return worker as unknown as Worker;
      },
      fonts: () => [],
      onMainThread: () => Promise.resolve(null),
    };
    const job = startShowcase(spec, { keepForPng: true }, deps);
    workers[0]!.reply("jpeg", jpeg);
    const picture = (await job.picture)!;
    const first = picture.png();
    workers[0]!.reply("png", null);
    expect(await first).toBeNull();
    void picture.png();
    await flush();
    expect(workers).toHaveLength(2);
  });

  test("a computer's job stays not done (its scan URLs held) after a failed PNG, until a PNG is made", async () => {
    const workers: FakeWorker[] = [];
    const deps: ShowcaseDeps = {
      spawn: () => {
        const worker = new FakeWorker();
        workers.push(worker);
        return worker as unknown as Worker;
      },
      fonts: () => [],
      onMainThread: () => Promise.resolve(null),
    };
    const job = startShowcase(spec, { keepForPng: true }, deps);
    let done = false;
    void job.done.then(() => (done = true));
    workers[0]!.reply("jpeg", jpeg);
    const picture = (await job.picture)!;
    await flush();
    expect(done).toBe(false);
    const first = picture.png();
    workers[0]!.reply("png", null);
    expect(await first).toBeNull();
    await flush();
    // The next Copy paints again from the same URLs: they must still be held.
    expect(done).toBe(false);
    const second = picture.png();
    await flush();
    workers[1]!.reply("jpeg", jpeg);
    await flush();
    await flush();
    workers[1]!.reply("png", png);
    expect(await second).toBe(png);
    await flush();
    expect(done).toBe(true);
  });

  test("a job is done once cancelled, and a phone's once its picture is made", async () => {
    const kept = setup();
    const cancelled = startShowcase(spec, { keepForPng: true }, kept.deps);
    kept.worker.reply("jpeg", jpeg);
    await cancelled.picture;
    cancelled.cancel();
    await cancelled.done;
    const phone = setup();
    const shared = startShowcase(spec, { keepForPng: false }, phone.deps);
    let done = false;
    void shared.done.then(() => (done = true));
    await flush();
    expect(done).toBe(false);
    phone.worker.reply("jpeg", jpeg);
    await shared.picture;
    await flush();
    expect(done).toBe(true);
  });

  test("cancelling a job still painting ends its worker and gives no picture", async () => {
    const { worker, deps } = setup();
    const job = startShowcase(spec, { keepForPng: true }, deps);
    job.cancel();
    expect(worker.terminated).toBe(true);
    expect(await job.picture).toBeNull();
    // A late answer from the ended worker changes nothing.
    worker.reply("jpeg", jpeg);
    await flush();
    expect(await job.picture).toBeNull();
  });

  test("cancelling a picture kept for Copy ends its worker, and Copy then gets nothing", async () => {
    const { worker, deps } = setup();
    const job = startShowcase(spec, { keepForPng: true }, deps);
    worker.reply("jpeg", jpeg);
    const picture = await job.picture;
    job.cancel();
    expect(worker.terminated).toBe(true);
    expect(await picture!.png()).toBeNull();
    expect(worker.sent).toHaveLength(1);
  });

  test("replies for another job are ignored", async () => {
    const { worker, deps } = setup();
    const job = startShowcase(spec, { keepForPng: false }, deps);
    worker.onmessage?.({ data: { id: -1, kind: "jpeg", blob: png } } as MessageEvent<ShowcaseReply>);
    worker.reply("jpeg", jpeg);
    expect((await job.picture)?.jpeg).toBe(jpeg);
  });

  test("with no worker the picture is painted on the main thread", async () => {
    const made: ShowcasePicture = { jpeg, png: () => Promise.resolve(null) };
    const onMainThread = vi.fn<ShowcaseDeps["onMainThread"]>(() => Promise.resolve(made));
    const job = startShowcase(spec, { keepForPng: false }, { spawn: () => null, fonts: () => [], onMainThread });
    expect(await job.picture).toBe(made);
    expect(onMainThread).toHaveBeenCalledWith(spec, { keepForPng: false }, expect.any(AbortSignal));
  });
});

describe("a picture painted on the main thread", () => {
  test("the first Copy encodes the PNG; every later Copy hands out the same one", async () => {
    const encodeAt = vi.fn((_scale: number) => Promise.resolve(png));
    const picture = heldPicture(jpeg, encodeAt, new AbortController().signal);
    expect(encodeAt).not.toHaveBeenCalled();
    expect(await picture.png()).toBe(png);
    expect(await picture.png()).toBe(png);
    expect(await picture.png()).toBe(png);
    expect(encodeAt).toHaveBeenCalledOnce();
  });

  test("a PNG that failed to encode is not kept: the next Copy encodes the canvas again", async () => {
    let calls = 0;
    const encodeAt = vi.fn((_scale: number) => Promise.resolve(calls++ === 0 ? null : png));
    const picture = heldPicture(jpeg, encodeAt, new AbortController().signal);
    expect(await picture.png()).toBeNull();
    expect(await picture.png()).toBe(png);
    expect(await picture.png()).toBe(png);
    expect(encodeAt).toHaveBeenCalledTimes(2);
  });

  test("a phone's picture never copies", async () => {
    expect(await heldPicture(jpeg, null, new AbortController().signal).png()).toBeNull();
  });

  test("a cancelled picture copies nothing, before or after its PNG was made", async () => {
    const before = new AbortController();
    const encodeAt = vi.fn((_scale: number) => Promise.resolve(png));
    const unmade = heldPicture(jpeg, encodeAt, before.signal);
    before.abort();
    expect(await unmade.png()).toBeNull();
    expect(encodeAt).not.toHaveBeenCalled();
    const after = new AbortController();
    const made = heldPicture(jpeg, () => Promise.resolve(png), after.signal);
    expect(await made.png()).toBe(png);
    after.abort();
    expect(await made.png()).toBeNull();
  });
});
