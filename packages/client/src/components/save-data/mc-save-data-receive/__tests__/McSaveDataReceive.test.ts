// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-save-data-receive.js";
import type { McSaveDataReceive } from "../McSaveDataReceive.js";

afterEach(() => document.body.replaceChildren());

async function mount(): Promise<McSaveDataReceive> {
  const el = document.createElement("mc-save-data-receive");
  el.input = {
    title: "Receive",
    fetching: false,
    help: "Type the code.",
    value: "ABCD",
    placeholder: "ABCD-EFGH-JKMN",
    receiveLabel: "Receive",
    backLabel: "Back",
    backGlyph: null,
  };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const inner = (el: McSaveDataReceive) => el.field!.shadowRoot!.querySelector("input")!;

describe("mc-save-data-receive", () => {
  it("renders what it is given", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    const field = el.field!;
    expect(field.getAttribute("data-stop")).toBe("code");
    expect(field.value).toBe("ABCD");
    expect(root.querySelector("[data-stop='receive']")).not.toBeNull();
  });

  it("asks for the save on Enter in the field, and shows only the title while fetching", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-save-data", (event) => heard((event as CustomEvent).detail));
    await el.field!.updateComplete;
    inner(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(heard).toHaveBeenCalledWith({ type: "receive" });
    el.input = { ...el.input!, fetching: true };
    await el.updateComplete;
    expect(el.field).toBeNull();
  });

  it("takes Enter from a submits field only, never mid-composition", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-save-data", (event) => heard((event as CustomEvent).detail));
    expect(el.field!.submits).toBe(true);
    await el.field!.updateComplete;
    inner(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true }));
    expect(heard).not.toHaveBeenCalled();
    inner(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("asks for nothing once the model says the service is answering, though the old field and button are still drawn", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-save-data", (event) => heard((event as CustomEvent).detail));
    await el.field!.updateComplete;
    el.input = { ...el.input!, fetching: true };
    // Not flushed: the field and the Receive button are still in the page.
    expect(el.field).not.toBeNull();
    inner(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    el.shadowRoot!.querySelector<HTMLElement>("[data-stop='receive']")!.dispatchEvent(new CustomEvent("mc-press"));
    expect(heard).not.toHaveBeenCalled();
    expect(el.receive()).toBe(false);
  });

  it("asks once for a press of Receive and says Back through its own event", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-save-data", (event) => heard((event as CustomEvent).detail));
    el.shadowRoot!.querySelector<HTMLElement>("[data-stop='receive']")!.dispatchEvent(new CustomEvent("mc-press"));
    el.shadowRoot!.querySelector<HTMLElement>("[data-stop='back-menu']")!.dispatchEvent(new CustomEvent("mc-press"));
    expect(heard.mock.calls.map((c) => c[0])).toEqual([{ type: "receive" }, { type: "menu" }]);
  });
});
