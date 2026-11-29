// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { seatCard } from "../../test-support.js";
import "../mc-dossier-seat-card.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-seat-card", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-seat-card", { model: seatCard });
    const words = wordsOf(el);
    expect(words).toContain("SPIDER-MAN");
    expect(words).toContain("SEAT #1 · LOCKED");
    expect(words).toContain("Aspect");
    expect(words).toContain("Justice");
  });
});
