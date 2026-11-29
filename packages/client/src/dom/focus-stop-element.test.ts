// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { composedContains, deepActiveElement, focusStopElement } from "./element-stops.js";

describe("focusStopElement: the route gives its stop real DOM focus", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  const control = (): { host: HTMLElement; button: HTMLButtonElement } => {
    const host = document.createElement("div");
    const button = document.createElement("button");
    host.attachShadow({ mode: "open" }).append(button);
    document.body.append(host);
    return { host, button };
  };

  it("moves focus off a stale control onto the stop's control", () => {
    const stale = control();
    const stop = control();
    stale.button.focus();
    expect(deepActiveElement()).toBe(stale.button);
    stop.button.tabIndex = -1;
    stop.host.tabIndex = -1;
    focusStopElement(stop.host);
    expect(composedContains(stop.host, deepActiveElement()!)).toBe(true);
    expect(deepActiveElement()).not.toBe(stale.button);
  });

  it("leaves a stop that already holds focus, and never focuses a text field", () => {
    const stop = control();
    stop.button.focus();
    focusStopElement(stop.host);
    expect(deepActiveElement()).toBe(stop.button);
    const other = control();
    const field = document.createElement("input");
    document.body.append(field);
    other.button.focus();
    focusStopElement(field);
    expect(deepActiveElement()).toBe(other.button);
  });
});
