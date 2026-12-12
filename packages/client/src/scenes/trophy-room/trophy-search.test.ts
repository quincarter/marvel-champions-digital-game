import { describe, expect, it, vi } from "vitest";
import { artLanguageNow } from "../../art/art-source.js";
import { useSpanish, useEnglish } from "../../i18n/test-language.js";
import { ACHIEVEMENTS, achievementStatuses, type AchievementHistory } from "../../progression/achievements.js";
import { achievementTextIn } from "../../progression/achievements-es.js";
import { DeckSearchHost, type DeckSearchRequest } from "../../view/deck-search.js";
import { loadCardNames, resetCardNamesForTest } from "../../view/card-names.js";
import { loadCardText, resetCardTextForTest } from "../../view/card-text.js";
import type { SearchWorkerLike } from "../../view/deck-search-client.js";
import { trophyMatchRowsOf, trophySearchNoteOf } from "../../view/trophy-room-model.js";
import { TrophySearch } from "./trophy-search.js";

const won = (scenarioId: string) => ({
  status: "won",
  round: 5,
  config: { scenarioId, players: [{ starterDeckId: "core-spider-man-justice" }] },
});
const history: AchievementHistory = { saves: [won("rhino"), won("klaw")], campaigns: [] };
const statuses = achievementStatuses(history);

/** A text's lowercase words, for picking test words the way a player would type them. */
const wordsIn = (text: string): string[] =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** A search with no worker: the same ranking runs here, and the answer is there when `request` returns. */
function localSearch(list = statuses) {
  const again = vi.fn();
  const search = new TrophySearch(
    again,
    () => true,
    () => null,
  );
  search.sync(list, "");
  return { search, again };
}

const idsFor = (query: string, list = statuses): readonly string[] | null => {
  const { search } = localSearch(list);
  search.request(query);
  return search.ids;
};

type QueryRequest = Extract<DeckSearchRequest, { type: "query" }>;

/** A worker that answers only when told to, so a test can reply out of order. */
class FakeWorker implements SearchWorkerLike {
  onmessage: SearchWorkerLike["onmessage"] = null;
  onerror: SearchWorkerLike["onerror"] = null;
  readonly sent: DeckSearchRequest[] = [];
  readonly #host = new DeckSearchHost();
  postMessage(message: DeckSearchRequest): void {
    this.sent.push(message);
    if (message.type === "docs") this.#host.setDocuments(message.documents);
  }
  reply(requestId: number, query: string): void {
    this.onmessage?.({ data: { requestId, ranked: this.#host.search(query) } });
  }
  terminate(): void {}
  get queries(): QueryRequest[] {
    return this.sent.filter((m): m is QueryRequest => m.type === "query");
  }
  get docs(): number {
    return this.sent.filter((m) => m.type === "docs").length;
  }
}

function workerSearch(alive: () => boolean = () => true) {
  const worker = new FakeWorker();
  const again = vi.fn();
  const search = new TrophySearch(again, alive, () => worker);
  search.sync(statuses, "");
  return { search, worker, again };
}

describe("TrophySearch", () => {
  it("finds an achievement by a word of its name, accents and case aside, and nothing for nonsense", () => {
    const target = ACHIEVEMENTS.find((a) => a.family === "villains") ?? ACHIEVEMENTS[0]!;
    const word = target.name.split(/\s+/).find((w) => w.length > 4) ?? target.name;
    expect(idsFor(word.toUpperCase())).toContain(target.id);
    expect(idsFor("zzzqqq nothing")).toEqual([]);
  });

  it("matches an accented word typed without its accents (Spanish)", () => {
    useSpanish();
    expect(artLanguageNow()).toBe("es");
    try {
      const strip = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "");
      let found: { id: string; word: string } | null = null;
      for (const def of ACHIEVEMENTS) {
        const words = achievementTextIn(def, "es");
        const word = `${words.name} ${words.description}`
          .split(/[^\p{L}]+/u)
          .find((w) => w.length > 4 && strip(w) !== w);
        if (word) {
          found = { id: def.id, word };
          break;
        }
      }
      expect(found, "an achievement with an accented word in Spanish").not.toBeNull();
      const list = achievementStatuses(history);
      expect(idsFor(strip(found!.word), list)).toContain(found!.id);
      expect(idsFor(found!.word, list)).toContain(found!.id);
    } finally {
      useEnglish();
    }
  });

  it("ranks a match in the name above a match only in the description", () => {
    const named = (word: string) => (a: (typeof ACHIEVEMENTS)[number]) => wordsIn(a.name).includes(word);
    const described = (word: string) => (a: (typeof ACHIEVEMENTS)[number]) =>
      !wordsIn(a.name).some((w) => w.startsWith(word.slice(0, 3))) && wordsIn(a.description).includes(word);
    const word = [...new Set(ACHIEVEMENTS.flatMap((a) => wordsIn(a.name)))]
      .filter((w) => w.length > 4)
      .find((w) => ACHIEVEMENTS.some(named(w)) && ACHIEVEMENTS.some(described(w)));
    expect(word, "a word in one achievement's name and only another's description").toBeDefined();
    const ids = idsFor(word!)!;
    const inName = ACHIEVEMENTS.filter(named(word!)).map((a) => ids.indexOf(a.id));
    const inDescription = ACHIEVEMENTS.filter(described(word!)).map((a) => ids.indexOf(a.id));
    expect(inName.every((at) => at >= 0)).toBe(true);
    expect(inDescription.every((at) => at >= 0)).toBe(true);
    expect(Math.max(...inName)).toBeLessThan(Math.min(...inDescription));
  });

  it("a query in a script the matcher cannot read finds nothing, and says so, instead of listing everything", () => {
    for (const query of ["паук", "クモ", "½"]) {
      const ids = idsFor(query);
      expect(ids, query).toEqual([]);
      const found = trophyMatchRowsOf(statuses, ids!, false);
      expect(found.rows).toEqual([]);
      expect(trophySearchNoteOf(found.anyMatch, false)).toBe("No achievements match that search.");
    }
  });

  it("a blank or punctuation-only query is no search: no answer is kept", () => {
    const { search, again } = localSearch();
    search.request("rhino");
    expect(search.ids).not.toBeNull();
    search.request("  ");
    expect(search.ids).toBeNull();
    search.request("?! -");
    expect(search.ids).toBeNull();
    expect(search.rankedFor).toBeNull();
    expect(again).toHaveBeenCalled();
  });

  it("sends the documents once and only the query for each keystroke, and never answers a search before the worker does", () => {
    const { search, worker } = workerSearch();
    expect(worker.sent).toEqual([]);
    search.request("rhi");
    search.request("rhin");
    expect(worker.sent.map((m) => m.type)).toEqual(["docs", "query", "query"]);
    expect(search.ids).toBeNull();
  });

  it("a late answer to an old query never replaces the newer one", () => {
    const { search, worker, again } = workerSearch();
    search.request("rhi");
    search.request("klaw");
    const [first, second] = worker.queries;
    worker.reply(second!.requestId, "klaw");
    const newest = search.ids;
    expect(search.rankedFor).toBe("klaw");
    worker.reply(first!.requestId, "rhi");
    expect(search.ids).toBe(newest);
    expect(search.rankedFor).toBe("klaw");
    expect(again).toHaveBeenCalledTimes(1);
  });

  it("an answer for a query the field has since cleared is dropped", () => {
    const { search, worker } = workerSearch();
    search.request("rhino");
    const [pending] = worker.queries;
    search.request("");
    worker.reply(pending!.requestId, "rhino");
    expect(search.ids).toBeNull();
  });

  it("keeps the last answer while the next one is on its way", () => {
    const { search, worker } = workerSearch();
    search.request("rhino");
    worker.reply(worker.queries[0]!.requestId, "rhino");
    const before = search.ids;
    search.request("rhino k");
    expect(search.ids).toBe(before);
    expect(search.rankedFor).toBe("rhino");
  });

  it("asks again, with the documents sent again, when the list changes under an open search", async () => {
    const { search, worker } = workerSearch();
    search.request("rhino");
    worker.reply(worker.queries[0]!.requestId, "rhino");
    expect(worker.docs).toBe(1);
    // The same list drawn again asks for nothing.
    search.sync(statuses, "rhino");
    await Promise.resolve();
    expect(worker.queries).toHaveLength(1);
    // A pack added an achievement (a new list): the worker gets the documents again and the query is asked again.
    search.sync(achievementStatuses(history), "rhino");
    await Promise.resolve();
    expect(worker.docs).toBe(2);
    expect(worker.queries).toHaveLength(2);
  });

  it("asks again when the language changes under an open search", async () => {
    const { search, worker } = workerSearch();
    try {
      search.request("rhino");
      worker.reply(worker.queries[0]!.requestId, "rhino");
      useSpanish();
      search.sync(statuses, "rhino");
      await Promise.resolve();
      expect(worker.docs).toBe(2);
      expect(worker.queries).toHaveLength(2);
    } finally {
      useEnglish();
    }
  });

  it("asks again as the Spanish card names come in under an open search, and then finds what the cards read", async () => {
    resetCardNamesForTest();
    resetCardTextForTest();
    useSpanish();
    const { search, worker } = workerSearch();
    const answer = (): void => worker.reply(worker.queries.at(-1)!.requestId, "craneo rojo");
    const redSkull = ACHIEVEMENTS.find((a) => a.description === "Beat Red Skull.")!.id;
    try {
      // Opened cold: "Cae Cráneo Rojo" still reads "Cae Red Skull", on the card and in the documents.
      search.request("craneo rojo");
      answer();
      expect(search.ids).not.toContain(redSkull);
      // Either table changes the names, whichever is first in.
      await loadCardNames("es", () => Promise.resolve({}));
      search.sync(statuses, "craneo rojo");
      await Promise.resolve();
      expect(worker.docs).toBe(2);
      await loadCardText("es");
      search.sync(statuses, "craneo rojo");
      await Promise.resolve();
      expect(worker.docs).toBe(3);
      answer();
      expect(search.ids).toContain(redSkull);
      // Both in: the same page drawn again sends nothing.
      search.sync(statuses, "craneo rojo");
      await Promise.resolve();
      expect(worker.docs).toBe(3);
    } finally {
      useEnglish();
      resetCardNamesForTest();
      resetCardTextForTest();
    }
  });

  it("takes no answer once the visit is over", () => {
    let alive = true;
    const { search, worker, again } = workerSearch(() => alive);
    search.request("rhino");
    alive = false;
    worker.reply(worker.queries[0]!.requestId, "rhino");
    expect(search.ids).toBeNull();
    expect(again).not.toHaveBeenCalled();
    search.destroy();
  });
});
