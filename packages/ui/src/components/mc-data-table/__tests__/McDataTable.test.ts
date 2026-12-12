import { describe, expect, it } from "vitest";
import "../mc-data-table.js";
import type { DataColumn, DataRow } from "../mc-data-table.types.js";

const COLUMNS: DataColumn[] = [
  { key: "room", label: "Room", narrow: "title" },
  { key: "host", label: "Host", narrow: "line" },
  { key: "state", label: "State", narrow: "end" },
];
const row = (key: string, host: string): DataRow => ({
  key,
  cells: [
    { text: key, href: `/rooms/${key}`, mono: true },
    { text: host, detail: "Windows" },
    { text: "Playing", stamp: "heal" },
  ],
});

async function table(rows: readonly DataRow[]) {
  const element = document.createElement("mc-data-table");
  Object.assign(element, { columns: COLUMNS, rows, caption: "Open rooms", empty: "No rooms are open." });
  document.body.append(element);
  await element.updateComplete;
  return element;
}

describe("mc-data-table", () => {
  it("is a table with headings, a named row and each cell's words", async () => {
    const element = await table([row("KX7M4P", "Mara")]);
    const root = element.shadowRoot!;
    expect(root.querySelector("table")!.getAttribute("aria-label")).toBe("Open rooms");
    expect([...root.querySelectorAll("thead th")].map((th) => th.textContent)).toEqual(["Room", "Host", "State"]);
    expect(root.querySelector("tbody th a")!.getAttribute("href")).toBe("/rooms/KX7M4P");
    expect(root.querySelector("td.line .detail")!.textContent).toBe("Windows");
    expect(root.querySelector<HTMLElementTagNameMap["mc-stamp"]>("td.end mc-stamp")!.label).toBe("Playing");
    element.remove();
  });

  it("keeps a row's element when the rows are reordered", async () => {
    const element = await table([row("A", "Mara"), row("B", "Theo")]);
    const first = element.shadowRoot!.querySelector('[data-key="A"]');
    element.rows = [row("B", "Theo"), row("A", "Mara")];
    await element.updateComplete;
    const rows = element.shadowRoot!.querySelectorAll("tbody tr");
    expect(rows[1]).toBe(first);
    element.remove();
  });

  it("says so when there is nothing to list", async () => {
    const element = await table([]);
    expect(element.shadowRoot!.querySelector("table")).toBeNull();
    expect(element.shadowRoot!.querySelector("mc-empty-state")!.message).toBe("No rooms are open.");
    element.remove();
  });
});
