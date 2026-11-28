// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-confirm-prompt";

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
});
