// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../../mc-media-frame/mc-media-frame.js";
import "../mc-media-why.js";

afterEach(() => document.body.replaceChildren());

describe("mc-media-why", () => {
  it("draws the two sizes, the points and Continue", async () => {
    const el = document.createElement("mc-media-why");
    el.heading = "Art and music now download separately";
    el.beforeSize = "1.4 GB";
    el.afterSize = "~40 MB";
    el.afterShare = 0.03;
    el.points = ["one", "two", "three"];
    el.cta = "Continue";
    document.body.append(el);
    await el.updateComplete;
    const root = el.shadowRoot!;
    expect(root.querySelector("h1")!.textContent).toBe("Art and music now download separately");
    expect([...root.querySelectorAll(".size")].map((s) => s.textContent)).toEqual(["1.4 GB", "~40 MB"]);
    expect(root.querySelectorAll(".points li")).toHaveLength(3);
    expect(el.style.getPropertyValue("--mc-media-share")).toBe("3.0%");
    let next = 0;
    el.addEventListener("mc-media-next", () => (next += 1));
    root.querySelector<HTMLElement>("[data-stop=next]")!.click();
    expect(next).toBe(1);
  });
});
