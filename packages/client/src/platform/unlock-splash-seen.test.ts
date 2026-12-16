import { describe, expect, it } from "vitest";
import {
  UNLOCK_SPLASH_SEEN_KEY,
  baselineUnlockSplashSeen,
  mergeUnlockSplashSeen,
  rememberUnlockSplashSeen,
  splashIsNews,
  unlockSplashesSeen,
  unseenUnlockSplash,
} from "./unlock-splash-seen.js";

const memory = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};

describe("unlock splash seen marks (#1524)", () => {
  it("knows nothing new before the baseline; after it, only wins finished later are news", () => {
    const storage = memory();
    expect(splashIsNews("trors", 500, storage)).toBe(false);
    baselineUnlockSplashSeen(1000, storage);
    baselineUnlockSplashSeen(9999, storage);
    expect(unlockSplashesSeen(storage)!.since).toBe(1000);
    const wonAt: Record<string, number> = { trors: 900, gmw: 1500, mts: 2000 };
    expect(unseenUnlockSplash(["trors", "gmw", "mts"], (id) => wonAt[id]!, storage)).toBe("gmw");
  });

  it("one mark covers both places", () => {
    const storage = memory();
    baselineUnlockSplashSeen(0, storage);
    expect(splashIsNews("trors", 10, storage)).toBe(true);
    rememberUnlockSplashSeen("trors", 20, storage);
    expect(splashIsNews("trors", 10, storage)).toBe(false);
  });

  it("reads nonsense as no record", () => {
    expect(unlockSplashesSeen(memory({ [UNLOCK_SPLASH_SEEN_KEY]: "{oops" }))).toBeNull();
    expect(unlockSplashesSeen(memory({ [UNLOCK_SPLASH_SEEN_KEY]: '["trors"]' }))).toBeNull();
  });

  it("merges two devices' records: the earlier since, and every box either saw", () => {
    const merged = JSON.parse(
      mergeUnlockSplashSeen('{"since":2000,"seen":["gmw"]}', '{"since":1000,"seen":["trors"]}'),
    );
    expect(merged).toEqual({ since: 1000, seen: ["gmw", "trors"] });
    expect(JSON.parse(mergeUnlockSplashSeen("nonsense", '{"since":5,"seen":[]}'))).toEqual({ since: 5, seen: [] });
  });
});
