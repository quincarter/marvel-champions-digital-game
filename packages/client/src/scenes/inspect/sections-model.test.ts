import { describe, expect, test } from "vitest";
import type { InspectContext } from "./context.js";
import { linkedRowsOf } from "./sections-model.js";

const ctxWith = (linked: InspectContext["linked"]): InspectContext => ({ linked }) as InspectContext;

describe("linkedRowsOf (#1135)", () => {
  test("each linked card is a chip that opens it by card id", () => {
    const rows = linkedRowsOf(
      ctxWith({
        brings: [{ cardId: "63035", name: "Linked Thing" }],
        broughtBy: [{ cardId: "63030", name: "Double-Cross" }],
      }),
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]!.chips).toEqual([{ text: "Linked Thing", action: { type: "cardId", id: "63035" } }]);
    expect(rows[1]!.chips[0]!.action).toEqual({ type: "cardId", id: "63030" });
  });

  test("a card with no links adds no rows", () => {
    expect(linkedRowsOf(ctxWith(null))).toEqual([]);
    expect(linkedRowsOf(ctxWith({ brings: [], broughtBy: [] }))).toEqual([]);
  });
});
