import { describe, expect, it } from "vitest";
import type { Scenario } from "@mc/content";
import { CARDS_BY_ID, POOL_ENCOUNTER_SETS, POOL_SCENARIOS } from "../content/pool.js";
import { scenarioCardSections, scenarioCardsTotal, STAGES_SECTION_ID } from "./scenario-cards.js";

const WORDS = {
  stagesHeading: "Villain and main scheme",
  stagesNote: "Every stage",
  ownNote: "Own set",
  recommendedNote: "Recommended",
  villainWord: "Villain",
  mainSchemeWord: "Main scheme",
};
const ctx = { cards: CARDS_BY_ID, encounterSets: POOL_ENCOUNTER_SETS };
const scenario = (id: string): Scenario => {
  const found = POOL_SCENARIOS.find((s) => (s.id as string) === id);
  if (!found) throw new Error(`no scenario ${id}`);
  return found;
};

describe("every card of a scenario (#1387)", () => {
  it("Rhino: his three stages and both sides of each main scheme stage, then his own set, then Bomb Scare", () => {
    const rhino = scenario("rhino");
    const sections = scenarioCardSections(rhino, ctx, WORDS, { recommended: true });
    expect(sections.map((s) => [s.setId, s.note])).toEqual([
      [STAGES_SECTION_ID, "Every stage"],
      ["rhino", "Own set"],
      ["bomb_scare", "Recommended"],
    ]);
    const stages = sections[0]!.sheet.cards;
    expect(stages.filter((c) => c.type === "villain").map((c) => c.face.name)).toEqual([
      "Rhino I",
      "Rhino II",
      "Rhino III",
    ]);
    const scheme = stages.filter((c) => c.type === "main_scheme").map((c) => c.face.name);
    expect(scheme).toHaveLength(2);
    expect(scheme[0]).toMatch(/1A$/);
    expect(scheme[1]).toMatch(/1B$/);
    // The own set lists its encounter cards only: the villain and the scheme are in the stages section.
    expect(sections[1]!.sheet.cards.every((c) => c.type !== "villain" && c.type !== "main_scheme")).toBe(true);
    expect(sections[1]!.sheet.cards.length).toBeGreaterThan(0);
  });

  it("leaves the recommended sets out unless asked, and counts copies", () => {
    const rhino = scenario("rhino");
    const sections = scenarioCardSections(rhino, ctx, WORDS);
    expect(sections.map((s) => s.setId)).toEqual([STAGES_SECTION_ID, "rhino"]);
    const own = sections[1]!.sheet;
    expect(scenarioCardsTotal(sections)).toBe(sections[0]!.sheet.totalCards + own.totalCards);
  });

  it("The Wrecking Crew: all four villains and their four decks, though the scenario lists no set of its own", () => {
    const sections = scenarioCardSections(scenario("breakout"), ctx, WORDS);
    const villains = new Set(sections[0]!.sheet.cards.filter((c) => c.type === "villain").map((c) => c.face.cardId));
    expect(villains.size).toBe(4);
    expect(sections.map((s) => s.setId)).toEqual(
      expect.arrayContaining(["wrecker", "thunderball", "piledriver", "bulldozer"]),
    );
  });

  it("Kang's Expert villains, and every villain Shadows in the Night can draw", () => {
    const kang = scenarioCardSections(scenario("kang"), ctx, WORDS);
    expect(kang[0]!.sheet.cards.some((c) => c.face.cardId === "11034")).toBe(true);
    const shadows = scenarioCardSections(scenario("shadows-in-the-night"), ctx, WORDS);
    const drawn = new Set(shadows[0]!.sheet.cards.filter((c) => c.type === "villain").map((c) => c.face.cardId));
    expect(drawn.size).toBeGreaterThanOrEqual(6);
    expect(shadows.map((s) => s.setId)).toContain("dark_protege");
  });

  it("counts printed cards: a main scheme's two sides are one card", () => {
    const sections = scenarioCardSections(scenario("rhino"), ctx, WORDS);
    // Rhino I, II and III, and The Break-In! (1A/1B on one card).
    expect(sections[0]!.sheet.totalCards).toBe(4);
  });

  it("every scenario in the pool opens with at least its stages, and no set is listed twice", () => {
    for (const s of POOL_SCENARIOS) {
      const sections = scenarioCardSections(s, ctx, WORDS, { recommended: true });
      expect(sections.length, s.id as string).toBeGreaterThan(0);
      const ids = sections.map((section) => section.setId);
      expect(new Set(ids).size, s.id as string).toBe(ids.length);
    }
  });
});
