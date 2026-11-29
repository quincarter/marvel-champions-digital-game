import { afterEach, describe, expect, it, vi } from "vitest";
import { render, svg } from "lit";
import { svgOpTemplate } from "../svg-op.js";
import type { SvgOp } from "../svg-op.types.js";

afterEach(() => document.body.replaceChildren());

/** One of every operation the union has; a new `SvgOp` kind fails to compile here until it is listed. */
const EVERY: { [K in SvgOp["k"]]: Extract<SvgOp, { k: K }> } = {
  rect: { k: "rect", x: 1, y: 2, w: 3, h: 4 },
  circle: { k: "circle", cx: 5, cy: 6, r: 7 },
  line: { k: "line", x1: 0, y1: 1, x2: 2, y2: 3 },
  path: { k: "path", d: "M0 0L4 4" },
  text: { k: "text", x: 1, y: 2, text: "Hi", size: 10, weight: 700, anchor: "middle", fill: "#fff", font: "display" },
  image: { k: "image", href: "a.png", x: 0, y: 0, w: 8, h: 8 },
};

function draw(op: SvgOp, onImageError?: (href: string) => void): Element {
  const host = document.createElement("div");
  document.body.append(host);
  render(svg`<svg>${svgOpTemplate(op, onImageError)}</svg>`, host);
  return host.querySelector("svg")!.firstElementChild!;
}

describe("svgOpTemplate", () => {
  it.each(Object.keys(EVERY) as SvgOp["k"][])("draws a %s", (kind) => {
    const shape = draw(EVERY[kind]);
    expect(shape.tagName.toLowerCase()).toBe(kind === "text" ? "text" : kind);
  });

  it("gives a shape with no style the defaults: no fill, no stroke, width 1, full opacity", () => {
    const shape = draw(EVERY.rect);
    expect(shape.getAttribute("fill")).toBe("none");
    expect(shape.getAttribute("stroke")).toBe("none");
    expect(shape.getAttribute("stroke-width")).toBe("1");
    expect(shape.getAttribute("opacity")).toBe("1");
    expect(shape.getAttribute("stroke-dasharray")).toBe("none");
  });

  it("carries the style it is given, dash included", () => {
    const shape = draw({
      k: "circle",
      cx: 1,
      cy: 1,
      r: 2,
      fill: "red",
      stroke: "#000",
      sw: 3,
      alpha: 0.5,
      dash: [2, 3],
    });
    expect(shape.getAttribute("fill")).toBe("red");
    expect(shape.getAttribute("stroke-width")).toBe("3");
    expect(shape.getAttribute("opacity")).toBe("0.5");
    expect(shape.getAttribute("stroke-dasharray")).toBe("2 3");
  });

  it("reports a picture that failed to load", () => {
    const failed = vi.fn();
    const image = draw(EVERY.image, failed);
    image.dispatchEvent(new Event("error"));
    expect(failed).toHaveBeenCalledWith("a.png");
  });
});
