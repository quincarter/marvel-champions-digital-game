import { describe, expect, it } from "vitest";
import type { SearchDocument } from "../../../view/deck-search.js";
import { PickerSearch, type RankingClient } from "./picker-search.js";

type Answer = (ranked: readonly { id: string; score: number }[]) => void;

/** A worker whose answers the test releases by hand, in any order. */
function fakeWorker() {
  const asked: { text: string; answer: Answer }[] = [];
  const documents: string[] = [];
  let cancels = 0;
  const client: RankingClient = {
    setDocuments: (_docs, key) => void documents.push(key),
    search: (text, answer) => void asked.push({ text, answer }),
    cancel: () => void cancels++,
  };
  return { client, asked, documents, cancelled: () => cancels };
}

const docs: SearchDocument[] = [{ id: "a", primary: ["Spider-Man"] }];
const flush = () => new Promise<void>((resolve) => queueMicrotask(resolve));

describe("PickerSearch", () => {
  it("clears the old ranking at once for a new query, and a redraw before the answer shows none of the old results", async () => {
    const worker = fakeWorker();
    let draws = 0;
    const search = new PickerSearch(worker.client, () => draws++);
    search.setQuery("spider");
    worker.asked[0]!.answer([{ id: "a", score: 1 }]);
    expect(search.ranking?.has("a")).toBe(true);
    search.setQuery("cap");
    expect(search.ranking).toBeNull();
    // A redraw (a resize, an art change) now reads no ranking: the old query's rows are not shown under the new text.
    expect(search.query).toBe("cap");
    expect(draws).toBeGreaterThan(0);
  });

  it("takes only the newest query's answer when two are typed in a row and the worker answers out of order", () => {
    const worker = fakeWorker();
    const search = new PickerSearch(worker.client, () => undefined);
    search.setQuery("sp");
    search.setQuery("spi");
    // The reply to the first arrives after the second was asked, and the second's after it.
    worker.asked[1]!.answer([{ id: "b", score: 2 }]);
    worker.asked[0]!.answer([{ id: "a", score: 1 }]);
    expect([...(search.ranking?.keys() ?? [])]).toEqual(["b"]);
  });

  it("drops the ranking when the words change, asks the open query again once, and ignores the answer to the old words", async () => {
    const worker = fakeWorker();
    const search = new PickerSearch(worker.client, () => undefined);
    search.documents(docs, "en");
    search.setQuery("spider");
    worker.asked[0]!.answer([{ id: "a", score: 1 }]);
    search.documents(docs, "es");
    expect(search.ranking).toBeNull();
    await flush();
    expect(worker.asked).toHaveLength(2);
    // The first, stale answer arrives after the re-ask.
    worker.asked[0]!.answer([{ id: "old", score: 9 }]);
    expect(search.ranking).toBeNull();
    worker.asked[1]!.answer([{ id: "a", score: 3 }]);
    expect([...(search.ranking?.keys() ?? [])]).toEqual(["a"]);
  });

  it("takes answers again after a close and a reset (the scene object is reused by the next visit)", () => {
    const worker = fakeWorker();
    const search = new PickerSearch(worker.client, () => undefined);
    search.close();
    search.reset();
    search.setQuery("spider");
    worker.asked[0]!.answer([{ id: "a", score: 1 }]);
    expect(search.ranking?.has("a")).toBe(true);
  });

  it("does not hand the same words over twice", () => {
    const worker = fakeWorker();
    const search = new PickerSearch(worker.client, () => undefined);
    search.documents(docs, "en");
    search.documents(docs, "en");
    expect(worker.documents).toEqual(["en"]);
  });

  it("drops a deferred re-ask when another query, a close or a reset comes first", async () => {
    const worker = fakeWorker();
    const search = new PickerSearch(worker.client, () => undefined);
    search.documents(docs, "en");
    search.setQuery("spider");
    search.documents(docs, "es");
    search.setQuery("cap");
    await flush();
    // Only the two real queries were asked: the deferred re-ask for "spider" never became the worker's newest request.
    expect(worker.asked.map((request) => request.text)).toEqual(["spider", "cap"]);

    search.documents(docs, "fr");
    search.reset();
    await flush();
    expect(worker.asked).toHaveLength(2);

    search.setQuery("x");
    search.documents(docs, "de");
    search.close();
    await flush();
    expect(worker.asked.map((request) => request.text)).toEqual(["spider", "cap", "x"]);
    worker.asked[2]!.answer([{ id: "a", score: 1 }]);
    expect(search.ranking).toBeNull();
  });
});
