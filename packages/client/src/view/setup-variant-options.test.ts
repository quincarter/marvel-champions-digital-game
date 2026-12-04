import { afterEach, describe, expect, test } from "vitest";
import { packScenarioOffer } from "@mc/cards";
import type { Scenario } from "@mc/content";
import { initialSetupDraft } from "./setup-draft.js";
import { applySetupOption, optionActionsOf, reconcileWithOffer, setupOptionRowsOf } from "./setup-options.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { lt } from "../scenes/table-setup/text/lt.js";

afterEach(useEnglish);

// A pack scenario with Doom Mode (#1194): expert only, villain stages III to IV, and the card that prints it.
const scenario = {
  standardEncounterSetIds: ["standard"],
  expertEncounterSetIds: ["expert"],
  villainStages: { standard: [1, 2], expert: [2, 3] },
  setupVariants: [
    {
      id: "doom-mode",
      name: "Doom Mode",
      description: "Use Doctor Doom (III) and (IV) instead while playing expert mode.",
      mode: "expert",
      villainStages: [3, 4],
      revealCardId: "x.doom.34",
    },
  ],
} as unknown as Scenario;

const draftOf = (difficulty: "standard" | "expert") => ({
  ...initialSetupDraft({ scenarioId: "x-doom", seatDeckId: null, seed: 7 }),
  difficulty,
});
const offerOf = (difficulty: "standard" | "expert") => packScenarioOffer(scenario, { difficulty });
const rows = (difficulty: "standard" | "expert", on = false) =>
  setupOptionRowsOf(
    { ...draftOf(difficulty), ...(on ? { setupVariantId: "doom-mode" } : {}) },
    new Map(),
    offerOf(difficulty),
  ).filter((row) => row.id === "setupVariant:doom-mode");

describe("a pack scenario's setup variant row", () => {
  test("is offered in expert mode only, as a toggle card named for the variant", () => {
    expect(rows("standard")).toEqual([]);
    const [row] = rows("expert");
    expect(row).toMatchObject({ name: "Doom Mode", meta: "Off", active: false });
    expect(row?.control).toEqual({ kind: "toggle", action: "setupVariant:doom-mode" });
    expect(optionActionsOf(rows("expert"))).toEqual(["setupVariant:doom-mode"]);
  });

  test("turns on and off with its action, and reads the stage range once on", () => {
    const draft = draftOf("expert");
    const on = applySetupOption(draft, "setupVariant:doom-mode", offerOf("expert"));
    expect(on.setupVariantId).toBe("doom-mode");
    expect(rows("expert", true)[0]).toMatchObject({ meta: "On · stages III to IV", active: true });
    expect(applySetupOption(on, "setupVariant:doom-mode", offerOf("expert")).setupVariantId).toBeNull();
  });

  test("reads one stage, not a range from a stage to itself", () => {
    const one = { ...scenario, setupVariants: [{ ...scenario.setupVariants![0]!, villainStages: [2, 2] }] } as Scenario;
    const draft = { ...draftOf("expert"), setupVariantId: "doom-mode" };
    const row = setupOptionRowsOf(draft, new Map(), packScenarioOffer(one, { difficulty: "expert" })).find(
      (r) => r.id === "setupVariant:doom-mode",
    );
    expect(row?.meta).toBe("On · stage II");
    useSpanish();
    expect(lt("On · stage II")).toBe("Sí · etapa II");
  });

  test("is refused where the offer does not list it (standard mode, a stale id)", () => {
    const draft = draftOf("standard");
    expect(applySetupOption(draft, "setupVariant:doom-mode", offerOf("standard"))).toBe(draft);
    expect(applySetupOption(draftOf("expert"), "setupVariant:nope", offerOf("expert")).setupVariantId).toBeUndefined();
  });

  test("goes off when the mode changes to one that does not offer it", () => {
    const on = { ...draftOf("standard"), setupVariantId: "doom-mode" };
    expect(reconcileWithOffer(on, offerOf("standard")).setupVariantId).toBeNull();
    expect(reconcileWithOffer({ ...on, difficulty: "expert" }, offerOf("expert")).setupVariantId).toBe("doom-mode");
  });

  test("has its stage line in Spanish", () => {
    useSpanish();
    expect(lt("On · stages III to IV")).toBe("Sí · etapas III a IV");
  });
});
