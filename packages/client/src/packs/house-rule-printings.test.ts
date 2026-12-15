/** A trait house-rule pack loads with one derived identity printing per identity it names (issue #1443). */
import { describe, expect, it } from "vitest";
import { assemblePack, type PackSource } from "@mc/mod-sdk/build";
import { loadPackRuntime } from "./pack-load.js";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

function load(houseRule: NonNullable<PackSource["author"]["houseRule"]>) {
  const pack = assemblePack({
    author: {
      id: "test-rule",
      version: "1.0.0",
      kind: "house-rule",
      name: "Test Rule",
      authors: ["Tester"],
      description: "A house rule for the tests.",
      license: "test",
      requires: { app: ">=0.1.0" },
      languages: { base: "en", available: ["en"] },
      houseRule,
    },
    cards: [],
    abilities: {},
    decks: [],
    scenarios: [],
    assets: new Map([
      ["CREDITS.md", bytes("credits")],
      ["PERMISSION.md", bytes("permission")],
      ["cards/en/01001a.webp", bytes("face 1")],
      ["cards/en/14001b.webp", bytes("face 2")],
    ]),
  });
  return loadPackRuntime(pack.manifest, pack.files);
}

describe("house-rule printings", () => {
  it("derives one printing per identity named by the trait additions", () => {
    const result = load({
      traitAdditions: [
        { code: "01001a", traits: ["Web-Warrior"] },
        { code: "14001b", traits: ["Mutant"] },
      ],
    });
    if (!result.ok) throw new Error(result.reason);
    expect(result.runtime.printings?.map((printing) => printing.id)).toEqual([
      "x.test-rule.01001a",
      "x.test-rule.14001a",
    ]);
    expect(result.runtime.printings?.[1]?.alterEgo?.id).toBe("x.test-rule.14001b");
  });
});
