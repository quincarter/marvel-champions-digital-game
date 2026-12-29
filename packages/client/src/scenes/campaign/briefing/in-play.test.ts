import { describe, expect, test, vi } from "vitest";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import type { InPlayRequest } from "../../../workers/in-play.worker.js";
import { inPlayKeyOf, InPlayReader, type InPlayWorkerLike } from "./in-play.js";

const config = () => ({}) as never;

class FakeWorker implements InPlayWorkerLike {
  readonly asked: InPlayRequest[] = [];
  onmessage: InPlayWorkerLike["onmessage"] = null;
  onerror: InPlayWorkerLike["onerror"] = null;
  ended = false;
  postMessage(message: InPlayRequest): void {
    this.asked.push(message);
  }
  terminate(): void {
    this.ended = true;
  }
  /** Answers the last ask with one card. */
  answer(card: string): void {
    this.onmessage?.({ data: { id: this.asked.at(-1)!.id, cards: [card as never] } });
  }
}

function reading() {
  const workers: FakeWorker[] = [];
  const reader = new InPlayReader(() => {
    workers.push(new FakeWorker());
    return workers.at(-1)!;
  });
  return { reader, workers };
}

describe("what is in play when you start", () => {
  test("is dealt once however often the page is drawn", () => {
    const { reader, workers } = reading();
    const attempt = {};
    const arrived = vi.fn();
    expect(reader.cards(attempt, "a", config, arrived)).toEqual([]);
    expect(reader.cards(attempt, "a", config, arrived)).toEqual([]);
    workers[0]!.answer("32087a");
    expect(reader.cards(attempt, "a", config, arrived)).toEqual(["32087a"]);
    expect(workers).toHaveLength(1);
    expect(workers[0]!.asked).toHaveLength(1);
    expect(arrived).toHaveBeenCalledTimes(1);
  });

  test("ends the busy worker when a newer ask replaces it, and draws nothing from it", () => {
    const { reader, workers } = reading();
    const arrived = vi.fn();
    reader.cards({}, "a", config, arrived);
    const newer = {};
    reader.cards(newer, "b", config, arrived);
    expect(workers[0]!.ended).toBe(true);
    workers[0]!.answer("old");
    expect(arrived).not.toHaveBeenCalled();
    workers[1]!.answer("new");
    expect(reader.cards(newer, "b", config, arrived)).toEqual(["new"]);
  });

  test("keeps an idle worker for the next ask", () => {
    const { reader, workers } = reading();
    reader.cards({}, "a", config, () => {});
    workers[0]!.answer("x");
    reader.cards({}, "b", config, () => {});
    expect(workers).toHaveLength(1);
    expect(workers[0]!.ended).toBe(false);
  });

  test("ends the worker when the visit is left, and deals no more", () => {
    const { reader, workers } = reading();
    const arrived = vi.fn();
    reader.cards({}, "a", config, arrived);
    reader.destroy();
    expect(workers[0]!.ended).toBe(true);
    workers[0]!.answer("late");
    reader.cards({}, "b", config, arrived);
    expect(workers).toHaveLength(1);
    expect(arrived).not.toHaveBeenCalled();
  });

  test("starts a fresh worker after one fails", () => {
    const { reader, workers } = reading();
    const attempt = {};
    reader.cards(attempt, "a", config, () => {});
    workers[0]!.onerror?.(new Error("gone"));
    expect(workers[0]!.ended).toBe(true);
    expect(reader.cards(attempt, "a", config, () => {})).toEqual([]);
    reader.cards(attempt, "b", config, () => {});
    expect(workers).toHaveLength(2);
  });

  test("is dealt again for a setup variant on a storage that keeps the attempt object", () => {
    const attempt = { nodeId: "n" };
    const run = (variant: string | null) =>
      ({ attempt, setupVariant: variant ? { nodeId: "n", id: variant } : undefined }) as unknown as CampaignRecord;
    const { reader, workers } = reading();
    const read = (record: CampaignRecord) => reader.cards(attempt, inPlayKeyOf(record, 0, "1"), config, () => {});
    read(run(null));
    workers[0]!.answer("plain");
    read(run("doom"));
    workers[0]!.answer("doomed");
    expect(read(run("doom"))).toEqual(["doomed"]);
  });

  test("asks again for a pack setting or another seat held here", () => {
    const record = { attempt: { nodeId: "n" } } as unknown as CampaignRecord;
    expect(inPlayKeyOf(record, 1, "1,2")).not.toBe(inPlayKeyOf(record, 0, "1,2"));
    expect(inPlayKeyOf(record, 0, "1,-")).not.toBe(inPlayKeyOf(record, 0, "1,2"));
  });
});
