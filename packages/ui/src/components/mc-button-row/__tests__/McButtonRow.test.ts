import { afterEach, describe, expect, it } from "vitest";
import "../mc-button-row.js";

afterEach(() => document.body.replaceChildren());

describe("mc-button-row", () => {
  it("slots its buttons and is a row by default", async () => {
    const el = document.createElement("mc-button-row");
    el.innerHTML = "<button>A</button><button>B</button>";
    document.body.append(el);
    await el.updateComplete;
    expect(el.stacked).toBe(false);
    expect(el.hasAttribute("stacked")).toBe(false);
    expect(el.shadowRoot!.querySelector("slot")!.assignedElements()).toHaveLength(2);
  });

  it("stacks the buttons with the stacked attribute, reflected for the styles", async () => {
    const el = document.createElement("mc-button-row");
    el.stacked = true;
    document.body.append(el);
    await el.updateComplete;
    expect(el.hasAttribute("stacked")).toBe(true);
  });
});
