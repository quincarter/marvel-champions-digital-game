import { describe, expect, it } from "vitest";
import { packOutcomeAsk, packOutcomeScene, type PackOutcomeLookup } from "./pack-outcome.js";

const lookup: PackOutcomeLookup = {
  picture: (role, code) =>
    code === "x.ff-namor-dh.01" && role !== "other" ? { key: `k:${role}`, url: `/${role}.webp` } : null,
  credit: (role, code) => (role === "villain-wins" && code === "x.ff-namor-dh.01" ? "  Sub-Mariner #1  " : undefined),
};

describe("packOutcomeScene", () => {
  it("a loss shows the pack's villain-wins picture and its credit, a win villain-loses with none", () => {
    expect(packOutcomeScene("loss", ["x.ff-namor-dh.01"], undefined, lookup)).toEqual({
      picture: { key: "k:villain-wins", url: "/villain-wins.webp" },
      credit: "Sub-Mariner #1",
    });
    expect(packOutcomeScene("win", ["x.ff-namor-dh.01"], undefined, lookup)).toEqual({
      picture: { key: "k:villain-loses", url: "/villain-loses.webp" },
    });
  });
  it("falls back to the next code, and to nothing for a pack without the pictures", () => {
    expect(packOutcomeScene("loss", [undefined, "x.ff-namor-dh.01"], undefined, lookup)?.picture.key).toBe(
      "k:villain-wins",
    );
    expect(packOutcomeScene("loss", ["x.other.01"], undefined, lookup)).toBeNull();
    expect(packOutcomeScene("loss", [], undefined, lookup)).toBeNull();
  });
  it("a concession shows neither scene", () => {
    expect(packOutcomeScene("conceded", ["x.ff-namor-dh.01"], undefined, lookup)).toBeNull();
  });
});

describe("a pack picture that fails to decode", () => {
  it("is skipped, so the generic scene shows", () => {
    expect(packOutcomeScene("loss", ["x.ff-namor-dh.01"], undefined, lookup, new Set(["k:villain-wins"]))).toBeNull();
    expect(
      packOutcomeScene("win", ["x.ff-namor-dh.01"], undefined, lookup, new Set(["k:villain-wins"])),
    ).not.toBeNull();
  });
});

describe("packOutcomeAsk", () => {
  it("asks for the scenario's villain, then the one that ended the game", () => {
    expect(packOutcomeAsk("loss", "a", "b", false, "p")).toEqual({
      result: "loss",
      codes: ["a", "b"],
      scenarioPackId: "p",
    });
  });
  it("asks for nothing without an outcome, in a competitive game, or after a concession", () => {
    expect(packOutcomeAsk(null, "a", "b", false)).toBeNull();
    expect(packOutcomeAsk("win", "a", "b", true)).toBeNull();
    expect(packOutcomeAsk("conceded", "a", "b", false)).toBeNull();
  });
});

describe("a pack scenario with a villain from elsewhere", () => {
  // The scenario's pack (`ff-namor-dh`) lists its own scenes under another pack's or the base game's villain code.
  const pack: Record<string, Record<string, string>> = {
    "ff-namor-dh": { "villain-wins:01097": "own-base", "villain-wins:x.req.01": "own-req" },
    req: { "villain-wins:x.req.01": "required-pack's own" },
  };
  const from: PackOutcomeLookup = {
    picture: (role, code, packId) => {
      const id = packId ?? (code.startsWith("x.") ? code.split(".")[1]! : "core");
      const name = pack[id]?.[`${role}:${code}`];
      return name ? { key: `k:${name}`, url: `/${name}` } : null;
    },
    credit: (role, code, packId) => (packId === "ff-namor-dh" && code === "01097" ? `credit ${role}` : undefined),
  };

  it("shows the scenario pack's picture and credit for a base-game villain", () => {
    expect(packOutcomeScene("loss", ["01097"], "ff-namor-dh", from)).toEqual({
      picture: { key: "k:own-base", url: "/own-base" },
      credit: "credit villain-wins",
    });
  });
  it("prefers the scenario pack's picture over the required pack's own for that villain", () => {
    expect(packOutcomeScene("loss", ["x.req.01"], "ff-namor-dh", from)?.picture.key).toBe("k:own-req");
  });
  it("falls back to the villain's own pack, then to nothing", () => {
    expect(packOutcomeScene("loss", ["x.req.01"], "ff-other", from)?.picture.key).toBe("k:required-pack's own");
    expect(packOutcomeScene("loss", ["01097"], "ff-other", from)).toBeNull();
  });
  it("uses the villain's own pack when the scenario pack's picture failed to load", () => {
    const failed = new Set(["k:own-req"]);
    expect(packOutcomeScene("loss", ["x.req.01"], "ff-namor-dh", from, failed)?.picture.key).toBe(
      "k:required-pack's own",
    );
  });
  it("never asks a base scenario's pack code", () => {
    expect(packOutcomeAsk("loss", "01094", "01094", false, "core", false)?.scenarioPackId).toBeUndefined();
    expect(packOutcomeAsk("loss", "x.p.01", "x.p.01", false, "p", true)?.scenarioPackId).toBe("p");
  });
});
