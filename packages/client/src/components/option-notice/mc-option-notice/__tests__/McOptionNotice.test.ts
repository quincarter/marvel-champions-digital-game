// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-option-notice";
import type { OptionNoticeModel } from "../mc-option-notice.types";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<OptionNoticeModel> = {}): OptionNoticeModel => ({
  id: 1,
  heading: "Only one option",
  lead: "The other options could not be chosen.",
  rows: [
    { kind: "taken", text: "✓ Remove (taken)" },
    { kind: "unavailable", text: "Confuse\nNot available: nothing to confuse." },
  ],
  buttons: [
    { key: "never", label: "Don't show again", kind: "secondary" },
    { key: "ok", label: "OK", kind: "primary" },
  ],
  stacked: false,
  glyphs: {},
  ...over,
});

async function notice(m: OptionNoticeModel) {
  const el = document.createElement("mc-option-notice");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-option-notice", () => {
  it("draws the title, the lead and a marked row per option, taken first", async () => {
    const el = await notice(model());
    const root = el.shadowRoot!;
    expect(root.querySelector("mc-dialog")!.heading).toBe("Only one option");
    expect(root.querySelector(".lead")!.textContent).toContain("could not be chosen");
    expect([...root.querySelectorAll(".row")].map((r) => r.getAttribute("data-kind"))).toEqual([
      "taken",
      "unavailable",
    ]);
    expect(root.querySelector(".row")!.textContent).toContain("(taken)");
  });

  it("offers each button as a stop and stacks a long side action", async () => {
    const el = await notice(model({ stacked: true }));
    const root = el.shadowRoot!;
    expect([...root.querySelectorAll("mc-popup-button")].map((b) => b.button?.key)).toEqual(["never", "ok"]);
    expect(root.querySelector(".buttons")!.hasAttribute("data-stacked")).toBe(true);
  });

  it("draws the next notice as a fresh box", async () => {
    const el = await notice(model());
    const first = el.shadowRoot!.querySelector("mc-popup-button");
    el.model = model({ id: 2, heading: "Next" });
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("mc-popup-button")).not.toBe(first);
    expect(el.shadowRoot!.querySelector("mc-dialog")!.heading).toBe("Next");
  });
});
