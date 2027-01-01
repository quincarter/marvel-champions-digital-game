// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../../mc-media-frame/mc-media-frame.js";
import "../mc-media-why.js";

afterEach(() => document.body.replaceChildren());

/** A finger's press and release in the same place. */
function tap(element: Element): void {
  const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
  element.dispatchEvent(new PointerEvent("pointerdown", at));
  element.dispatchEvent(new PointerEvent("pointerup", at));
}

/** The click a phone sends after a finger's lift, which lands on whatever the next step drew there. */
const liftClick = (element: Element): boolean =>
  element.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail: 1 }));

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

  it("answers a finger's tap on Back and Continue, and not the click a lift on the step before sends (#1831)", async () => {
    const el = document.createElement("mc-media-why");
    el.heading = "Art and music now download separately";
    el.points = [];
    el.cta = "Continue";
    el.backLabel = "Back";
    document.body.append(el);
    await el.updateComplete;
    let back = 0;
    let next = 0;
    el.addEventListener("mc-media-back", () => (back += 1));
    el.addEventListener("mc-media-next", () => (next += 1));
    const root = el.shadowRoot!;
    const backButton = root.querySelector<HTMLElement>("[data-stop=back]")!;
    const nextButton = root.querySelector<HTMLElement>("[data-stop=next]")!;
    liftClick(backButton);
    liftClick(nextButton);
    expect([back, next], "the click a lift elsewhere sends").toEqual([0, 0]);
    tap(backButton);
    tap(nextButton);
    expect([back, next]).toEqual([1, 1]);
  });
});
