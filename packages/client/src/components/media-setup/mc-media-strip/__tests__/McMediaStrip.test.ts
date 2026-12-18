// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-media-strip.js";

afterEach(() => document.body.replaceChildren());

describe("mc-media-strip", () => {
  it("draws the percent, what is downloading and the bar, with nothing focusable", async () => {
    const el = document.createElement("mc-media-strip");
    el.percent = "62%";
    el.heading = "Downloading cards";
    el.detail = "Core Set · about 2 min left";
    el.fraction = 0.62;
    el.label = "Download progress";
    document.body.append(el);
    await el.updateComplete;
    const root = el.shadowRoot!;
    expect(root.querySelector(".pct")!.textContent).toBe("62%");
    expect(root.querySelector(".heading")!.textContent).toBe("Downloading cards");
    expect(root.querySelector(".detail")!.textContent).toBe("Core Set · about 2 min left");
    const bar = root.querySelector("[role=progressbar]")!;
    expect(bar.getAttribute("aria-valuenow")).toBe("62");
    expect(bar.getAttribute("aria-label")).toBe("Download progress");
    expect(el.style.getPropertyValue("--mc-strip-done")).toBe("62.0%");
    expect(root.querySelector("button, a, [tabindex], [data-stop]")).toBeNull();
  });
});
