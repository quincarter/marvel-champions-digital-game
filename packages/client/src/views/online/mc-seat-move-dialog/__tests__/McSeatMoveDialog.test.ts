// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-seat-move-dialog.js";
import { collectStops } from "../../../../dom/element-stops.js";
import type { SeatMoveDialogModel } from "../mc-seat-move-dialog.types.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

const model = (until: number): SeatMoveDialogModel => ({
  title: "Move to another device",
  headline: null,
  lines: ["Type this code."],
  code: {
    text: "ABC234-XK7Q2M",
    qr: ["101", "010", "101"],
    qrLabel: "link",
    until,
    left: (time) => `Works once, for ${time} more.`,
    expired: "This code has run out.",
  },
  status: null,
  privateNote: "Do not share it.",
  syncedNote: null,
  buttons: [
    { key: "copy", label: "Copy link", kind: "primary" },
    { key: "again", label: "New code", kind: "secondary" },
    { key: "close", label: "Close", kind: "secondary" },
  ],
  glyphs: {},
});

async function mount(m: SeatMoveDialogModel) {
  const el = document.createElement("mc-seat-move-dialog");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  for (let pass = 0; pass < 3; pass++)
    for (const child of el.shadowRoot!.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>("*"))
      await child.updateComplete;
  const seen: unknown[] = [];
  el.addEventListener("mc-seat-move", (event) => seen.push(event.detail));
  return { el, seen };
}

describe("mc-seat-move-dialog", () => {
  it("shows the code, the QR code and the countdown, with one stop a button", async () => {
    const { el } = await mount(model(Date.now() + 125_000));
    const root = el.shadowRoot!;
    expect(root.querySelector(".code")!.textContent).toBe("ABC234-XK7Q2M");
    expect(root.querySelector("mc-qr-code")).not.toBeNull();
    expect(root.querySelector(".countdown")!.textContent).toMatch(/^Works once, for 2:0\d more\.$/);
    expect(collectStops(el).map((stop) => stop.key)).toEqual(["copy", "again", "close"]);
  });

  it("has no QR code when the model has none", async () => {
    const m = model(Date.now() + 60_000);
    const { el } = await mount({ ...m, code: { ...m.code!, qr: null } });
    expect(el.shadowRoot!.querySelector("mc-qr-code")).toBeNull();
  });

  it("swaps the code for the expired line when the time runs out, on its own", async () => {
    vi.useFakeTimers();
    const { el } = await mount(model(Date.now() + 2000));
    expect(el.shadowRoot!.querySelector(".code")).not.toBeNull();
    vi.advanceTimersByTime(3000);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".code")).toBeNull();
    expect(el.shadowRoot!.querySelector("[data-key=expired]")!.textContent).toBe("This code has run out.");
  });

  it("says a press by key and a dismissal from the scrim", async () => {
    const { el, seen } = await mount(model(Date.now() + 60_000));
    collectStops(el)[1]!.element.click();
    el.shadowRoot!.querySelector("mc-dialog")!.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true }));
    expect(seen).toEqual([{ type: "press", key: "again" }, { type: "dismiss" }]);
  });
});
