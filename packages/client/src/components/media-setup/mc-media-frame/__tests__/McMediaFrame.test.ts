// @vitest-environment happy-dom
import { setThemeTab } from "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import type { McMediaFrame } from "../McMediaFrame.js";
import "../mc-media-frame.js";

afterEach(() => {
  setThemeTab(null);
  document.body.replaceChildren();
});

const rect = (element: Element, x: number, y: number, width: number, height: number) => {
  element.getBoundingClientRect = () => new DOMRect(x, y, width, height);
};

/** A frame in a routed page's outlet at (`x`, `y`) in the window, drawn at `scale`; its title spans 16 to 216. */
async function framed(x: number, y: number, scale = 1) {
  const outlet = document.createElement("div");
  outlet.id = "mc-outlet";
  Object.defineProperty(outlet, "offsetWidth", { value: 400 });
  rect(outlet, x, y, 400 * scale, 800 * scale);
  const frame = document.createElement("mc-media-frame") as McMediaFrame;
  outlet.append(frame);
  document.body.append(outlet);
  await frame.updateComplete;
  rect(frame, x, y, 400 * scale, 800 * scale);
  rect(frame.shadowRoot!.querySelector(".title")!, x + 16 * scale, y + 10 * scale, 200 * scale, 24 * scale);
  return frame;
}

const drop = (frame: McMediaFrame) => frame.style.getPropertyValue("--mc-media-drop");

describe("mc-media-frame and the dark mode tab", () => {
  it.each([
    [0, 0, 1],
    [100, 40, 1],
    [100, 40, 2],
  ])("measures the tab from its screen's corner (%i, %i, scale %i)", async (x, y, scale) => {
    const frame = await framed(x, y, scale);
    // Just past the title's end (216 + 6): clear, though the window's px would overlap or miss it once offset.
    setThemeTab({ left: 230, right: 270, bottom: 32 });
    expect(drop(frame)).toBe("0px");
    setThemeTab({ left: 180, right: 224, bottom: 32 });
    expect(drop(frame)).toBe("32px");
    // Left of the title altogether.
    setThemeTab({ left: 0, right: 8, bottom: 32 });
    expect(drop(frame)).toBe("0px");
  });
});
