import { describe, expect, it } from "vitest";
import type { PerRoundThreat } from "./per-round-threat.js";
import { schemeTokenStrips, schemeTokenStripsForRoom } from "./scheme-token-strips.js";

const perRound: PerRoundThreat = { total: 4, sources: [] };

describe("schemeTokenStrips", () => {
  it("says every counter kind and the acceleration tokens, generically", () => {
    const strips = schemeTokenStrips({
      counters: [
        { name: "test", count: 2 },
        { name: "time", count: 1 },
      ],
      accelerationTokens: 3,
      perRound,
    });
    expect(strips).toEqual([
      { kind: "counter", text: "test counters ×2" },
      { kind: "counter", text: "time counter ×1" },
      { kind: "acceleration", text: "ACCELERATION TOKENS ×3" },
    ]);
  });
  it("words one counter in the singular and in Spanish", () => {
    const strips = schemeTokenStrips({ counters: [{ name: "test", count: 1 }], accelerationTokens: 0 }, "es");
    expect(strips[0]!.text).toBe("Contador de test ×1");
    expect(schemeTokenStrips({ counters: [{ name: "test", count: 3 }], accelerationTokens: 0 }, "es")[0]!.text).toBe(
      "Contadores de test ×3",
    );
  });
  it("skips the acceleration strip when the subtitle already shows Accel ×N, and with nothing on the card", () => {
    expect(schemeTokenStrips({ counters: [], accelerationTokens: 2, perRound: null })).toEqual([]);
    expect(schemeTokenStrips({ counters: [], accelerationTokens: 0, perRound })).toEqual([]);
  });
});

describe("schemeTokenStripsForRoom", () => {
  const strips = [
    { kind: "counter", text: "TEST COUNTER ×1" },
    { kind: "acceleration", text: "ACCELERATION TOKENS ×2" },
  ] as const;
  it("keeps separate lines when they all fit, or when one line can't hold them joined", () => {
    expect(schemeTokenStripsForRoom(strips, true, () => true)).toEqual(strips);
    expect(schemeTokenStripsForRoom(strips, false, () => false)).toEqual(strips);
  });
  it("joins them into one line when the room is short but the width is there", () => {
    expect(schemeTokenStripsForRoom(strips, false, () => true)).toEqual([
      { kind: "acceleration", text: "TEST COUNTER ×1 · ACCELERATION TOKENS ×2" },
    ]);
  });
});
