import { describe, expect, it } from "vitest";
import "./mc-stat-tiles.js";

describe("mc-stat-tiles", () => {
  it("draws the rows the caller wrapped, a stat tile each", async () => {
    const el = document.createElement("mc-stat-tiles");
    el.rows = [
      [
        { id: "ally", text: "Allies 5" },
        { id: "event", text: "Events 14" },
      ],
      [{ id: "support", text: "Supports 7" }],
    ];
    document.body.append(el);
    await el.updateComplete;
    const rows = [...el.shadowRoot!.querySelectorAll(".row")];
    expect(rows.map((row) => row.querySelectorAll("mc-stat-tile").length)).toEqual([2, 1]);
    expect(el.shadowRoot!.querySelector<HTMLElement & { text: string }>('[data-key="event"]')?.text).toBe("Events 14");
    el.remove();
  });

  it("wraps a flat list by CSS when given tiles", async () => {
    const el = document.createElement("mc-stat-tiles");
    el.tiles = [
      { id: "ally", text: "Allies 5" },
      { id: "event", text: "Events 14" },
      { id: "support", text: "Supports 7" },
    ];
    document.body.append(el);
    await el.updateComplete;
    const rows = el.shadowRoot!.querySelectorAll(".row.wrap");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.querySelectorAll("mc-stat-tile")).toHaveLength(3);
    el.remove();
  });
});
