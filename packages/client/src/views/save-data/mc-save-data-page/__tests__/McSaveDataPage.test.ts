// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-save-data-page.js";
import type { McSaveDataPage } from "../McSaveDataPage.js";

afterEach(() => document.body.replaceChildren());

/** The shell's own bar: the pages compose `mc-settings-shell`, which holds it. */
const bar = (el: HTMLElement): HTMLElement =>
  el.shadowRoot!.querySelector("mc-settings-shell")!.shadowRoot!.querySelector<HTMLElement>("mc-top-bar")!;

async function mount(): Promise<McSaveDataPage> {
  const el = document.createElement("mc-save-data-page");
  el.model = {
    phone: false,
    bar: { title: "Save data", backLabel: "Back", backGlyph: null },
    step: {
      kind: "menu",
      actions: {
        disabled: false,
        rows: [{ id: "export", title: "Export", detail: "d", label: "Export", beta: false }],
      },
    },
    status: { text: "Exported", tone: "ok", exportLabel: null },
    statusEvent: 1,
  };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-save-data-page", () => {
  it("renders what it is given", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    expect(bar(el)).not.toBeNull();
    for (const tag of ["mc-save-data-actions", "mc-save-data-status"])
      expect(root.querySelector(tag), tag).not.toBeNull();
    expect(el.codeField).toBeNull();
  });

  it("scrolls a status into view each time one is set, even with the same text, and never on a redraw", async () => {
    const scrolled = vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {});
    const el = await mount();
    const drawn = () =>
      el.shadowRoot!.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>("mc-save-data-status")!
        .updateComplete;
    await drawn();
    expect(scrolled).toHaveBeenCalledTimes(1);
    el.model = { ...el.model!, phone: true };
    await el.updateComplete;
    expect(scrolled).toHaveBeenCalledTimes(1);
    el.model = {
      ...el.model!,
      statusEvent: 2,
      status: { text: "Problem: unavailable", tone: "error", exportLabel: "Export" },
    };
    await el.updateComplete;
    await drawn();
    expect(scrolled).toHaveBeenCalledTimes(2);
    expect(scrolled).toHaveBeenLastCalledWith({ block: "nearest" });
    // The same failure again (a second Send with no service) is a new event, so it scrolls again.
    el.model = { ...el.model!, statusEvent: 3 };
    await el.updateComplete;
    await drawn();
    expect(scrolled).toHaveBeenCalledTimes(3);
    scrolled.mockRestore();
  });

  it("swaps the step, and says back from the bar", async () => {
    const el = await mount();
    el.model = {
      ...el.model!,
      status: null,
      step: {
        kind: "confirm",
        confirm: { title: "T", body: "B", cancelLabel: "Cancel", confirmLabel: "Replace", cancelGlyph: null },
      },
    };
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("mc-save-data-confirm")).not.toBeNull();
    expect(el.shadowRoot!.querySelector("mc-save-data-actions")).toBeNull();
    const heard = vi.fn();
    el.addEventListener("mc-save-data", (event) => heard((event as CustomEvent).detail));
    bar(el).dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(heard).toHaveBeenCalledWith({ type: "back" });
  });
  it("shows the mods an import found missing", async () => {
    const el = await mount();
    el.model = {
      ...el.model!,
      status: null,
      step: {
        kind: "mods",
        mods: {
          title: "Mods missing",
          body: "B",
          note: null,
          rows: [{ id: "x", name: "X", version: "v1.0.0", state: "missing", stateLabel: "In the Mod Store" }],
          reinstallLabel: "Reinstall missing mods",
          doneLabel: "Done",
          busy: false,
        },
      },
    };
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("mc-save-data-mods")).not.toBeNull();
  });
});
