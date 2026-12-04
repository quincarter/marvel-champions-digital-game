import { describe, expect, it } from "vitest";
import { draw, forcedInterrupt, on, response } from "./index.js";
import { validateDefinition } from "./validate.js";

describe("a response to an encounter card revealed", () => {
  it("is refused on the reveal in progress, which has no response window, and names the event that does", () => {
    expect(validateDefinition(response(on.encounterCardRevealed(), draw(1)))).toContain(
      "encounterCardRevealing is interrupt-only: after an encounter card is revealed is on.youRevealEncounterCard (cardRevealed)",
    );
  });
  it("is fine on the finished reveal, and an interrupt to the reveal in progress is fine", () => {
    expect(validateDefinition(response(on.youRevealEncounterCard(), draw(1)))).toEqual([]);
    expect(validateDefinition(forcedInterrupt(on.encounterCardRevealed(), draw(1)))).toEqual([]);
  });
});
