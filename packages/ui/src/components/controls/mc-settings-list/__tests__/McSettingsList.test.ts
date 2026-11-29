import { afterEach, describe, expect, it, vi } from "vitest";
import "../mc-settings-list.js";
import { stop } from "../../../../shared/test-tap.js";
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

const sw = (id: string, stop = `row:${id}`): McSettingsRow => ({
  kind: "switch",
  id,
  stop,
  title: id,
  detail: "",
  state: "Off",
  on: false,
  unavailable: false,
  action: { id },
});

describe("mc-settings-list", () => {
  it("draws a heading", async () => {
    const el = await list([{ kind: "heading", id: "table", text: "Table" }]);
    expect(el.shadowRoot!.querySelector(".heading")!.textContent).toBe("Table");
  });

  it("draws a choice as a strip, with the caption above it when it has one", async () => {
    const el = await list([
      { kind: "choice", id: "size", caption: "Card size", look: "tile", options },
      { kind: "choice", id: "hand", heading: "Hand", detail: "Which hand", dimmed: true, options },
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
        id: "sound",
        stop: "table:sound",
        title: "Sound",
        detail: "d",
        state: "ON",
        on: true,
        unavailable: false,
        action,
      },
      {
        kind: "switch",
        id: "x",
        stop: "table:x",
        title: "X",
        detail: "",
        state: "-",
        on: false,
        unavailable: true,
        action,
      },
    ]);
    const [on, off] = [...el.shadowRoot!.querySelectorAll("mc-switch-row")];
    expect(on!.getAttribute("data-stop")).toBe("table:sound");
    expect([on!.titleText, on!.state, on!.on, on!.action]).toEqual(["Sound", "ON", true, action]);
    expect(off!.unavailable).toBe(true);
  });

  it("leaves a slot for a row the owner draws, in its place", async () => {
    const el = await list(
      [
        { kind: "heading", id: "h", text: "H" },
        { kind: "slot", id: "extra", name: "extra" },
      ],
      '<button slot="extra">Go</button>',
    );
    const kids = [...el.shadowRoot!.children].map((c) => c.getAttribute("name") ?? c.localName);
    expect(kids).toEqual(["h3", "extra"]);
    expect(el.shadowRoot!.querySelector("slot")!.assignedElements()).toHaveLength(1);
  });

  it("keeps a row element through a reorder, by its id alone, whatever its stop or words say", async () => {
    const el = await list([sw("one"), sw("two"), { kind: "heading", id: "h1", text: "H" }]);
    const before = [...el.shadowRoot!.querySelectorAll("mc-switch-row")];
    const heading = el.shadowRoot!.querySelector(".heading");
    el.rows = [{ kind: "heading", id: "h1", text: "H" }, sw("two", "renamed:stop"), sw("one")];
    await el.updateComplete;
    const after = [...el.shadowRoot!.querySelectorAll("mc-switch-row")];
    expect(after[0]).toBe(before[1]);
    expect(after[1]).toBe(before[0]);
    expect(el.shadowRoot!.querySelector(".heading")).toBe(heading);
  });

  it("leaves out a row that repeats an earlier id, and says so, rather than guessing identity", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const el = await list([sw("x"), sw("x", "other"), sw("x#1")]);
    expect(el.shadowRoot!.querySelectorAll("mc-switch-row")).toHaveLength(2);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it("finishes a press on a choice's option after the choice's first option changes", async () => {
    const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
    const el = await list([{ kind: "choice", id: "size", options }]);
    const pressed: unknown[] = [];
    el.addEventListener("mc-pressed", (e) => pressed.push((e as CustomEvent).detail.action));
    const b = stop(el, "b");
    b.dispatchEvent(new PointerEvent("pointerdown", at));
    // The first option is replaced while the press is held: the choice keeps its identity and its other cells.
    el.rows = [
      {
        kind: "choice",
        id: "size",
        options: [{ stop: "z", label: "Z", selected: true, action: { id: "z" } }, options[1]!],
      },
    ];
    await el.updateComplete;
    await Promise.all([...el.shadowRoot!.querySelectorAll("mc-segments")].map((s) => s.updateComplete));
    expect(stop(el, "b")).toBe(b);
    b.dispatchEvent(new PointerEvent("pointerup", at));
    expect(pressed).toEqual([{ id: "b" }]);
  });

  it("draws nothing for no rows", async () => {
    const el = await list([]);
    expect(el.shadowRoot!.querySelector(".heading, .choice, mc-switch-row, slot")).toBeNull();
  });
});
