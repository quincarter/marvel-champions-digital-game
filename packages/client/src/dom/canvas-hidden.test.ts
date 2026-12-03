// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { canvasHidden } from "./canvas-hidden.js";

afterEach(() => document.body.replaceChildren());

describe("canvasHidden", () => {
  it("is true only while the shell hides the canvas under a routed page", () => {
    expect(canvasHidden()).toBe(false);
    const app = document.createElement("mc-app");
    document.body.append(app);
    expect(canvasHidden()).toBe(false);
    app.setAttribute("data-canvas", "overlay");
    expect(canvasHidden()).toBe(false);
    app.setAttribute("data-canvas", "hidden");
    expect(canvasHidden()).toBe(true);
  });
});
