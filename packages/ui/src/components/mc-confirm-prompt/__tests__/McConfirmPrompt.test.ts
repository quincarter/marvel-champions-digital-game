// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-confirm-prompt";
import { stop } from "../../../shared/test-tap.js";

afterEach(() => document.body.replaceChildren());

async function prompt() {
  const el = document.createElement("mc-confirm-prompt");
  el.heading = "End your turn?";
  el.body = "You can still play a card.\n\nReally?";
  el.buttons = [
    { key: "cancel", label: "Keep playing", kind: "secondary" },
    { key: "ok", label: "End turn", kind: "primary" },
  ];
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-confirm-prompt", () => {
  it("draws the title and sentence in a dialog, with a button per entry", async () => {
    const el = await prompt();
    expect(el.shadowRoot!.querySelector("mc-dialog")!.heading).toBe("End your turn?");
    expect(el.shadowRoot!.querySelector(".sentence")!.textContent).toContain("Really?");
    const buttons = [...el.shadowRoot!.querySelectorAll("mc-popup-button")];
    expect(buttons.map((b) => b.button?.key)).toEqual(["cancel", "ok"]);
  });

  it("hangs a glyph on the button it is given for", async () => {
    const el = await prompt();
    const glyph = { specs: [], height: 18, ground: "ink", openness: 1 } as const;
    el.glyphs = { ok: glyph };
    await el.updateComplete;
    const [cancel, ok] = [...el.shadowRoot!.querySelectorAll("mc-popup-button")];
    expect(cancel!.glyph).toBeNull();
    expect(ok!.glyph).toBe(glyph);
  });

  describe("a press held while the buttons change", () => {
    const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
    const down = (el: Element) => el.dispatchEvent(new PointerEvent("pointerdown", at));
    const up = (el: Element) => el.dispatchEvent(new PointerEvent("pointerup", at));
    const watch = (el: HTMLElement) => {
      const keys: string[] = [];
      el.addEventListener("mc-activate", (event) => keys.push((event as CustomEvent<{ key: string }>).detail.key));
      return keys;
    };

    it("finishes on the same button after a reorder: one activation, of the pressed button", async () => {
      const el = await prompt();
      const keys = watch(el);
      const ok = stop(el, "ok");
      down(ok);
      el.buttons = [
        { key: "ok", label: "End turn", kind: "primary" },
        { key: "later", label: "Later", kind: "secondary" },
        { key: "cancel", label: "Keep playing", kind: "secondary" },
      ];
      await el.updateComplete;
      expect(stop(el, "ok")).toBe(ok);
      up(ok);
      expect(keys).toEqual(["ok"]);
    });

    it("fires nothing, not another button's command, when the held button is removed", async () => {
      const el = await prompt();
      const keys = watch(el);
      const cancel = stop(el, "cancel");
      down(cancel);
      el.buttons = [{ key: "ok", label: "End turn", kind: "primary" }];
      await el.updateComplete;
      up(cancel);
      up(stop(el, "ok"));
      expect(keys).toEqual([]);
    });
  });

  it("is a plain paper dialog by default: dismissable, with ordinary buttons", async () => {
    const el = await prompt();
    const dialog = el.shadowRoot!.querySelector("mc-dialog")!;
    expect(el.tone).toBe("paper");
    expect(dialog.tone).toBe("paper");
    expect(dialog.locked).toBe(false);
    expect(dialog.alert).toBe(false);
    expect(el.shadowRoot!.querySelector("mc-popup-button")!.display).toBe(false);
  });

  it("in the ink tone is a locked alert with Bangers buttons (Pause's Concede)", async () => {
    const el = await prompt();
    el.tone = "ink";
    el.locked = true;
    el.alert = true;
    el.width = 420;
    el.label = "Concede?";
    await el.updateComplete;
    expect(el.getAttribute("tone")).toBe("ink");
    const dialog = el.shadowRoot!.querySelector("mc-dialog")!;
    expect([dialog.tone, dialog.locked, dialog.alert, dialog.width, dialog.label]).toEqual([
      "ink",
      true,
      true,
      420,
      "Concede?",
    ]);
    expect([...el.shadowRoot!.querySelectorAll("mc-popup-button")].every((b) => b.display)).toBe(true);
  });
});
