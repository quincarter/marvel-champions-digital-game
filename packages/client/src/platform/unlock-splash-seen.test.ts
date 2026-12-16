import { describe, expect, it } from "vitest";
import {
  UNLOCK_SPLASH_SEEN_KEY,
  baselineUnlockSplashSeen,
  rememberUnlockSplashSeen,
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
  it("knows nothing new before the baseline, then everything already won counts as seen", () => {
    const storage = memory();
    expect(unseenUnlockSplash(["trors"], storage)).toBeNull();
    baselineUnlockSplashSeen(["trors", "gmw"], storage);
    expect([...unlockSplashesSeen(storage)!]).toEqual(["gmw", "trors"]);
    expect(unseenUnlockSplash(["trors", "gmw", "mts"], storage)).toBe("mts");
  });

  it("leaves a stored record alone, and one mark covers both places", () => {
    const storage = memory({ [UNLOCK_SPLASH_SEEN_KEY]: "[]" });
    baselineUnlockSplashSeen(["trors"], storage);
    expect(unseenUnlockSplash(["trors"], storage)).toBe("trors");
    rememberUnlockSplashSeen("trors", storage);
    expect(unseenUnlockSplash(["trors"], storage)).toBeNull();
  });

  it("reads nonsense as no record", () => {
    expect(unlockSplashesSeen(memory({ [UNLOCK_SPLASH_SEEN_KEY]: "{oops" }))).toBeNull();
    expect(unlockSplashesSeen(memory({ [UNLOCK_SPLASH_SEEN_KEY]: '{"a":1}' }))).toBeNull();
  });
});
