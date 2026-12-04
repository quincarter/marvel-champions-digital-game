import { describe, expect, it } from "vitest";
import {
  setupVariantOn,
  setupVariantsBriefingOf,
  setupVariantsOffered,
  withSetupVariant,
} from "./campaign-setup-variant-model.js";

const doom = { id: "doom", name: "Doom Mode", description: "Doom.", villainStages: [2, 4] };
const expertOnly = { id: "hard", name: "Hard", description: "Hard.", mode: "expert", villainStages: [3, 4] };
const scenario = { id: "x.pack.scenario", setupVariants: [doom, expertOnly] };

const record = (extra: object = {}): any => ({
  attempt: { nodeId: "node-2" },
  pack: { packs: [{ id: "pack", scenarios: [scenario] }] },
  ...extra,
});
const config = (extra: object = {}): any => ({ scenarioId: "x.pack.scenario", difficulty: "standard", ...extra });

describe("the Briefing's setup variants", () => {
  it("offers a pack scenario's variants for the mode played, and none without a composed issue or for a base scenario", () => {
    expect(setupVariantsOffered(record(), config()).map((v) => v.id)).toEqual(["doom"]);
    expect(setupVariantsOffered(record(), config({ difficulty: "expert" })).map((v) => v.id)).toEqual(["doom", "hard"]);
    expect(setupVariantsOffered(record({ attempt: undefined }), config())).toEqual([]);
    expect(setupVariantsOffered(record(), config({ scenarioId: "rhino" }))).toEqual([]);
    expect(setupVariantsOffered(record(), config({ modes: { skirmish: { villainVersion: "1" } } }))).toEqual([]);
  });

  it("is on only for the node it was set on, and reaches the game only while still offered", () => {
    const on = record({ setupVariant: { nodeId: "node-2", id: "doom" } });
    expect(setupVariantOn(on)).toBe("doom");
    expect(setupVariantsBriefingOf(on, config())).toEqual([
      { id: "doom", name: "Doom Mode", description: "Doom.", on: true, villainStages: [2, 4] },
    ]);
    expect(withSetupVariant(config(), on).setupVariantId).toBe("doom");
    expect(setupVariantOn(record({ setupVariant: { nodeId: "node-1", id: "doom" } }))).toBeNull();
    expect(withSetupVariant(config(), record({ setupVariant: { nodeId: "node-2", id: "hard" } })).setupVariantId).toBe(
      undefined,
    );
    expect(withSetupVariant(config(), record()).setupVariantId).toBeUndefined();
  });
});
