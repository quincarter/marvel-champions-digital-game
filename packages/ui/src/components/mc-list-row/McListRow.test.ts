import { afterEach, describe, expect, it } from "vitest";
import "./mc-list-row.js";

afterEach(() => document.body.replaceChildren());

describe("mc-list-row", () => {
  it("marks a closed row (dim title, red detail) and the active row", async () => {
    const row = document.createElement("mc-list-row");
    document.body.append(row);
    row.model = { leading: "▶", title: "Song", detail: "Beat Rhino", open: false, active: false };
    await row.updateComplete;
    expect(row.classList.contains("closed")).toBe(true);
    expect(row.shadowRoot!.querySelector(".detail.alert")!.textContent).toBe("Beat Rhino");
    row.model = { leading: "■", title: "Song", detail: "Now playing", open: true, active: true };
    await row.updateComplete;
    expect(row.classList.contains("active")).toBe(true);
    expect(row.classList.contains("closed")).toBe(false);
    expect(row.shadowRoot!.querySelector(".badge")!.textContent).toBe("■");
  });

  it("draws nothing without a model", async () => {
    const row = document.createElement("mc-list-row");
    document.body.append(row);
    await row.updateComplete;
    expect(row.shadowRoot!.querySelector(".badge")).toBeNull();
  });

  it("offers a trailing slot on a badge row", async () => {
    const row = document.createElement("mc-list-row");
    const button = document.createElement("button");
    button.slot = "trailing";
    row.append(button);
    document.body.append(row);
    row.model = { leading: "H", title: "ABC123", detail: "Hosted by you", open: true, active: false };
    await row.updateComplete;
    const slot = row.shadowRoot!.querySelector<HTMLSlotElement>("slot[name=trailing]")!;
    expect(slot.assignedElements()).toEqual([button]);
    expect(row.shadowRoot!.querySelector(".badge")!.textContent).toBe("H");
  });
});
