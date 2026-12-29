import { describe, expect, it } from "vitest";
import { POOL_CARDS, POOL_SCENARIOS } from "../../content/pool.js";
import type { TableCharacter } from "../table-layout.js";
import { matFor, SCAN_WINDOW, type MatArtSources } from "./mat-art.js";

const scan = { key: "card:scan", url: "/card-art/scan.webp" };
const picture = { key: "scene-art:full", url: "/art/full.jpg", focus: { y: 0.2 } };
const nothing: MatArtSources = { hero: () => null, villain: () => null };
const villain = (scenarioId: string | null): TableCharacter => ({ cardId: "01094", scan, scenarioId });

describe("what a mat prints", () => {
  it("takes the whole picture before the card's art window", () => {
    const full = matFor("villain", villain("rhino"), { ...nothing, villain: () => picture });
    expect(full.picture).toEqual({ url: picture.url, focus: picture.focus });
    expect(matFor("villain", villain("rhino"), nothing).picture).toEqual({ url: scan.url, crop: SCAN_WINDOW });
  });

  it("is bare ground with no one there or nothing to show", () => {
    expect(matFor("villain", null, nothing).picture).toBeNull();
    expect(matFor("villain", { cardId: "01094", scan: null, scenarioId: null }, nothing).kind).toBe("quiet");
  });

  it("finds the game's own picture for a one-villain scenario, and none for a villain without one", () => {
    const rhino = matFor("villain", villain("rhino"));
    expect(rhino.picture?.url).not.toBe(scan.url);
    expect(matFor("villain", villain(null)).picture?.url).toBe(scan.url);
    expect(POOL_SCENARIOS.some((scenario) => scenario.id === "rhino")).toBe(true);
  });

  it("gives every hero in the pool a picture, and one mat for both forms", () => {
    for (const card of POOL_CARDS.filter((card) => card.type === "hero_identity")) {
      const mat = matFor("hero", { cardId: card.id, scan, scenarioId: null });
      expect(mat.picture, card.name).not.toBeNull();
      expect(matFor("hero", { cardId: card.id, scan: null, scenarioId: null }).id, card.name).toBe(mat.id);
    }
  });
});
