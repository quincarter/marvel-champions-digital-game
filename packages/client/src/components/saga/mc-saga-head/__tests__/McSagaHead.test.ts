// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, wordsOf } from "../../test-support.js";
import "../mc-saga-head.js";

afterEach(() => document.body.replaceChildren());

describe("mc-saga-head", () => {
  it("says the status, the note and the name in capitals, with the pips under them", async () => {
    const el = await mount("mc-saga-head", {
      model: {
        status: "In progress · MC10",
        right: "Issue 3 of 5",
        name: "The Rise of Red Skull",
        pips: ["done", "done", "current", "empty", "empty"],
        pipsLabel: "Issue 3 of 5",
      },
    });
    const words = wordsOf(el);
    expect(words).toContain("IN PROGRESS · MC10");
    expect(words).toContain("ISSUE 3 OF 5");
    expect(find(el, ".name")?.textContent).toBe("THE RISE OF RED SKULL");
    expect(find(el, "mc-campaign-pips")).not.toBeNull();
  });

  it("draws no pips when the status has none", async () => {
    const el = await mount("mc-saga-head", {
      model: { status: "Open", right: "", name: "X", pips: null, pipsLabel: "" },
    });
    expect(find(el, "mc-campaign-pips")).toBeNull();
    expect(find(el, ".right")).toBeNull();
  });
});
