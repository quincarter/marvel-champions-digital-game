// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-epic-table-row.js";
import type { McEpicTableRow } from "../McEpicTableRow.js";
import type { EpicTableModel } from "../../epic.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<EpicTableModel> = {}): EpicTableModel => ({
  id: "t2",
  status: "Table 2 · Playing · Round 3",
  info: "Pod A · Standard · 2 watching",
  buttons: [
    { stop: "row:watch:t2", label: "Watch", look: "secondary", action: { type: "watch", table: "t2" } },
    { stop: "row:drop:t2", label: "Drop table", look: "secondary", action: { type: "drop", table: "t2" } },
  ],
  ...over,
});

async function mount(m: EpicTableModel): Promise<McEpicTableRow> {
  const el = document.createElement("mc-epic-table-row");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-epic-table-row", () => {
  it("says the table in words and keys each button by the command and the table", async () => {
    const el = await mount(model());
    expect(el.shadowRoot!.querySelector(".status")!.textContent).toBe("Table 2 · Playing · Round 3");
    expect(el.shadowRoot!.querySelector(".info")!.textContent).toBe("Pod A · Standard · 2 watching");
    const stops = [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]")].map((n) => n.dataset.stop);
    expect(stops).toEqual(["row:watch:t2", "row:drop:t2"]);
  });

  it("dims a Watch that is already following and carries the typed action", async () => {
    const el = await mount(
      model({
        buttons: [
          {
            stop: "row:watch:t2",
            label: "Watching",
            look: "secondary",
            disabled: true,
            action: { type: "watch", table: "t2" },
          },
        ],
      }),
    );
    const chip = el.shadowRoot!.querySelector<HTMLElement & { action: unknown }>("mc-chip")!;
    expect(chip.hasAttribute("disabled")).toBe(true);
    expect(chip.action).toEqual({ type: "watch", table: "t2" });
  });
});
