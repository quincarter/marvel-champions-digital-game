import { afterEach, describe, expect, it } from "vitest";
import "../mc-overlay-panel";

afterEach(() => document.body.replaceChildren());

describe("mc-overlay-panel", () => {
  it("frames its content in one panel and sets its widest from max", async () => {
    const el = document.createElement("mc-overlay-panel");
    el.innerHTML = "<p>body</p>";
    el.max = 1120;
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".panel slot")).not.toBeNull();
    expect(el.style.getPropertyValue("--panel-max")).toBe("1120px");
  });

  it("is 640px wide by default", async () => {
    const el = document.createElement("mc-overlay-panel");
    document.body.append(el);
    await el.updateComplete;
    expect(el.style.getPropertyValue("--panel-max")).toBe("640px");
  });
});
