// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-competitive-concede";

afterEach(() => document.body.replaceChildren());

describe("mc-competitive-concede", () => {
  it("draws a sentence and a button per choice, then Cancel, with no heading", async () => {
    const el = document.createElement("mc-competitive-concede");
    el.model = {
      choices: [
        { id: "team", label: "Concede for the team", detail: "Your team forfeits." },
        { id: "alone", label: "Leave alone", detail: "Only you leave." },
      ],
      cancelLabel: "Cancel",
      label: "Leave the competitive game",
    };
    document.body.append(el);
    await el.updateComplete;
    const root = el.shadowRoot!;
    expect([...root.querySelectorAll(".detail")].map((p) => p.textContent)).toEqual([
      "Your team forfeits.",
      "Only you leave.",
    ]);
    expect([...root.querySelectorAll("mc-popup-button")].map((b) => b.button?.key)).toEqual([
      "team",
      "alone",
      "cancel",
    ]);
    expect(root.querySelector("mc-dialog")!.heading).toBe("");
    const box = root.querySelector("mc-dialog")!.shadowRoot!.querySelector(".box")!;
    expect(box.getAttribute("aria-label")).toBe("Leave the competitive game");
  });
});
