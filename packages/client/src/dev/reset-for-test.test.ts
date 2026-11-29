import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { clearAllDatabases, resetForTest, type ResetForTestDeps } from "./reset-for-test.js";

/** Fake deps that log each call in order, with a jump for `?screen=` addresses. */
function fakeDeps(): { deps: ResetForTestDeps; calls: string[]; storage: Map<string, string> } {
  const calls: string[] = [];
  const storage = new Map<string, string>([["mc-stale", "left by the last spec"]]);
  let address = "/";
  const deps: ResetForTestDeps = {
    stopScreens: async () => {
      calls.push("stopScreens");
    },
    localStorage: {
      clear: () => {
        calls.push("localStorage.clear");
        storage.clear();
      },
      setItem: (key, value) => {
        calls.push(`localStorage.setItem ${key}`);
        storage.set(key, value);
      },
    },
    sessionStorage: { clear: () => calls.push("sessionStorage.clear") },
    clearDatabases: async () => {
      calls.push("clearDatabases");
    },
    reloadSettings: () => calls.push(`reloadSettings ${storage.get("mc-settings") ?? "none"}`),
    refreshProgress: async () => calls.push("refreshProgress"),
    setAddress: (url) => {
      calls.push(`setAddress ${url}`);
      address = url;
    },
    devJump: async () => {
      const screen = new URLSearchParams(address.slice(address.indexOf("?") + 1)).get("screen");
      return screen ? { key: `Jump:${screen}` } : null;
    },
    enterJump: (jump) => calls.push(`enterJump ${jump.key}`),
    openTitle: () => calls.push("openTitle"),
  };
  return { deps, calls, storage };
}

describe("resetForTest", () => {
  it("stops the screens, swaps the storage, re-reads settings and progress, then opens Title", async () => {
    const { deps, calls, storage } = fakeDeps();
    const landed = await resetForTest(deps, { query: "unlock=all", storage: { "mc-settings": '{"version":1}' } });
    expect(landed).toBe("Title");
    expect(calls).toEqual([
      "stopScreens",
      "localStorage.clear",
      "sessionStorage.clear",
      "localStorage.setItem mc-settings",
      "clearDatabases",
      'reloadSettings {"version":1}',
      "refreshProgress",
      "setAddress /?unlock=all",
      "openTitle",
    ]);
    expect([...storage.keys()]).toEqual(["mc-settings"]);
  });

  it("opens a ?screen= dev jump's screen in place of Title", async () => {
    const { deps, calls } = fakeDeps();
    expect(await resetForTest(deps, { query: "?unlock=all&screen=settings" })).toBe("Jump:settings");
    expect(calls.slice(-2)).toEqual(["setAddress /?unlock=all&screen=settings", "enterJump Jump:settings"]);
    expect(calls).not.toContain("openTitle");
  });

  it("clears storage only after the stopped screens have finished shutting down", async () => {
    const { deps, storage } = fakeDeps();
    // A screen that writes as it shuts down, a tick after its stop was asked for.
    deps.stopScreens = () =>
      new Promise<void>((resolve) =>
        setTimeout(() => {
          storage.set("mc-written-on-shutdown", "1");
          resolve();
        }, 5),
      );
    await resetForTest(deps);
    expect(storage.has("mc-written-on-shutdown")).toBe(false);
  });

  it("with no options clears everything and lands on a bare address", async () => {
    const { deps, calls, storage } = fakeDeps();
    expect(await resetForTest(deps)).toBe("Title");
    expect(calls).toContain("setAddress /");
    expect(calls).toContain("reloadSettings none");
    expect(storage.size).toBe(0);
  });
});

describe("clearAllDatabases", () => {
  it("empties every store and keeps the databases", async () => {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("mc-reset-test", 1);
      open.onupgradeneeded = () => {
        open.result.createObjectStore("games");
        open.result.createObjectStore("decks");
      };
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction(["games", "decks"], "readwrite");
        tx.objectStore("games").put({ id: 1 }, "a");
        tx.objectStore("decks").put({ id: 2 }, "b");
        tx.oncomplete = () => {
          open.result.close();
          resolve();
        };
      };
    });
    await clearAllDatabases();
    const counts = await new Promise<number[]>((resolve, reject) => {
      const open = indexedDB.open("mc-reset-test");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction(["games", "decks"]);
        const games = tx.objectStore("games").count();
        const decks = tx.objectStore("decks").count();
        tx.oncomplete = () => {
          open.result.close();
          resolve([games.result, decks.result]);
        };
      };
    });
    expect(counts).toEqual([0, 0]);
    expect((await indexedDB.databases()).map((db) => db.name)).toContain("mc-reset-test");
  });
});
