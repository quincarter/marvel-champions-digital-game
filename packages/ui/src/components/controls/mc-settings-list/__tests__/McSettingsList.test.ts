import { afterEach, describe, expect, it } from "vitest";
import "../mc-settings-list.js";
import type { McSettingsRow } from "../mc-settings-list.types.js";

afterEach(() => document.body.replaceChildren());

async function list(rows: readonly McSettingsRow[], light = "") {
  const el = document.createElement("mc-settings-list");
  el.rows = rows;
  el.innerHTML = light;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const options = [
  { stop: "a", label: "A", selected: true, action: { id: "a" } },
  { stop: "b", label: "B", selected: false, action: { id: "b" } },
];

describe("mc-settings-list", () => {
  it("draws a heading", async () => {
    const el = await list([{ kind: "heading", text: "Table" }]);
    expect(el.shadowRoot!.querySelector(".heading")!.textContent).toBe("Table");
  });

  it("draws a choice as a strip, with the caption above it when it has one", async () => {
    const el = await list([
      { kind: "choice", caption: "Card size", look: "tile", options },
      { kind: "choice", heading: "Hand", detail: "Which hand", dimmed: true, options },
    ]);
    const [first, second] = [...el.shadowRoot!.querySelectorAll(".choice")];
    expect(first!.querySelector(".caption")!.textContent).toBe("Card size");
    expect(first!.querySelector("mc-segments")!.look).toBe("tile");
    expect(first!.querySelector("mc-segments")!.options).toHaveLength(2);
    expect(second!.querySelector(".caption")).toBeNull();
    const strip = second!.querySelector("mc-segments")!;
    expect([strip.heading, strip.detail, strip.dimmed, strip.look]).toEqual(["Hand", "Which hand", true, "cell"]);
  });

  it("draws a switch with its stop, words and action, and a dimmed one when unavailable", async () => {
    const action = { id: "sound" };
    const el = await list([
      {
        kind: "switch",
        stop: "table:sound",
        title: "Sound",
        detail: "d",
        state: "ON",
        on: true,
        unavailable: false,
        action,
      },
      { kind: "switch", stop: "table:x", title: "X", detail: "", state: "-", on: false, unavailable: true, action },
    ]);
    const [on, off] = [...el.shadowRoot!.querySelectorAll("mc-switch-row")];
    expect(on!.getAttribute("data-stop")).toBe("table:sound");
    expect([on!.titleText, on!.state, on!.on, on!.action]).toEqual(["Sound", "ON", true, action]);
    expect(off!.unavailable).toBe(true);
  });

  it("leaves a slot for a row the owner draws, in its place", async () => {
    const el = await list(
      [
        { kind: "heading", text: "H" },
        { kind: "slot", name: "extra" },
      ],
      '<button slot="extra">Go</button>',
    );
    const kids = [...el.shadowRoot!.children].map((c) => c.getAttribute("name") ?? c.localName);
    expect(kids).toEqual(["h3", "extra"]);
    expect(el.shadowRoot!.querySelector("slot")!.assignedElements()).toHaveLength(1);
  });

  it("keeps a row element through a reorder, by its id or what names it, and survives two alike", async () => {
    const sw = (stop: string, id?: string): McSettingsRow => ({
      kind: "switch",
      ...(id ? { id } : {}),
      stop,
      title: stop,
      detail: "",
      state: "Off",
      on: false,
      unavailable: false,
      action: stop,
    });
    const el = await list([
      sw("one"),
      sw("two", "row-two"),
      { kind: "heading", text: "H" },
      { kind: "heading", text: "H" },
    ]);
    const before = [...el.shadowRoot!.querySelectorAll("mc-switch-row")];
    const heads = [...el.shadowRoot!.querySelectorAll(".heading")];
    el.rows = [{ kind: "heading", text: "H" }, sw("two", "row-two"), { kind: "heading", text: "H" }, sw("one")];
    await el.updateComplete;
    const after = [...el.shadowRoot!.querySelectorAll("mc-switch-row")];
    expect(after[0]).toBe(before[1]);
    expect(after[1]).toBe(before[0]);
    expect([...el.shadowRoot!.querySelectorAll(".heading")]).toEqual(heads);
  });

  it("draws nothing for no rows", async () => {
    const el = await list([]);
    expect(el.shadowRoot!.querySelector(".heading, .choice, mc-switch-row, slot")).toBeNull();
  });
});
