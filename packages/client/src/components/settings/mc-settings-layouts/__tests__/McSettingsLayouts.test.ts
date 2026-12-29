// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-settings-layouts.js";

afterEach(() => document.body.replaceChildren());

describe("mc-settings-layouts", () => {
  it("draws the title, the tiles and a line that is announced as it changes, and nothing with no row", async () => {
    const el = document.createElement("mc-settings-layouts");
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.childElementCount).toBe(0);
    const row = {
      kind: "layouts",
      id: "table-layout",
      title: "Layout",
      detail: "How the table is laid out",
      choices: [{ id: "one", name: "One", about: "First", picture: [], selected: true }],
      language: "en",
    } as const;
    el.input = row;
    await el.updateComplete;
    const root = el.shadowRoot!;
    expect(root.querySelector(".title")!.textContent).toBe("Layout");
    expect(root.querySelector("mc-layout-picker")!.choices).toHaveLength(1);
    const line = root.querySelector("[role=status]")!;
    el.input = { ...row, detail: "Loading" };
    await el.updateComplete;
    // The same element, or a screen reader would not say it.
    expect(root.querySelector("[role=status]")).toBe(line);
    expect(line.textContent).toBe("Loading");
  });
});
