import { describe, expect, it } from "vitest";
import { modelIsStale } from "./model-staleness.js";

const at = (playAreaOrder: "played" | "type" | "cost" | "name", perilHidesHands = false) => ({
  playAreaOrder,
  perilHidesHands,
});

describe("modelIsStale", () => {
  it("is stale when the Play area order changed since the last draw", () => {
    expect(modelIsStale(at("played"), at("type"))).toBe(true);
    expect(modelIsStale(at("cost"), at("name"))).toBe(true);
  });
  it("is stale when Peril hides the other heroes' hands was switched either way (#1237)", () => {
    expect(modelIsStale(at("type", false), at("type", true))).toBe(true);
    expect(modelIsStale(at("type", true), at("type", false))).toBe(true);
  });
  it("is fresh when nothing it bakes in changed, or nothing was drawn yet", () => {
    expect(modelIsStale(at("type", true), at("type", true))).toBe(false);
    expect(modelIsStale(null, at("type"))).toBe(false);
  });
});
