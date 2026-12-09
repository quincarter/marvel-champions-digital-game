// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-modular-combos-dialog.js";
import { collectStops } from "../../../../dom/element-stops.js";
import type { McModularCombosDialog } from "../McModularCombosDialog.js";
import type { ModularCombosDialogModel, ModularCombosEventDetail } from "../mc-modular-combos-dialog.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<ModularCombosDialogModel> = {}): ModularCombosDialogModel => ({
  mode: "save",
  title: "Save these modular sets",
  body: "Give it a name.",
  value: "Bomb Scare + Legions of Hydra",
  placeholder: "Combination name",
  maxLength: 40,
  problem: null,
  rows: [],
  empty: "Nothing saved yet.",
  saveLabel: "Save",
  loadLabel: "Load",
  deleteLabel: "Delete",
  confirmLabel: "Delete it",
  keepLabel: "Keep",
  cancelLabel: "Cancel",
  cancelGlyph: null,
  ...over,
});

async function mount(m: ModularCombosDialogModel) {
  const el = document.createElement("mc-modular-combos-dialog") as McModularCombosDialog;
  el.model = m;
  document.body.append(el);
  const seen: ModularCombosEventDetail[] = [];
  el.addEventListener("mc-modular-combos", (event) => seen.push(event.detail));
  const settle = async (root: ParentNode): Promise<void> => {
    for (const child of root.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>("*")) {
      await child.updateComplete;
      if (child.shadowRoot) await settle(child.shadowRoot);
    }
  };
  await el.updateComplete;
  await settle(el.shadowRoot!);
  await settle(el.shadowRoot!);
  const stop = (key: string) => collectStops(el).find((s) => s.key === key)!.element;
  return { el, seen, stop };
}

const rows = [
  { id: "a", name: "Hydra night", meta: "2 sets · Bomb Scare, Legions of Hydra", confirming: false },
  { id: "b", name: "Doom", meta: "1 set · Doomsday Chair", confirming: true },
];

describe("mc-modular-combos-dialog", () => {
  it("Save: a name field and Cancel / Save; typing, Enter and Save say so", async () => {
    const { el, seen, stop } = await mount(model());
    expect(collectStops(el).map((s) => s.key)).toEqual(["field", "cancel", "save"]);
    const input = el.field!.shadowRoot!.querySelector("input")!;
    input.value = "Hydra night";
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    stop("save").click();
    stop("cancel").click();
    expect(seen).toEqual([
      { type: "input", text: "Hydra night" },
      { type: "save" },
      { type: "save" },
      { type: "cancel" },
    ]);
  });

  it("Save shows the problem line", async () => {
    const { el } = await mount(model({ problem: "Type a name to save it." }));
    expect(el.shadowRoot!.querySelector(".problem")!.textContent).toBe("Type a name to save it.");
  });

  it("Load: each saved combination with its sets and Load / Delete, and a row asking before it deletes", async () => {
    const { el, seen, stop } = await mount(model({ mode: "load", rows }));
    expect(collectStops(el).map((s) => s.key)).toEqual(["load:a", "delete:a", "confirm:b", "keep:b", "cancel"]);
    expect([...el.shadowRoot!.querySelectorAll(".name")].map((n) => n.textContent)).toEqual(["Hydra night", "Doom"]);
    stop("load:a").click();
    stop("delete:a").click();
    stop("confirm:b").click();
    stop("keep:b").click();
    expect(seen).toEqual([
      { type: "load", id: "a" },
      { type: "delete", id: "a" },
      { type: "confirm", id: "b" },
      { type: "keep", id: "b" },
    ]);
  });

  it("Load shows the problem line above the list (a delete that failed)", async () => {
    const { el } = await mount(model({ mode: "load", rows, problem: "This device couldn't delete it. Try again." }));
    expect(el.shadowRoot!.querySelector(".problem")!.textContent).toBe("This device couldn't delete it. Try again.");
    expect(collectStops(el).map((s) => s.key)).toContain("confirm:b");
  });

  it("Load with nothing saved says so and offers only Close", async () => {
    const { el } = await mount(model({ mode: "load", cancelLabel: "Close" }));
    expect(el.shadowRoot!.querySelector(".empty")!.textContent).toBe("Nothing saved yet.");
    expect(collectStops(el).map((s) => s.key)).toEqual(["cancel"]);
  });
});
