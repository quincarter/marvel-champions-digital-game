// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount } from "../../test-support.js";
import "../mc-cover-title.js";

afterEach(() => document.body.replaceChildren());

describe("mc-cover-title", () => {
  it("draws the name as two balanced lines in capitals", async () => {
    const el = await mount("mc-cover-title", { name: "The Rise of Red Skull" });
    expect(findAll(el, ".line").map((line) => line.textContent)).toEqual(["THE RISE OF", "RED SKULL"]);
  });

  it("draws a one-word name on one line, and nothing for no name", async () => {
    const one = await mount("mc-cover-title", { name: "Shadowland" });
    expect(findAll(one, ".line")).toHaveLength(1);
    const none = await mount("mc-cover-title", { name: "" });
    expect(findAll(none, ".line")).toHaveLength(0);
  });
});
