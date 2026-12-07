import { describe, expect, it } from "vitest";
import type { ScenarioChip } from "../../components/scenario-select/mc-scenario-chips/mc-scenario-chips.types.js";
import type { ScenarioHints } from "./hints.js";
import { pageModelOf, type PageInput } from "./page-model.js";

// The folded filters row of Choose a scenario with the "My packs" chip on (issue #1302).
const myPacks: ScenarioChip = { id: "my-packs", label: "My packs", selected: true };
const core = (selected: boolean): ScenarioChip => ({ id: "product:core", label: "Core Set", selected });

const inputOf = (chips: readonly ScenarioChip[], product: string | null): PageInput =>
  ({
    width: 400,
    wide: false,
    phone: true,
    hints: { glyph: () => null } as unknown as ScenarioHints,
    padMode: false,
    behindButton: true,
    folded: true,
    searchOpen: false,
    stagesOpen: false,
    filter: { text: "", product },
    chips,
    shelves: {},
    selection: { canContinue: false, selectedId: null },
    scenario: undefined,
    detail: null,
    difficulty: "standard",
    record: null,
    lock: null,
    unlockCost: 0,
    customize: null,
    liveSearchText: null,
  }) as unknown as PageInput;

describe("Choose a scenario's folded filters with My packs (issue #1302)", () => {
  it("shows the My packs chip when no product is chosen", () => {
    const filters = pageModelOf(inputOf([myPacks, core(false)], null)).filters;
    expect(filters.activeChip).toBe(myPacks);
    expect(filters.filtersButton?.label).toBe("Filters (1) ▸");
  });

  it("shows the chosen product over My packs, and counts both on the Filters button", () => {
    const filters = pageModelOf(inputOf([myPacks, core(true)], "core")).filters;
    expect(filters.activeChip?.id).toBe("product:core");
    expect(filters.filtersButton?.label).toBe("Filters (2) ▸");
  });
});
