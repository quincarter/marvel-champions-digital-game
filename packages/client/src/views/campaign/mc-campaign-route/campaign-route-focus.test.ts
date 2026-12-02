// @vitest-environment happy-dom
/** A campaign page's stops in the screen's order, and its rules on the focus service (blocked, the top row's pad). */
import { describe, expect, it, vi } from "vitest";
import { SCENES } from "../../../scenes/keys.js";
import { campaignFocusHandlers, campaignStopsOf } from "./campaign-route-focus.js";

function pageWith(...keys: string[]): HTMLElement {
  const page = document.createElement("div");
  for (const key of keys) {
    const button = document.createElement("button");
    button.dataset.stop = key;
    button.textContent = key;
    page.append(button);
  }
  document.body.replaceChildren(page);
  return page;
}

describe("campaignStopsOf", () => {
  it("reads the page's stops in page order, or in the order the screen arranges", () => {
    const page = pageWith("back", "cta", "dossier");
    expect(campaignStopsOf(page).order).toEqual(["back", "cta", "dossier"]);
    const arranged = campaignStopsOf(page, (keys) => ["cta", ...keys.filter((key) => key !== "cta"), "missing"]);
    expect(arranged.order).toEqual(["cta", "back", "dossier"]);
    expect([...arranged.byKey.keys()]).toEqual(["cta", "back", "dossier"]);
    expect(arranged.stops.map((stop) => stop.id)).toEqual(["cta", "back", "dossier"]);
  });

  it("a stop presses its control", () => {
    const page = pageWith("cta");
    const pressed = vi.fn();
    page.querySelector("button")!.addEventListener("click", pressed);
    campaignStopsOf(page).byKey.get("cta")!.activate();
    expect(pressed).toHaveBeenCalled();
  });
});

describe("campaignFocusHandlers", () => {
  const context = (keys: string[], leaving = false) => ({
    leaving: () => leaving,
    runningKeys: () => keys,
    screenKey: () => SCENES.campaignIssue,
  });

  it("carries the screen's rules and its order", () => {
    const onCancel = vi.fn();
    const handlers = campaignFocusHandlers(
      { onCancel, primary: () => "cta", onInspect: () => true },
      ["back", "cta"],
      context([SCENES.campaignIssue]),
    );
    expect(handlers.order).toEqual(["back", "cta"]);
    handlers.onCancel?.();
    expect(onCancel).toHaveBeenCalled();
    expect(handlers.primary?.()).toBe("cta");
    expect(handlers.onInspect?.()).toBe(true);
    expect(handlers.onTab).toBeUndefined();
  });

  it("is blocked while leaving, while an overlay owns the page, or by the screen's own rule", () => {
    let screenBlocked = false;
    const options = { blocked: () => screenBlocked };
    expect(campaignFocusHandlers(options, [], context([SCENES.campaignIssue])).blocked?.()).toBe(false);
    expect(campaignFocusHandlers(options, [], context([SCENES.campaignIssue], true)).blocked?.()).toBe(true);
    expect(campaignFocusHandlers(options, [], context([SCENES.campaignIssue, SCENES.inspect])).blocked?.()).toBe(true);
    screenBlocked = true;
    expect(campaignFocusHandlers(options, [], context([SCENES.campaignIssue])).blocked?.()).toBe(true);
  });

  it("leaves the pad to a pop-up of the top row", () => {
    const handlers = campaignFocusHandlers({}, [], context([SCENES.campaignIssue, SCENES.languagePopup]));
    expect(handlers.padHeld?.()).toBe(true);
    expect(campaignFocusHandlers({}, [], context([SCENES.campaignIssue])).padHeld?.()).toBe(false);
  });
});
