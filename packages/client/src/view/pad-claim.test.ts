import { afterEach, describe, expect, it } from "vitest";
import { claimPadButtons, padButtonClaimedElsewhere, releasePadButtons } from "./pad-claim.js";

afterEach(() => {
  releasePadButtons("Toast");
  releasePadButtons("Other");
});

describe("pad button claims", () => {
  it("hold a button back from every scene but the claimant", () => {
    claimPadButtons("Toast", [2, 11]);
    expect(padButtonClaimedElsewhere("Board", 2)).toBe(true);
    expect(padButtonClaimedElsewhere("Board", 11)).toBe(true);
    expect(padButtonClaimedElsewhere("Toast", 2)).toBe(false);
    expect(padButtonClaimedElsewhere("Board", 0)).toBe(false);
  });

  it("end when released or emptied, and a new claim replaces the old", () => {
    claimPadButtons("Toast", [2]);
    claimPadButtons("Toast", [11]);
    expect(padButtonClaimedElsewhere("Board", 2)).toBe(false);
    expect(padButtonClaimedElsewhere("Board", 11)).toBe(true);
    claimPadButtons("Toast", []);
    expect(padButtonClaimedElsewhere("Board", 11)).toBe(false);
    claimPadButtons("Toast", [2]);
    releasePadButtons("Toast");
    expect(padButtonClaimedElsewhere("Board", 2)).toBe(false);
  });
});
