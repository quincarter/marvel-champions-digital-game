// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount } from "../../test-support.js";
import "../mc-count-up.js";

afterEach(() => document.body.replaceChildren());

describe("mc-count-up", () => {
  it("has the final number as its text from the first draw, whatever is counting over it", async () => {
    const el = await mount("mc-count-up", { value: 12, sign: "+" });
    expect(el.shadowRoot!.textContent!.trim()).toBe("+12");
  });
});
