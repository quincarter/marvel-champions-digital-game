import { clientKey } from "@mc/sync-worker/client-key";
import { describe, expect, it } from "vitest";
import { SIGN_IN_TRIES, SIGN_IN_TRIES_PER_BLOCK, SIGN_IN_WINDOW_MS, SignInLimiter } from "./sign-in-limiter.js";

describe("SignInLimiter", () => {
  it("makes a key wait after its tries, until the window it began is over", () => {
    const limiter = new SignInLimiter();
    for (let i = 0; i < SIGN_IN_TRIES; i++) expect(limiter.take("198.51.100.7", 1_000)).toBe(0);
    expect(limiter.take("198.51.100.7", 2_000)).toBe(SIGN_IN_WINDOW_MS - 1_000);
    expect(limiter.take("198.51.100.8", 2_000), "another address").toBe(0);
    expect(limiter.take("198.51.100.7", 1_000 + SIGN_IN_WINDOW_MS)).toBe(0);
  });

  it("stops someone who has a whole IPv6 /48 and guesses from another network of it each time", () => {
    const limiter = new SignInLimiter();
    const from = (network: number) => clientKey(`2001:db8:1:${network.toString(16)}::1`);
    for (let i = 0; i < SIGN_IN_TRIES_PER_BLOCK; i++) expect(limiter.take(from(i), 0)).toBe(0);
    expect(limiter.take(from(60_000), 0)).toBe(SIGN_IN_WINDOW_MS);
    expect(limiter.take(clientKey("2001:db8:2::1"), 0), "another block").toBe(0);
  });

  it("gives a good sign-in's own try back, to its block as well, and no more than that", () => {
    const limiter = new SignInLimiter();
    const key = clientKey("2001:db8:1:1::1");
    for (let i = 0; i < SIGN_IN_TRIES_PER_BLOCK * 2; i++) {
      expect(limiter.take(key, 0)).toBe(0);
      limiter.giveBack(key);
    }
    for (let i = 0; i < SIGN_IN_TRIES; i++) expect(limiter.take(key, 0)).toBe(0);
    limiter.giveBack(key);
    expect(limiter.take(key, 0)).toBe(0);
    expect(limiter.take(key, 0)).toBeGreaterThan(0);
  });
});
