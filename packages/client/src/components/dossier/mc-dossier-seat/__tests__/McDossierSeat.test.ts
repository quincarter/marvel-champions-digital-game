// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { seatSwitch } from "../../test-support.js";
import "../mc-dossier-seat.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-seat", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-seat", { model: seatSwitch });
    const words = wordsOf(el);
    expect(words).toContain("HAWKEYE");
    expect(words).toContain("Seat #2");
  });
});
