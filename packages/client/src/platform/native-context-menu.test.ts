// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { inTextField, installNativeContextMenuBlock } from "./native-context-menu.js";

function rightClickOn(target: EventTarget): MouseEvent {
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true });
  target.dispatchEvent(event);
  return event;
}

describe("inTextField", () => {
  it("is true for text inputs, text areas and editable content, through a shadow root", () => {
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    const input = document.createElement("input");
    root.append(input);
    expect(inTextField([input, root, host])).toBe(true);
    expect(inTextField([document.createElement("textarea")])).toBe(true);
    const search = document.createElement("input");
    search.type = "search";
    expect(inTextField([search])).toBe(true);
    expect(inTextField([{ tagName: "DIV", isContentEditable: true } as unknown as EventTarget])).toBe(true);
  });

  it("is false for buttons, check boxes and plain content", () => {
    const box = document.createElement("input");
    box.type = "checkbox";
    expect(inTextField([box])).toBe(false);
    expect(inTextField([document.createElement("button"), document.body])).toBe(false);
    expect(inTextField([])).toBe(false);
  });
});

describe("installNativeContextMenuBlock", () => {
  it("does nothing on the web", () => {
    const calls: string[] = [];
    const target = { addEventListener: (type: string) => void calls.push(type) } as Pick<Window, "addEventListener">;
    expect(installNativeContextMenuBlock(target, "web")).toBe(false);
    expect(calls).toEqual([]);
  });

  it("cancels the menu in a native shell, except over a text field, and lets page handlers still run", () => {
    const area = document.createElement("div");
    document.body.append(area);
    const button = document.createElement("button");
    const field = document.createElement("input");
    area.append(button, field);
    let pageHandlerRan = false;
    button.addEventListener("contextmenu", () => (pageHandlerRan = true));

    expect(installNativeContextMenuBlock(area, "tauri")).toBe(true);
    expect(rightClickOn(button).defaultPrevented).toBe(true);
    expect(pageHandlerRan).toBe(true);
    expect(rightClickOn(field).defaultPrevented).toBe(false);
    area.remove();
  });

  it("is on in the mobile apps too", () => {
    const area = document.createElement("div");
    expect(installNativeContextMenuBlock(area, "capacitor")).toBe(true);
    const child = document.createElement("span");
    area.append(child);
    expect(rightClickOn(child).defaultPrevented).toBe(true);
  });
});
