import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test } from "vitest";
import { SAVED_DATABASES } from "../save-data/databases.js";
import { IdbReplaceStaging, REPLACE_STAGING_DB, StagingBusyError, type StagedReplace } from "./sync-replace-staging.js";

const staged: StagedReplace = {
  previous: "OLD",
  next: "NEW",
  records: [{ key: "db:mc-decks:decks:b", value: { id: "b", name: "Deck B" }, hash: "hb" }],
  before: ["db:mc-decks:decks:b", "ls:mc-guide"],
  kept: {
    meta: { cursor: 4, lastSyncedAt: 30, spaceId: "space", epoch: 2 },
    entries: [{ key: "db:mc-decks:decks:b", recordKey: "r", version: 1, hash: "h", stamp: 6, deleted: false }],
  },
};

describe("IdbReplaceStaging", () => {
  test("its database never travels in an export or a sync", () => {
    expect(REPLACE_STAGING_DB.startsWith("mc-")).toBe(false);
    expect(SAVED_DATABASES.map((d) => d.name)).not.toContain(REPLACE_STAGING_DB);
  });

  test("starts empty, keeps one staged replace across instances, and clears", async () => {
    const factory = new IDBFactory();
    const store = new IdbReplaceStaging(factory);
    expect(await store.read()).toBeNull();
    await store.write(staged);
    expect(await new IdbReplaceStaging(factory).read()).toEqual(staged);
    await store.write({ ...staged, previous: null, kept: null });
    expect(await store.read()).toEqual({ ...staged, previous: null, kept: null });
    await store.clear();
    expect(await new IdbReplaceStaging(factory).read()).toBeNull();
  });

  test("keeps the first sync's writes apart, the latest hash of each key, and forgets them on a new staging", async () => {
    const factory = new IDBFactory();
    const store = new IdbReplaceStaging(factory);
    await store.write(staged);
    await store.recordWrites([{ key: "db:mc-decks:decks:a", hash: "h1" }]);
    await store.recordWrites([
      { key: "db:mc-decks:decks:a", hash: "h2" },
      { key: "ls:mc-guide", hash: "h3" },
    ]);
    expect(await new IdbReplaceStaging(factory).read()).toEqual({
      ...staged,
      writes: [
        { key: "db:mc-decks:decks:a", hash: "h2" },
        { key: "ls:mc-guide", hash: "h3" },
      ],
    });
    await store.write(staged);
    expect(await store.read()).toEqual(staged);
    await store.recordWrites([{ key: "db:mc-decks:decks:a", hash: "h1" }]);
    await store.clear();
    expect(await store.read()).toBeNull();
  });

  test("a commit marks the staged join across instances; a new staging forgets it, a clear drops it", async () => {
    const factory = new IDBFactory();
    const store = new IdbReplaceStaging(factory);
    await store.commit();
    expect(await store.read()).toBeNull();
    await store.write(staged);
    await store.recordWrites([{ key: "db:mc-decks:decks:a", hash: "h1" }]);
    await store.commit();
    await store.commit();
    expect(await new IdbReplaceStaging(factory).read()).toEqual({
      ...staged,
      committed: true,
      writes: [{ key: "db:mc-decks:decks:a", hash: "h1" }],
    });
    await store.write({ ...staged, committed: true });
    expect(await store.read()).toEqual(staged);
    await store.commit();
    await store.clear();
    expect(await new IdbReplaceStaging(factory).read()).toBeNull();
  });

  test("each staging belongs to its operation: another tab's join can't overwrite, record into, commit or drop it", async () => {
    const factory = new IDBFactory();
    const tab1 = new IdbReplaceStaging(factory);
    const tab2 = new IdbReplaceStaging(factory);
    const mine = { ...staged, operation: "op-1" };
    await tab1.write(mine);
    await expect(tab2.write({ ...staged, next: "THIRD", operation: "op-2" })).rejects.toBeInstanceOf(StagingBusyError);
    await expect(tab2.recordWrites([{ key: "k", hash: "h" }], "op-2")).rejects.toBeInstanceOf(StagingBusyError);
    await tab2.commit("op-2");
    await tab2.clear("op-2");
    expect(await tab1.read()).toEqual(mine);
    await tab1.recordWrites([{ key: "k", hash: "h" }], "op-1");
    await tab1.commit("op-1");
    expect(await tab2.read()).toEqual({ ...mine, writes: [{ key: "k", hash: "h" }], committed: true });
    await tab1.clear("op-1");
    expect(await tab2.read()).toBeNull();
    // Free again: the other operation may stage now.
    await tab2.write({ ...staged, operation: "op-2" });
    expect((await tab1.read())?.operation).toBe("op-2");
  });
});
