import { describe, expect, it } from "vitest";
import { outcomeWords } from "./outcome-words.js";

describe("outcomeWords", () => {
  it("says nothing for an accepted request", () => {
    expect(outcomeWords({ ok: true })).toBeNull();
  });

  it("says each refusal in words and adds the host's own reason", () => {
    expect(outcomeWords({ ok: false, refused: "not-offered" })).toBe("The campaign does not offer that.");
    expect(outcomeWords({ ok: false, refused: "illegal", reason: "A campaign hero cannot change (MC10 p. 3)." })).toBe(
      "The host cannot accept that. A campaign hero cannot change (MC10 p. 3).",
    );
    expect(outcomeWords({ ok: false, refused: "timeout" })).toBe("The host did not answer. Try again.");
    expect(outcomeWords({ ok: false, refused: "stale" })).toContain("out of date");
  });
});
