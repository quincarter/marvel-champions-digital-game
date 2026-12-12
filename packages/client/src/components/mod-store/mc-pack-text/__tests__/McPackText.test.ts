// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pack-text.js";
import { mount } from "../../shared/__tests__/test-mount.js";
import type { McPackText } from "../McPackText.js";

describe("mc-pack-text", () => {
  it("says its text in a span inside the box named list:text", async () => {
    const el = await mount<McPackText>("mc-pack-text", { body: "First.\n\nSecond." });
    expect(el.shadowRoot!.querySelector('[data-key="list:text"] > .body')!.textContent).toBe("First.\n\nSecond.");
    el.remove();
  });
});
