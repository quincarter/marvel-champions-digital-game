import { afterEach, describe, expect, it } from "vitest";
import "./mc-text-field.js";
import type { McInputDetail } from "./mc-text-field.types.js";

afterEach(() => document.body.replaceChildren());

async function field(props: Partial<{ value: string; multiline: boolean; placeholder: string }> = {}) {
  const el = document.createElement("mc-text-field");
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const inner = (el: HTMLElement) => el.shadowRoot!.querySelector("input, textarea") as HTMLInputElement;

describe("mc-text-field", () => {
  it("is a textarea when multiline and an input otherwise, and raises mc-input with the text", async () => {
    const one = await field({ placeholder: "link" });
    expect(inner(one).tagName).toBe("INPUT");
    const many = await field({ multiline: true });
    expect(inner(many).tagName).toBe("TEXTAREA");
    const seen: McInputDetail[] = [];
    many.addEventListener("mc-input", (event) => seen.push((event as CustomEvent<McInputDetail>).detail));
    inner(many).value = "Hero: Spider-Man";
    inner(many).dispatchEvent(new Event("input"));
    expect(seen).toEqual([{ value: "Hero: Spider-Man" }]);
  });

  it("waits out an IME composition", async () => {
    const el = await field();
    const seen: string[] = [];
    el.addEventListener("mc-input", (event) => seen.push((event as CustomEvent<McInputDetail>).detail.value));
    inner(el).dispatchEvent(new Event("compositionstart"));
    inner(el).value = "ね";
    inner(el).dispatchEvent(new Event("input"));
    expect(seen).toEqual([]);
    inner(el).dispatchEvent(new Event("compositionend"));
    expect(seen).toEqual(["ね"]);
  });

  it("keeps Escape (and Enter in one line) from reaching the window, but lets a textarea take Enter", async () => {
    const el = await field();
    const area = await field({ multiline: true });
    const reached: string[] = [];
    window.addEventListener("keydown", (event) => reached.push(event.key));
    inner(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }));
    inner(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
    inner(area).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
    expect(reached).toEqual(["Enter"]);
  });

  it("adopts a changed value but not a stale one, and reports focus", async () => {
    const el = await field({ value: "a" });
    inner(el).value = "ab";
    inner(el).dispatchEvent(new Event("input"));
    el.value = "a";
    await el.updateComplete;
    expect(inner(el).value).toBe("ab");
    el.value = "";
    await el.updateComplete;
    expect(inner(el).value).toBe("");
    const states: boolean[] = [];
    el.addEventListener("mc-field-focus", (event) => states.push((event as CustomEvent).detail.focused));
    inner(el).dispatchEvent(new Event("focus"));
    inner(el).dispatchEvent(new Event("blur"));
    expect(states).toEqual([true, false]);
  });

  it("restoreValue writes the text back into the input, though the template last drew the same text", async () => {
    const el = await field({ value: "kept" });
    inner(el).value = "typed";
    inner(el).dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    el.restoreValue("kept");
    await el.updateComplete;
    expect(inner(el).value).toBe("kept");
  });

  it("raises mc-submit on Enter only when it submits", async () => {
    const plain = await field();
    const submitting = await field();
    submitting.submits = true;
    await submitting.updateComplete;
    const seen: string[] = [];
    for (const el of [plain, submitting])
      el.addEventListener("mc-submit", (event) => seen.push((event as CustomEvent<{ value: string }>).detail.value));
    for (const el of [plain, submitting]) {
      inner(el).value = "abc";
      inner(el).dispatchEvent(new Event("input"));
      inner(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    }
    expect(seen).toEqual(["abc"]);
  });

  it("is inert while disabled: no focus, no mc-input, no submit, and a stray edit is put back", async () => {
    const el = await field({ value: "ABC123" });
    el.submits = true;
    el.disabled = true;
    await el.updateComplete;
    expect(inner(el).disabled).toBe(true);
    const seen: string[] = [];
    el.addEventListener("mc-input", (event) => seen.push((event as CustomEvent<McInputDetail>).detail.value));
    el.addEventListener("mc-submit", () => seen.push("submit"));
    el.focusInput();
    expect(el.shadowRoot!.activeElement).toBeNull();
    inner(el).value = "pasted";
    inner(el).dispatchEvent(new Event("input"));
    inner(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
    expect(seen).toEqual([]);
    expect(inner(el).value).toBe("ABC123");
    el.disabled = false;
    await el.updateComplete;
    expect(inner(el).disabled).toBe(false);
  });

  it("limits a one-line field to maxlength when given", async () => {
    const el = await field();
    expect(inner(el).hasAttribute("maxlength")).toBe(false);
    el.maxLength = 24;
    await el.updateComplete;
    expect(inner(el).getAttribute("maxlength")).toBe("24");
  });
});

describe("mc-text-field input hints", () => {
  it("keeps type text, autocomplete off and no inputmode by default", async () => {
    const el = await field();
    expect(inner(el).getAttribute("type")).toBe("text");
    expect(inner(el).getAttribute("autocomplete")).toBe("off");
    expect(inner(el).hasAttribute("inputmode")).toBe(false);
  });

  it("passes type, autocomplete and inputmode to a one-line input", async () => {
    const el = document.createElement("mc-text-field");
    el.setAttribute("type", "email");
    el.setAttribute("autocomplete", "email");
    el.setAttribute("inputmode", "numeric");
    document.body.append(el);
    await el.updateComplete;
    expect(inner(el).getAttribute("type")).toBe("email");
    expect(inner(el).getAttribute("autocomplete")).toBe("email");
    expect(inner(el).getAttribute("inputmode")).toBe("numeric");
  });

  it("treats any other type as text", async () => {
    const el = await field();
    (el as unknown as { type: string }).type = "number";
    await el.updateComplete;
    expect(inner(el).getAttribute("type")).toBe("text");
    el.type = "password";
    await el.updateComplete;
    expect(inner(el).getAttribute("type")).toBe("password");
  });
});
