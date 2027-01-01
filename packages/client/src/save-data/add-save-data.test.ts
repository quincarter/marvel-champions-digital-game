import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test } from "vitest";
import { parseGuidePrefs } from "../guide/guide-prefs.js";
import { ADD_ALL, addSaveData, gamesToAdd, savesHere } from "./add-save-data.js";
import { MAX_ONLINE_COPIES } from "../engine/campaign-storage.js";
import { SAVED_DATABASES } from "./databases.js";
import { committed, exportSaveData, open, type KeyValueStorage } from "./save-data.js";
import type { SaveFile } from "./save-file.js";

class MapStorage implements KeyValueStorage {
  constructor(readonly map = new Map<string, string>()) {}
  get length() {
    return this.map.size;
  }
  key(index: number) {
    return [...this.map.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

type Rows = Partial<Record<"games" | "baselines" | "commands" | "decks" | "campaigns", object[]>>;

async function device(rows: Rows, entries: Record<string, string> = {}) {
  const indexedDB = new IDBFactory();
  for (const spec of SAVED_DATABASES) {
    const db = await open(indexedDB, spec);
    const names = spec.stores.map((store) => store.name);
    const transaction = db.transaction(names, "readwrite");
    const done = committed(transaction);
    for (const name of names) for (const row of rows[name as keyof Rows] ?? []) transaction.objectStore(name).put(row);
    await done;
    db.close();
  }
  return { indexedDB, localStorage: new MapStorage(new Map(Object.entries(entries))) };
}

const game = (id: string, updatedAt: number, note = "") => ({
  games: [{ id, updatedAt, note }],
  baselines: [{ gameId: id, note }],
  commands: [
    { gameId: id, seq: 0, note },
    { gameId: id, seq: 1, note },
  ],
});

const both = (...games: ReturnType<typeof game>[]): Rows => ({
  games: games.flatMap((one) => one.games),
  baselines: games.flatMap((one) => one.baselines),
  commands: games.flatMap((one) => one.commands),
});

const rows = (file: SaveFile, database: string, store: string) =>
  file.databases[database]!.stores[store] as Record<string, unknown>[];

const unlocks = (...heroIds: string[]) => JSON.stringify({ version: 2, heroIds, campaignIds: [], charges: [] });

describe("addSaveData", () => {
  test("adds what is missing, whole, and leaves every save here as it was", async () => {
    const file = await exportSaveData(
      await device({
        ...both(game("shared", 9, "file"), game("new", 5, "file")),
        decks: [
          { id: "d1", name: "Theirs" },
          { id: "d2", name: "New" },
        ],
        campaigns: [
          { id: "c1", note: "file" },
          { id: "c2", note: "file" },
        ],
      }),
    );
    const here = await device({
      ...both(game("shared", 1, "mine"), game("own", 2, "mine")),
      decks: [{ id: "d1", name: "Mine" }],
      campaigns: [{ id: "c1", note: "mine", revision: 4, writeId: "w" }],
    });
    expect(await addSaveData(file, ADD_ALL, here)).toEqual({
      added: { games: 1, campaigns: 1, decks: 1 },
      present: 3,
      copiesSkipped: 0,
      progress: false,
    });
    const after = await exportSaveData(here);
    expect(rows(after, "mc-saves", "games").map((row) => [row.id, row.note])).toEqual([
      ["new", "file"],
      ["own", "mine"],
      ["shared", "mine"],
    ]);
    expect(rows(after, "mc-saves", "baselines")).toHaveLength(3);
    expect(rows(after, "mc-saves", "commands").filter((row) => row.gameId === "new")).toHaveLength(2);
    expect(rows(after, "mc-saves", "commands").every((row) => (row.gameId === "new") === (row.note === "file"))).toBe(
      true,
    );
    expect(rows(after, "mc-decks", "decks").map((row) => row.name)).toEqual(["Mine", "New"]);
    expect(rows(after, "mc-campaigns", "campaigns").map((row) => row.note)).toEqual(["mine", "file"]);
  });

  test("a second run adds nothing", async () => {
    const file = await exportSaveData(await device({ ...both(game("a", 1)), decks: [{ id: "d" }] }));
    const here = await device({});
    await addSaveData(file, ADD_ALL, here);
    expect(await addSaveData(file, ADD_ALL, here)).toEqual({
      added: { games: 0, campaigns: 0, decks: 0 },
      present: 2,
      copiesSkipped: 0,
      progress: false,
    });
  });

  test("picked games come alone", async () => {
    const file = await exportSaveData(
      await device({ ...both(game("a", 1), game("b", 2)), decks: [{ id: "d" }] }, { "mc-unlocks": unlocks("x") }),
    );
    const here = await device({});
    const outcome = await addSaveData(file, { games: new Set(["b"]), rest: false }, here);
    expect(outcome.added).toEqual({ games: 1, campaigns: 0, decks: 0 });
    const after = await exportSaveData(here);
    expect(rows(after, "mc-saves", "commands").map((row) => row.gameId)).toEqual(["b", "b"]);
    expect(here.localStorage.map.size).toBe(0);
  });

  test("unlocks and kept progress join; settings, mods and other entries stay this device's", async () => {
    const file = await exportSaveData(
      await device(
        {},
        {
          "mc-unlocks": unlocks("b"),
          "mc-retained-progress:g": '{"id":"g","updatedAt":1}',
          "mc-settings": '{"darkMode":true}',
          "mc-setting:darkMode": "true",
          "mc-installed-mod:one": "{}",
          "mc-guide": "{}",
          "mc-online-seat": '{"code":"x"}',
          "mc-deck-feats": "[1]",
        },
      ),
    );
    const here = await device({}, { "mc-unlocks": unlocks("a") });
    await addSaveData(file, ADD_ALL, here);
    expect([...here.localStorage.map.keys()].sort()).toEqual(["mc-retained-progress:g", "mc-unlocks"]);
    expect(JSON.parse(here.localStorage.getItem("mc-unlocks")!)).toMatchObject({ heroIds: ["a", "b"] });
  });
});

test("gamesToAdd lists the file's games newest first and marks the ones here", async () => {
  const file = await exportSaveData(await device(both(game("old", 1), game("new", 5))));
  const here = await device(both(game("old", 1)));
  const listed = await gamesToAdd(file, here.indexedDB);
  expect(listed.map((one) => [one.game.id, one.here])).toEqual([
    ["new", false],
    ["old", true],
  ]);
});

test("savesHere counts this device's games, campaigns and decks", async () => {
  const here = await device({ ...both(game("a", 1), game("b", 2)), decks: [{ id: "d1" }] });
  expect(await savesHere(here.indexedDB)).toEqual({ games: 2, campaigns: 0, decks: 1 });
});

describe("addSaveData: progress and online copies", () => {
  const json = (storage: MapStorage, key: string) => JSON.parse(storage.getItem(key) ?? "null") as unknown;
  const fileWith = async (entries: Record<string, string>, rows: Rows = {}) =>
    exportSaveData(await device(rows, entries));

  test("joins what achievements read: deck feats, lessons done and Unlock everything having been on", async () => {
    const run = { gameId: "g1", lessonsDone: ["two"], over: false };
    const file = await fileWith({
      "mc-deck-feats": JSON.stringify({ built: true, edited: false, playedBuilt: true }),
      "mc-unlocked-everything": "1",
      "mc-guide": JSON.stringify({
        level: "off",
        aspectLessonsDone: ["justice"],
        tutorial: { lessonsDone: ["two"], finished: true, run },
      }),
    });
    const here = await device(
      {},
      {
        "mc-deck-feats": JSON.stringify({ built: false, edited: true, playedBuilt: false }),
        "mc-guide": JSON.stringify({
          level: "hints",
          aspectLessonsDone: ["leadership"],
          tutorial: { lessonsDone: ["one"], finished: false },
        }),
      },
    );
    const outcome = await addSaveData(file, ADD_ALL, here);
    expect(outcome.progress).toBe(true);
    expect(json(here.localStorage, "mc-deck-feats")).toEqual({ built: true, edited: true, playedBuilt: true });
    expect(here.localStorage.getItem("mc-unlocked-everything")).toBe("1");
    expect(json(here.localStorage, "mc-guide")).toEqual({
      level: "hints",
      aspectLessonsDone: ["leadership", "justice"],
      tutorial: { lessonsDone: ["one", "two"], finished: false, finishedFirst: false, run },
    });
    expect((await addSaveData(file, ADD_ALL, here)).progress).toBe(false);
  });

  test("a tutorial left partway in the file can be resumed here, unless this device has its own (#1753)", async () => {
    const run = (gameId: string, over = false) => ({ gameId, lessonsDone: ["how-to-win"], over });
    const prefs = (tutorial: object) => JSON.stringify({ version: 2, tutorial });
    // Started at a later lesson from How to play, so no lesson is credited yet.
    const file = await fileWith({ "mc-guide": prefs({ lessonsDone: [], run: run("theirs") }) });
    const added = async (mine: Record<string, string>) => {
      const here = await device({}, mine);
      await addSaveData(file, ADD_ALL, here);
      return parseGuidePrefs(here.localStorage.getItem("mc-guide")).tutorial.run;
    };
    expect(await added({})).toEqual(run("theirs"));
    expect(await added({ "mc-guide": prefs({ run: run("mine", true) }) })).toEqual(run("theirs"));
    expect(await added({ "mc-guide": prefs({ run: run("mine") }) })).toEqual(run("mine"));
    expect(await added({ "mc-guide": prefs({ run: run("theirs", true) }) })).toEqual(run("theirs", true));
  });

  test("brings in having finished the first tutorial, which keeps How to play's basics done (#1753)", async () => {
    const lessonsDone = [
      "how-to-win",
      "paying-for-cards",
      "hero-and-alter-ego",
      "villain-phase",
      "threat-and-thwarting",
    ];
    const file = await fileWith({
      "mc-guide": JSON.stringify({ version: 1, tutorial: { lessonsDone, finished: true } }),
    });
    const here = await device({}, {});
    await addSaveData(file, ADD_ALL, here);
    expect(parseGuidePrefs(here.localStorage.getItem("mc-guide")).tutorial.finishedFirst).toBe(true);
  });

  test("never changes this device's unlock switches", async () => {
    const file = await fileWith({
      "mc-unlocks": JSON.stringify({
        version: 2,
        unlockAll: true,
        officialPrintAndPlay: true,
        freePicks: true,
        freePicksAt: 99,
        freePicksSwitches: { "hero:a": { on: false, at: 5 } },
        heroIds: ["b"],
      }),
    });
    const here = await device({}, { "mc-unlocks": JSON.stringify({ version: 2, unlockAll: false, heroIds: ["a"] }) });
    await addSaveData(file, ADD_ALL, here);
    const after = json(here.localStorage, "mc-unlocks") as Record<string, unknown>;
    expect(after).toMatchObject({ unlockAll: false, heroIds: ["a", "b"] });
    expect(Object.keys(after)).not.toContain("officialPrintAndPlay");
    expect(Object.keys(after)).not.toContain("freePicks");
    expect(Object.keys(after)).not.toContain("freePicksAt");
    expect(Object.keys(after)).not.toContain("freePicksSwitches");
  });

  test("a device that never touched them takes the file's, but for Free picks, which would close what was earned here (#1833)", async () => {
    const file = await fileWith({
      "mc-unlocks": JSON.stringify({
        version: 2,
        unlockAll: true,
        freePicks: true,
        freePicksSwitches: {},
        heroIds: ["b"],
      }),
    });
    const here = await device({}, {});
    await addSaveData(file, ADD_ALL, here);
    const after = json(here.localStorage, "mc-unlocks") as Record<string, unknown>;
    expect(after).toMatchObject({ heroIds: ["b"], unlockAll: true });
    expect(Object.keys(after)).not.toContain("freePicks");
    expect(Object.keys(after)).not.toContain("freePicksSwitches");
  });

  test("a file with nothing new changes no progress", async () => {
    const mine = JSON.stringify({ version: 2, heroIds: ["a"] });
    const file = await fileWith({ "mc-unlocks": mine });
    const here = await device({}, { "mc-unlocks": mine });
    expect((await addSaveData(file, ADD_ALL, here)).progress).toBe(false);
    expect(here.localStorage.getItem("mc-unlocks")).toBe(mine);
  });

  test("joins the achievements already announced, and makes no list where there is none", async () => {
    const file = await fileWith({ "mc-achievements-seen": JSON.stringify(["b", "c"]) });
    const here = await device({}, { "mc-achievements-seen": JSON.stringify(["a", "b"]) });
    await addSaveData(file, ADD_ALL, here);
    expect(json(here.localStorage, "mc-achievements-seen")).toEqual(["a", "b", "c"]);
    const fresh = await device({});
    await addSaveData(file, ADD_ALL, fresh);
    expect(fresh.localStorage.getItem("mc-achievements-seen")).toBeNull();
  });

  const copy = (id: string, cloudRun?: "held") => ({
    id,
    online: { role: "copy", host: "h", code: "c", ...(cloudRun ? { cloudRun } : {}) },
  });
  const campaigns = async (indexedDB: IDBFactory) =>
    rows(await exportSaveData({ indexedDB, localStorage: new MapStorage() }), "mc-campaigns", "campaigns");

  test("drops another device's held flag from an online copy", async () => {
    const file = await fileWith({}, { campaigns: [copy("c1", "held")] });
    const here = await device({});
    await addSaveData(file, ADD_ALL, here);
    const [added] = await campaigns(here.indexedDB);
    expect(added!.online).not.toHaveProperty("cloudRun");
  });

  test("counts the copies left out over the cap, and an id twice in the file once", async () => {
    const file = await fileWith({}, { campaigns: [copy("new"), copy("over")] });
    const twice = file.databases["mc-campaigns"]!.stores.campaigns!;
    (twice as unknown[]).push(twice[0]);
    const held = Array.from({ length: MAX_ONLINE_COPIES - 1 }, (_, i) => copy(`held-${i}`));
    const here = await device({ campaigns: held });
    const outcome = await addSaveData(file, ADD_ALL, here);
    expect(outcome.added.campaigns).toBe(1);
    expect(outcome.copiesSkipped).toBe(1);
    expect(outcome.present).toBe(1);
  });
});

test("a failed request's error is the transaction's when it has none of its own", async () => {
  const transaction = { error: null } as unknown as IDBTransaction;
  const done = committed(transaction);
  const quota = new DOMException("full", "QuotaExceededError");
  transaction.onerror!.call(transaction, { target: { error: quota } } as unknown as Event);
  await expect(done).rejects.toBe(quota);
});
