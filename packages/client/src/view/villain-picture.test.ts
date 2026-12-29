import { describe, expect, it } from "vitest";
import { POOL_SCENARIOS } from "../content/pool.js";
import { villainPictureScenario, type VillainOnTable } from "./villain-picture.js";

const scenarioOf = (id: string) => POOL_SCENARIOS.find((scenario) => scenario.id === id)!;
const at = (id: string, over: Partial<VillainOnTable> = {}): string | null => {
  const scenario = scenarioOf(id);
  return villainPictureScenario({ scenario, cardId: scenario.villainCardId, villains: 1, teams: false, ...over });
};

describe("whose picture the villain's side shows", () => {
  it("shows a one-villain scenario's own picture", () => {
    expect(at("rhino")).toBe("rhino");
  });

  it("keeps it where the chosen villain stays set aside, until another card is the active villain", () => {
    expect(at("shadow-labyrinth")).toBe("shadow-labyrinth");
    expect(at("shadow-labyrinth", { cardId: "another" })).toBeNull();
  });

  it.each(["loki", "mansion-attack", "morlock-siege", "on-the-run", "god-of-lies", "shadows-in-the-night"])(
    "never shows %s's group picture, whichever villain it opens on",
    (id) => {
      expect(scenarioOf(id), id).toBeDefined();
      expect(at(id)).toBeNull();
    },
  );

  it("shows the card with several villains, in a team game, or with no scenario", () => {
    expect(at("rhino", { villains: 4 })).toBeNull();
    expect(at("rhino", { teams: true })).toBeNull();
    expect(at("rhino", { scenario: undefined })).toBeNull();
  });
});
