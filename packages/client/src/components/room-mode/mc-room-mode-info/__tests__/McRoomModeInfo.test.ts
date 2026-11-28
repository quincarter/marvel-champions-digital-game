// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-room-mode-info.js";

afterEach(() => document.body.replaceChildren());

describe("mc-room-mode-info", () => {
  it("draws the header and a term and a definition for each fact", async () => {
    const el = document.createElement("mc-room-mode-info");
    el.model = {
      title: "Epic",
      tagline: "Many tables.",
      facts: [
        { label: "Who plays", text: "Two to eight tables." },
        { label: "How long", text: "About two hours." },
      ],
    };
    document.body.append(el);
    await el.updateComplete;
    const root = el.shadowRoot!;
    expect(root.querySelector(".name")!.textContent).toBe("Epic");
    expect(root.querySelector(".tagline")!.textContent).toBe("Many tables.");
    expect([...root.querySelectorAll("dt")].map((n) => n.textContent)).toEqual(["Who plays", "How long"]);
    expect([...root.querySelectorAll("dd")].map((n) => n.textContent)).toEqual([
      "Two to eight tables.",
      "About two hours.",
    ]);
  });

  it("draws nothing without a model", async () => {
    const el = document.createElement("mc-room-mode-info");
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("header")).toBeNull();
  });
});
