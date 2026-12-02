import { describe, expect, it } from "vitest";
import { clearParentSizing, freeGameParent, type InlineStyle } from "./game-parent.js";

function styleOf(values: Record<string, string>): InlineStyle & { readonly values: Record<string, string> } {
  return {
    values,
    getPropertyValue: (property) => values[property] ?? "",
    removeProperty: (property) => {
      const old = values[property] ?? "";
      delete values[property];
      return old;
    },
  };
}

describe("clearParentSizing (#1112)", () => {
  it("clears the width, height and overflow Phaser's expandParent wrote, and keeps the safe-area bottom", () => {
    const style = styleOf({ width: "100%", height: "100%", overflow: "hidden", bottom: "calc(...)" });
    expect(clearParentSizing(style)).toBe(true);
    expect(style.values).toEqual({ bottom: "calc(...)" });
  });

  it("reports nothing to clear on a parent sized by index.html alone", () => {
    expect(clearParentSizing(styleOf({}))).toBe(false);
    expect(clearParentSizing(null)).toBe(false);
  });
});

describe("freeGameParent", () => {
  it("measures the parent again only when it cleared something", () => {
    const calls: string[] = [];
    const scale = (values: Record<string, string>) => ({
      parent: { style: styleOf(values) },
      getParentBounds: () => calls.push("bounds"),
      refresh: () => calls.push("refresh"),
    });
    expect(freeGameParent({ scale: scale({}) })).toBe(false);
    expect(calls).toEqual([]);
    expect(freeGameParent({ scale: scale({ height: "100%" }) })).toBe(true);
    expect(calls).toEqual(["bounds", "refresh"]);
  });
});
