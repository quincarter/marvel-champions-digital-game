// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { composedContains, scrollerHolding } from "./scroll-target.js";

afterEach(() => document.body.replaceChildren());

class Child extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = '<div class="inner-scroller"><button class="deep"></button></div><slot></slot>';
  }
}
if (!customElements.get("scroll-target-child")) customElements.define("scroll-target-child", Child);

function build() {
  const outer = document.createElement("div");
  const column = document.createElement("div");
  const child = document.createElement("scroll-target-child") as Child;
  const slotted = document.createElement("button");
  child.append(slotted);
  column.append(child);
  const other = document.createElement("div");
  const right = document.createElement("button");
  other.append(right);
  outer.append(column, other);
  document.body.append(outer);
  const inner = child.shadowRoot!.querySelector<HTMLElement>(".inner-scroller")!;
  const deep = child.shadowRoot!.querySelector<HTMLElement>(".deep")!;
  return { outer, column, other, child, inner, deep, slotted, right };
}

describe("scrollerHolding", () => {
  it("picks the column that holds the focused control, not the first scroller", () => {
    const { column, other, right } = build();
    expect(scrollerHolding(right, [column, other])).toBe(other);
  });

  it("prefers the innermost scroller when scrollers are nested, whatever their order", () => {
    const { outer, column, right, slotted } = build();
    expect(scrollerHolding(slotted, [outer, column])).toBe(column);
    expect(scrollerHolding(slotted, [column, outer])).toBe(column);
    expect(scrollerHolding(right, [column, outer])).toBe(outer);
  });

  it("sees through shadow roots: a control inside a child's own scroller picks that scroller", () => {
    const { outer, column, inner, deep } = build();
    expect(composedContains(inner, deep)).toBe(true);
    expect(scrollerHolding(deep, [outer, column, inner])).toBe(inner);
  });

  it("follows a slot: light content a child draws in its shadow tree is held by the child's scroller", () => {
    const { outer, child, slotted } = build();
    expect(scrollerHolding(slotted, [outer, child])).toBe(child);
  });

  it("falls back to the first scroller with no target or no holder", () => {
    const { column, other } = build();
    expect(scrollerHolding(null, [column, other])).toBe(column);
    const loose = document.createElement("button");
    expect(scrollerHolding(loose, [column, other])).toBe(column);
    expect(scrollerHolding(loose, [])).toBeNull();
  });
});
