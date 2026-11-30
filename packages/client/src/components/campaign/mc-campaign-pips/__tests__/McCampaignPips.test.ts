// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount } from "../../test-support.js";
import "../mc-campaign-pips.js";

afterEach(() => document.body.replaceChildren());

describe("mc-campaign-pips", () => {
  it("draws one pip per issue, in the state it is given", async () => {
    const el = await mount("mc-campaign-pips", { pips: ["done", "current", "empty", "empty"], label: "Issue 2 of 4" });
    const pips = findAll(el, ".pip");
    expect(pips.map((pip) => pip.getAttribute("data-state"))).toEqual(["done", "current", "empty", "empty"]);
    expect(el.shadowRoot!.querySelector(".strip")?.getAttribute("aria-label")).toBe("Issue 2 of 4");
  });

  it("draws nothing for no issues", async () => {
    const el = await mount("mc-campaign-pips");
    expect(findAll(el, ".pip")).toHaveLength(0);
  });
});
