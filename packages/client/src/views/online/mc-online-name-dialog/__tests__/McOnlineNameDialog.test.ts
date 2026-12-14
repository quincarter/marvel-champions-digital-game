// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-online-name-dialog.js";
import { collectStops } from "../../../../dom/element-stops.js";
import type { McOnlineNameDialog } from "../McOnlineNameDialog.js";
import type { OnlineNameDialogModel, OnlineNameEventDetail } from "../mc-online-name-dialog.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<OnlineNameDialogModel> = {}): OnlineNameDialogModel => ({
  title: "Your name",
  body: "Other players see this name.",
  placeholder: "Your name",
  value: "",
  maxLength: 24,
  problem: null,
  cancelLabel: "Cancel",
  continueLabel: "Continue",
  cancelGlyph: null,
  ...over,
});

async function mount(m: OnlineNameDialogModel): Promise<{ el: McOnlineNameDialog; seen: OnlineNameEventDetail[] }> {
  const el = document.createElement("mc-online-name-dialog");
  el.model = m;
  document.body.append(el);
  const seen: OnlineNameEventDetail[] = [];
  el.addEventListener("mc-online-name", (event) => seen.push(event.detail));
  await el.updateComplete;
  const settle = async (root: ParentNode): Promise<void> => {
    for (const child of root.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>("*")) {
      await child.updateComplete;
      if (child.shadowRoot) await settle(child.shadowRoot);
    }
  };
  await settle(el.shadowRoot!);
  await settle(el.shadowRoot!);
  return { el, seen };
}

describe("mc-online-name-dialog", () => {
  it("names the field and the two buttons as stops", async () => {
    const { el } = await mount(model());
    expect(collectStops(el).map((stop) => stop.key)).toEqual(["field", "cancel", "continue"]);
  });

  it("says what was typed, and continues on Enter", async () => {
    const { el, seen } = await mount(model());
    const input = el.field!.shadowRoot!.querySelector("input")!;
    input.value = "Gareth";
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(seen).toEqual([{ type: "input", text: "Gareth" }, { type: "continue" }]);
  });

  it("cancels from the Cancel button and the scrim, and continues from Continue", async () => {
    const { el, seen } = await mount(model());
    const stop = (key: string) => collectStops(el).find((s) => s.key === key)!.element;
    stop("cancel").click();
    stop("continue").click();
    el.shadowRoot!.querySelector("mc-dialog")!.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true }));
    expect(seen).toEqual([{ type: "cancel" }, { type: "continue" }, { type: "cancel" }]);
  });

  it("says the problem line when there is one, and limits the field", async () => {
    const { el } = await mount(model({ problem: "Type a name to continue." }));
    expect(el.shadowRoot!.querySelector(".problem")!.textContent).toBe("Type a name to continue.");
    expect(el.field!.shadowRoot!.querySelector("input")!.getAttribute("maxlength")).toBe("24");
  });

  it("hides what is typed when it asks for a password, and keeps a name's field plain otherwise (#1454)", async () => {
    const secret = await mount(model({ secret: true }));
    const field = secret.el.shadowRoot!.querySelector<HTMLElement & { type: string }>("mc-text-field")!;
    expect(field.type).toBe("password");
    const plain = await mount(model());
    expect(plain.el.shadowRoot!.querySelector<HTMLElement & { type: string }>("mc-text-field")!.type).toBe("text");
  });
});
