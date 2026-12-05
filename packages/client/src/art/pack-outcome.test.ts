import { describe, expect, it } from "vitest";
import { packOutcomeAsk, packOutcomeScene, type PackOutcomeLookup } from "./pack-outcome.js";

const lookup: PackOutcomeLookup = {
  picture: (role, code) =>
    code === "x.ff-namor-dh.01" && role !== "other" ? { key: `k:${role}`, url: `/${role}.webp` } : null,
  credit: (role, code) => (role === "villain-wins" && code === "x.ff-namor-dh.01" ? "  Sub-Mariner #1  " : undefined),
};

describe("packOutcomeScene", () => {
  it("a loss shows the pack's villain-wins picture and its credit, a win villain-loses with none", () => {
    expect(packOutcomeScene("loss", ["x.ff-namor-dh.01"], lookup)).toEqual({
      picture: { key: "k:villain-wins", url: "/villain-wins.webp" },
      credit: "Sub-Mariner #1",
    });
    expect(packOutcomeScene("win", ["x.ff-namor-dh.01"], lookup)).toEqual({
      picture: { key: "k:villain-loses", url: "/villain-loses.webp" },
    });
  });
  it("falls back to the next code, and to nothing for a pack without the pictures", () => {
    expect(packOutcomeScene("loss", [undefined, "x.ff-namor-dh.01"], lookup)?.picture.key).toBe("k:villain-wins");
    expect(packOutcomeScene("loss", ["x.other.01"], lookup)).toBeNull();
    expect(packOutcomeScene("loss", [], lookup)).toBeNull();
  });
  it("a concession shows neither scene", () => {
    expect(packOutcomeScene("conceded", ["x.ff-namor-dh.01"], lookup)).toBeNull();
  });
});

describe("a pack picture that fails to decode", () => {
  it("is skipped, so the generic scene shows", () => {
    expect(packOutcomeScene("loss", ["x.ff-namor-dh.01"], lookup, new Set(["k:villain-wins"]))).toBeNull();
    expect(packOutcomeScene("win", ["x.ff-namor-dh.01"], lookup, new Set(["k:villain-wins"]))).not.toBeNull();
  });
});

describe("packOutcomeAsk", () => {
  it("asks for the scenario's villain, then the one that ended the game", () => {
    expect(packOutcomeAsk("loss", "a", "b", false)).toEqual({ result: "loss", codes: ["a", "b"] });
  });
  it("asks for nothing without an outcome, in a competitive game, or after a concession", () => {
    expect(packOutcomeAsk(null, "a", "b", false)).toBeNull();
    expect(packOutcomeAsk("win", "a", "b", true)).toBeNull();
    expect(packOutcomeAsk("conceded", "a", "b", false)).toBeNull();
  });
});
