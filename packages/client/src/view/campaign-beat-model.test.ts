import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { beatVillainName, campaignBeatFor } from "./campaign-beat-model.js";
import { loadCardText, resetCardTextForTest } from "./card-text.js";

const CROSSBONES_ID = "04058" as InstanceId;

function stateWith(round: number): GameState {
  return {
    round,
    instances: { [CROSSBONES_ID]: { cardId: "04058" } },
    cardPool: { "04058": { id: "04058", name: "Crossbones" } },
  } as unknown as GameState;
}

const flip = (stageIndex: number): GameEvent =>
  ({ type: "villainStageAdvanced", stageIndex, instanceId: CROSSBONES_ID }) as GameEvent;

const CAMPAIGN_CONFIG = { scenarioId: "crossbones", campaign: { campaignId: "trors", nodeId: "crossbones" } };

describe("campaignBeatFor", () => {
  test("null outside a campaign game", () => {
    expect(campaignBeatFor([flip(1)], stateWith(4), { scenarioId: "crossbones", campaign: null })).toBeNull();
    expect(campaignBeatFor([flip(1)], stateWith(4), null)).toBeNull();
  });

  test("null when the command has no stage flip", () => {
    expect(campaignBeatFor([{ type: "playerEliminated" } as GameEvent], stateWith(4), CAMPAIGN_CONFIG)).toBeNull();
  });

  test("null when the story has no line for that stage", () => {
    // The Rise of Red Skull's Crossbones only has lines for stages 2 and 3; stage 4 doesn't exist in the story.
    expect(campaignBeatFor([flip(3)], stateWith(4), CAMPAIGN_CONFIG)).toBeNull();
  });

  test("builds the beat for a stage the story does have a line for", () => {
    const beat = campaignBeatFor([flip(1)], stateWith(4), CAMPAIGN_CONFIG);
    expect(beat).toEqual({
      campaignId: "trors",
      nodeId: "crossbones",
      stage: 2,
      round: 4,
      villainCardId: "04058",
      villainName: "Crossbones",
      scenarioId: "crossbones",
    });
  });

  describe("in Spanish", () => {
    beforeEach(useSpanish);
    afterEach(() => {
      useEnglish();
      resetCardTextForTest();
    });
    test("the villain takes the name its Spanish card prints", async () => {
      await loadCardText("es", async () => ({ "04058": { n: "Nombre impreso" } }));
      expect(beatVillainName({ villainCardId: "04058", villainName: "Crossbones" })).toBe("Nombre impreso");
    });

    test("without the card text table, it takes the name the campaign bills it by", () => {
      expect(beatVillainName({ villainCardId: "04058", villainName: "Crossbones" })).toBe("Calavera");
      expect(beatVillainName({ villainCardId: "65057", villainName: "Krahllak" })).toBe("Krahllak");
      // Cards whose name differs from the billing ("The Collector", "Project Wideawake").
      expect(beatVillainName({ villainCardId: "16070", villainName: "Collector" })).toBe("El Coleccionista");
      expect(beatVillainName({ villainCardId: "21092", villainName: "Proxima Midnight" })).toBe("Medianoche Próxima");
      expect(beatVillainName({ villainCardId: "32084", villainName: "Sentinel" })).toBe("Centinela");
    });
  });
});
