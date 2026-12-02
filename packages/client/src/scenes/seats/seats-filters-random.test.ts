import { describe, expect, test } from "vitest";
import { filtersModelOf, type FiltersView } from "./seats-filters-model.js";

const view = (over: Partial<FiltersView>): FiltersView =>
  ({
    draft: { heroFilter: { text: "" }, seats: [], activeSeatIndex: 0 },
    deckOptions: [],
    narrow: false,
    behindButton: false,
    folded: true,
    searchOpen: false,
    typed: null,
    tipAspect: null,
    randomAvailable: false,
    rankedFor: null,
    ...over,
  }) as unknown as FiltersView;

const randomReason = (over: Partial<FiltersView>): string | null | undefined =>
  filtersModelOf(view(over)).buttons.find((b) => b.action === "random")?.disabled;

describe("Random's disabled reason (#1135)", () => {
  test("names the setting when it alone removes every candidate", () => {
    expect(randomReason({ randomSettingEmpty: true })).toContain("Random hero draws from");
  });
  test("otherwise the usual filters reason", () => {
    expect(randomReason({})).toContain("filters");
  });
  test("no reason while Random has candidates", () => {
    expect(randomReason({ randomAvailable: true, randomSettingEmpty: true })).toBeNull();
  });
});
