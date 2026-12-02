// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { HowToPlayModules } from "../../../view/how-to-play-model.js";
import { publishHowToPlayDebug } from "./how-to-play-debug.js";

type Debug = Record<string, () => unknown>;
const debug = (): Debug => (window as unknown as { __mcHowToPlayDebug: Debug }).__mcHowToPlayDebug;

const modules = {
  lessons: [{ id: "turn" }],
  aspects: [{ aspect: "aggression" }],
  boxes: [{ id: "core", title: "Core Set" }],
} as unknown as HowToPlayModules;

function boxed(x: number, y: number): HTMLElement {
  const element = document.createElement("div");
  element.getBoundingClientRect = () => ({ left: x, top: y, width: 10, height: 20 }) as DOMRect;
  return element;
}

afterEach(() => {
  delete (window as unknown as { __mcHowToPlayDebug?: unknown }).__mcHowToPlayDebug;
});

describe("the hub's e2e debug hook, published by the routed hub and by the hub over the Board", () => {
  it("gives each row's box on screen, and an empty box for a row that is not a stop", () => {
    const elements = new Map<string, Element>([
      ["lesson:turn", boxed(1, 2)],
      ["box:core", boxed(3, 4)],
    ]);
    publishHowToPlayDebug({
      modules,
      scroller: () => null,
      size: () => ({ width: 800, height: 600 }),
      elementOf: (key) => elements.get(key) ?? null,
    });
    expect(debug().lessons!()).toEqual([{ id: "turn", x: 1, y: 2, width: 10, height: 20 }]);
    expect(debug().boxes!()).toEqual([{ id: "core", title: "Core Set", x: 3, y: 4, width: 10, height: 20 }]);
    expect(debug().aspects!()).toEqual([{ id: "aggression", x: 0, y: 0, width: 0, height: 0 }]);
    expect(debug().reference!()).toEqual({ x: 0, y: 0, width: 0, height: 0 });
  });

  it("reads the viewport from the body's scroller, or the hub's size before it is drawn", () => {
    let scroller: HTMLElement | null = null;
    publishHowToPlayDebug({
      modules,
      scroller: () => scroller,
      size: () => ({ width: 800, height: 600 }),
      elementOf: () => null,
    });
    expect(debug().viewport!()).toEqual({ x: 0, y: 0, width: 800, height: 600 });
    scroller = boxed(5, 64);
    expect(debug().viewport!()).toEqual({ x: 5, y: 64, width: 10, height: 20 });
  });
});
