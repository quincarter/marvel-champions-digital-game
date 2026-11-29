// @vitest-environment happy-dom
import { LitElement } from "lit";
import { describe, expect, it, vi } from "vitest";
import { FeatureRelay } from "./feature-relay.js";
import { defineFeature, isFeatureDetail, oneOfAt, type FieldSpec } from "./feature-schema.js";
import { BUILDER_FEATURE } from "../components/deck-builder/shared/deck-builder-events.feature.js";

type Chart =
  | { type: "tab"; tab: "curve" | "odds" }
  | { type: "step"; dir: 1 | -1; note?: string }
  | { type: "size"; n: number };
type Nested = { type: "list"; items: readonly { id: string }[]; meta: { a: number } };

declare global {
  interface FeatureEvents {
    "mc-test-chart": Chart;
    "mc-test-nested": Nested;
  }
}

const CHART = defineFeature<Chart>("mc-test-chart", {
  tab: { tab: oneOfAt<Chart, "tab", "tab">()(["curve", "odds"]) },
  step: { dir: oneOfAt<Chart, "step", "dir">()([1, -1]), note: ["string", "undefined"] },
  size: { n: ["number"] },
});

describe("the schema is tied to the real field types", () => {
  it("does not compile a wrong kind, or a literal domain with a wrong or missing value", () => {
    // @ts-expect-error a string field cannot be declared a number
    const wrongKind: FieldSpec<string> = ["number"];
    // @ts-expect-error a number field cannot be declared a string
    const wrongNumber: FieldSpec<number> = ["string"];
    const tab = oneOfAt<Chart, "tab", "tab">();
    // @ts-expect-error "slope" is not a value of the tab field
    const extra = tab(["curve", "odds", "slope"]);
    // @ts-expect-error "odds" is a value of the type that the list leaves out
    const missing = tab(["curve"]);
    expect([wrongKind, wrongNumber, extra, missing]).toBeDefined();
  });
});

describe("isFeatureDetail", () => {
  it("accepts a value of a literal union and refuses any other string or number", () => {
    expect(isFeatureDetail(CHART, { type: "tab", tab: "odds" })).toBe(true);
    expect(isFeatureDetail(CHART, { type: "tab", tab: "slope" })).toBe(false);
    expect(isFeatureDetail(CHART, { type: "step", dir: 1 })).toBe(true);
    expect(isFeatureDetail(CHART, { type: "step", dir: 2 })).toBe(false);
    expect(isFeatureDetail(CHART, { type: "step", dir: -1, note: 5 })).toBe(false);
  });

  it("checks the deck builder's real literals: chart-tab, dir and show.key", () => {
    expect(isFeatureDetail(BUILDER_FEATURE, { type: "chart-tab", tab: "curve" })).toBe(true);
    expect(isFeatureDetail(BUILDER_FEATURE, { type: "chart-tab", tab: "anything" })).toBe(false);
    expect(isFeatureDetail(BUILDER_FEATURE, { type: "show", key: "hideHero" })).toBe(true);
    expect(isFeatureDetail(BUILDER_FEATURE, { type: "show", key: "nope" })).toBe(false);
    expect(isFeatureDetail(BUILDER_FEATURE, { type: "trait", dir: 7 })).toBe(false);
  });

  it("refuses NaN, Infinity, a bigint and a symbol where a number is expected", () => {
    expect(isFeatureDetail(CHART, { type: "size", n: 3 })).toBe(true);
    expect(isFeatureDetail(CHART, { type: "size", n: Number.NaN })).toBe(false);
    expect(isFeatureDetail(CHART, { type: "size", n: Number.POSITIVE_INFINITY })).toBe(false);
    expect(isFeatureDetail(CHART, { type: "size", n: 3n })).toBe(false);
    expect(isFeatureDetail(CHART, { type: "size", n: Symbol("n") })).toBe(false);
  });

  it("checks a nested payload to its kind, and a payload that is not an object at all", () => {
    const NESTED = defineFeature<Nested>("mc-test-nested", { list: { items: ["array"], meta: ["object"] } });
    expect(isFeatureDetail(NESTED, { type: "list", items: [{ id: "a" }], meta: { a: 1 } })).toBe(true);
    expect(isFeatureDetail(NESTED, { type: "list", items: { id: "a" }, meta: { a: 1 } })).toBe(false);
    expect(isFeatureDetail(NESTED, { type: "list", items: [], meta: null })).toBe(false);
    expect(isFeatureDetail(NESTED, "list")).toBe(false);
    expect(isFeatureDetail(NESTED, [{ type: "list" }])).toBe(false);
  });
});

describe("FeatureRelay leaves what is not its own to its owner", () => {
  class Section extends LitElement {
    constructor() {
      super();
      new FeatureRelay<Chart>(this, CHART, {
        lightDom: true,
        button: (key) => (key === "tab-odds" ? { type: "tab", tab: "odds" } : null),
        also: {
          "mc-test-glossary": (event) =>
            (event as CustomEvent<{ n: number }>).detail.n > 0 ? { type: "size", n: 1 } : null,
        },
      });
    }
  }
  customElements.define("relay-section-test", Section);

  function setup() {
    const outer = document.createElement("div");
    const section = document.createElement("relay-section-test");
    const button = document.createElement("button");
    button.dataset.stop = "somebody-elses";
    section.append(button);
    outer.append(section);
    document.body.append(outer);
    const above = vi.fn();
    outer.addEventListener("mc-press", above);
    outer.addEventListener("mc-test-glossary", above);
    const heard: unknown[] = [];
    section.addEventListener("mc-test-chart", (e) => heard.push(e.detail));
    return { section, button, above, heard };
  }

  it("lets an mc-press from a stop it does not map reach the ancestor once, and says nothing itself", () => {
    const { button, above, heard } = setup();
    button.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(above).toHaveBeenCalledTimes(1);
    expect(heard).toEqual([]);
  });

  it("consumes an mc-press it maps to its own event", () => {
    const { button, above, heard } = setup();
    button.dataset.stop = "tab-odds";
    button.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(above).not.toHaveBeenCalled();
    expect(heard).toEqual([{ type: "tab", tab: "odds" }]);
  });

  it("lets a named event its mapper returns null for, or a malformed detail for, reach the ancestor once", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { section, above, heard } = setup();
    section.dispatchEvent(new CustomEvent("mc-test-glossary", { detail: { n: 0 }, bubbles: true, composed: true }));
    expect(above).toHaveBeenCalledTimes(1);
    section.dispatchEvent(new CustomEvent("mc-test-glossary", { detail: { n: 2 }, bubbles: true, composed: true }));
    expect(above).toHaveBeenCalledTimes(1);
    expect(heard).toEqual([{ type: "size", n: 1 }]);
  });
});
