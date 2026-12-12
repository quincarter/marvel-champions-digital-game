import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test } from "vitest";
import { IdbCampaignStorage } from "../engine/idb-campaign-storage.js";
import { IdbDeckStorage } from "../engine/idb-deck-storage.js";
import { IdbGameStorage } from "../engine/idb-game-storage.js";
import { IdbPackStore } from "../packs/pack-store.js";
import { SAVED_DATABASES } from "./databases.js";
import { OlderTabs, WATCHED_DATABASES } from "./older-tabs.js";
import { open } from "./save-data.js";

const versions = async (factory: IDBFactory) =>
  Object.fromEntries((await factory.databases()).map((one) => [one.name, one.version]));

describe("tabs of a version from before the session gate (Codex review of PR #1447)", () => {
  test("a device with no databases, and one whose databases nobody has open: gone, and nothing is changed", async () => {
    const factory = new IDBFactory();
    const tabs = new OlderTabs(() => factory);
    expect(await tabs.gone(500)).toBe(true);
    expect(await versions(factory)).toEqual({});

    for (const spec of SAVED_DATABASES) (await open(factory, spec)).close();
    const packs = new IdbPackStore({ factory });
    await packs.list();
    await packs.close();
    const before = await versions(factory);
    // The watched versions are the ones the storage classes really open.
    expect(before).toEqual(Object.fromEntries(WATCHED_DATABASES.map((one) => [one.name, one.version])));
    expect(await tabs.gone(500)).toBe(true);
    expect(tabs.held).toBe(false);
    expect(await versions(factory)).toEqual(before);
  });

  // The storage classes are the ones the older versions have: they keep their connection and handle no version change.
  test.each<[string, (factory: IDBFactory) => Promise<unknown>]>([
    ["the packs every version opens as it starts", (factory) => new IdbPackStore({ factory }).list()],
    ["its decks", (factory) => new IdbDeckStorage(factory).list()],
    ["its saved games", (factory) => new IdbGameStorage(factory).list()],
    ["its campaigns", (factory) => new IdbCampaignStorage(factory).list()],
  ])("a page that has %s open is not gone", async (_, use) => {
    const factory = new IDBFactory();
    await use(factory);
    const tabs = new OlderTabs(() => factory);
    expect(await tabs.gone(40)).toBe(false);
    expect(tabs.held).toBe(true);
  });

  test("one that closes while it looks is gone, and its data is as it was", async () => {
    const factory = new IDBFactory();
    const old = new IdbPackStore({ factory });
    await old.list();
    const tabs = new OlderTabs(() => factory);
    const gone = tabs.gone(2000);
    setTimeout(() => void old.close(), 30);
    expect(await gone).toBe(true);
    expect(tabs.held).toBe(false);
    expect(await new IdbPackStore({ factory }).list()).toEqual([]);
  });

  test("a browser that will not open a database tells nothing, so it is no sign that they are gone", async () => {
    const broken = {
      open: () => {
        throw new Error("SecurityError");
      },
    } as unknown as IDBFactory;
    expect(await new OlderTabs(() => broken).gone(40)).toBe(false);
  });
});
