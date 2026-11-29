// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import { gatePanels } from "./busy-gate.js";

const pointer = (type: string): PointerEvent =>
  new PointerEvent(type, { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 });

describe("gatePanels", () => {
  it("disarms a press already down and makes the panel inert; a lift releases nothing", async () => {
    const panel = document.createElement("div");
    const target = document.createElement("mc-hit-area");
    target.style.cssText = "display:block;width:50px;height:50px";
    target.action = "go";
    panel.append(target);
    document.body.append(panel);
    await target.updateComplete;
    const actions: unknown[] = [];
    panel.addEventListener("mc-pressed", (event) =>
      actions.push((event as CustomEvent<{ action: unknown }>).detail.action),
    );
    target.dispatchEvent(pointer("pointerdown"));
    gatePanels([panel, null], true);
    target.dispatchEvent(pointer("pointerup"));
    expect(actions).toEqual([]);
    expect(panel.inert).toBe(true);
    gatePanels([panel], false);
    expect(panel.inert).toBe(false);
    target.dispatchEvent(pointer("pointerdown"));
    target.dispatchEvent(pointer("pointerup"));
    expect(actions).toEqual(["go"]);
    panel.remove();
  });
});
