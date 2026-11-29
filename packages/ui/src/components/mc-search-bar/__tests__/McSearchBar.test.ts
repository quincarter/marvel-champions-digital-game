import { afterEach, describe, expect, it } from "vitest";
import "../mc-search-bar.js";
import type { McSearchBar } from "../McSearchBar.js";

afterEach(() => document.body.replaceChildren());

async function bar(props: Partial<McSearchBar> = {}, light = ""): Promise<McSearchBar> {
  const el = document.createElement("mc-search-bar");
  Object.assign(el, props);
  el.innerHTML = light;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-search-bar", () => {
  it("hands the taken text and the field options to its field, with the stop key", async () => {
    const el = await bar({
      value: "wasp",
      placeholder: "Search",
      clearLabel: "Clear",
      searchStop: "search",
      escapeClears: true,
      keepFocus: true,
      maxLength: 200,
      debounce: 0,
    });
    const field = el.field!;
    expect(field.value).toBe("wasp");
    expect(field.placeholder).toBe("Search");
    expect(field.getAttribute("data-stop")).toBe("search");
    expect(field.hasAttribute("escape-clears")).toBe(true);
    expect(field.hasAttribute("keep-focus")).toBe(true);
    expect([field.maxLength, field.debounce]).toEqual([200, 0]);
  });

  it("leaves Escape and Enter as the field has them by default, and the usual length and pause", async () => {
    const field = (await bar()).field!;
    expect(field.hasAttribute("escape-clears")).toBe(false);
    expect(field.hasAttribute("keep-focus")).toBe(false);
    expect([field.maxLength, field.debounce]).toEqual([80, 140]);
    expect(field.hasAttribute("data-stop")).toBe(false);
  });

  it("draws no field with hide-search, and keeps the slots for the other controls", async () => {
    const el = await bar({ hideSearch: true }, '<button slot="start">A</button><button>B</button>');
    expect(el.field).toBeNull();
    const names = [...el.shadowRoot!.querySelectorAll("slot")].map((s) => s.name);
    expect(names).toEqual(["start", "", "below"]);
  });

  it("puts the start slot before the field, the default slot after it, and below last", async () => {
    const el = await bar();
    const order = [...el.shadowRoot!.querySelector(".bar")!.children].map((c) => c.getAttribute("name") ?? c.localName);
    expect(order).toEqual(["start", "mc-search-field", "slot"]);
    expect(el.shadowRoot!.lastElementChild!.getAttribute("name")).toBe("below");
  });

  it("reflects wrap, for the row that wraps on a wide screen", async () => {
    expect((await bar({ wrap: true })).hasAttribute("wrap")).toBe(true);
  });

  it("lets the field events cross the bar", async () => {
    const el = await bar();
    const seen: string[] = [];
    el.addEventListener("mc-search", (e) => seen.push((e as CustomEvent<{ value: string }>).detail.value));
    el.field!.dispatchEvent(new CustomEvent("mc-search", { detail: { value: "x" }, bubbles: true, composed: true }));
    expect(seen).toEqual(["x"]);
  });

  it("gives the field's clear button its own stop key, present only while there is text", async () => {
    const filled = await bar({ value: "wasp", clearLabel: "Clear", clearStop: "filter-clear" });
    expect(filled.field!.clearStop).toBe("filter-clear");
    await filled.field!.updateComplete;
    expect(filled.field!.shadowRoot!.querySelector("[data-stop=filter-clear]")).not.toBeNull();
    document.body.replaceChildren();
    const empty = await bar({ clearLabel: "Clear", clearStop: "filter-clear" });
    await empty.field!.updateComplete;
    expect(empty.field!.shadowRoot!.querySelector("[data-stop=filter-clear]")).toBeNull();
  });
});
