// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-account-space.js";

afterEach(() => document.body.replaceChildren());

async function draw(warning: string | null) {
  const el = document.createElement("mc-account-space");
  el.model = { heading: "Cloud space used", text: "2 MB of 10 MB used", fraction: 0.2, warning };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-account-space", () => {
  it("says it in words beside the bar", async () => {
    const el = await draw(null);
    expect(el.shadowRoot!.textContent).toContain("2 MB of 10 MB used");
    expect(el.shadowRoot!.querySelector(".bar")!.getAttribute("aria-hidden")).toBe("true");
    expect(el.hasAttribute("full")).toBe(false);
    expect(el.style.getPropertyValue("--used")).toBe("20%");
    expect(el.shadowRoot!.querySelector("[style]")).toBeNull();
  });

  it("warns", async () => {
    const el = await draw("Nearly full");
    expect(el.shadowRoot!.querySelector(".warning")!.textContent).toBe("Nearly full");
    expect(el.hasAttribute("full")).toBe(true);
  });
});
