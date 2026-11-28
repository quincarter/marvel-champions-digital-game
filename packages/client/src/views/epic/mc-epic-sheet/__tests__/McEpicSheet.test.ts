// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-epic-sheet.js";
import type { McEpicSheet } from "../McEpicSheet.js";
import type { EpicEvent, EpicSheetModel } from "../../../../components/epic/epic.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<EpicSheetModel> = {}): EpicSheetModel => ({
  kind: "tables",
  title: "Epic tables",
  doneLabel: "Close",
  reach: {
    heading: "Reach",
    none: null,
    rows: [
      {
        key: "t2:rhino1",
        cardId: "01090",
        name: "Rhino (5)",
        tableName: "Table 2",
        picture: { src: null },
        noHero: null,
        actions: [],
      },
    ],
  },
  tables: [{ id: "t2", status: "Table 2", info: "Pod A", buttons: [] }],
  note: null,
  people: [],
  hostNobody: null,
  rename: null,
  ...over,
});

async function mount(m: EpicSheetModel): Promise<McEpicSheet> {
  const el = document.createElement("mc-epic-sheet");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const heard = (el: McEpicSheet): EpicEvent[] => {
  const seen: EpicEvent[] = [];
  el.addEventListener("mc-epic", (event) => seen.push((event as CustomEvent<EpicEvent>).detail));
  return seen;
};

describe("mc-epic-sheet", () => {
  it("draws the reach rows then the tables, with Done as the footer", async () => {
    const el = await mount(model());
    const root = el.shadowRoot!;
    expect(root.querySelector(".heading")!.textContent).toBe("Reach");
    expect(root.querySelectorAll('mc-answer-row[look="card"]')).toHaveLength(1);
    expect(root.querySelectorAll('mc-answer-row[look="plain"]')).toHaveLength(1);
    expect(root.querySelector('[data-stop="done"]')).toBeTruthy();
  });

  it("raises the one typed event: a press of a row's button, Done, and a tap on the scrim", async () => {
    const withPeople = model({
      kind: "host",
      reach: null,
      tables: [],
      people: [
        {
          stop: "row:host:t1:p2",
          label: "Ana",
          look: "primary",
          action: { type: "host", table: "t1", participant: "p2" },
        },
      ],
    });
    const el = await mount(withPeople);
    const seen = heard(el);
    el.shadowRoot!.querySelector<HTMLElement>('[data-stop="row:host:t1:p2"]')!.click();
    el.shadowRoot!.querySelector<HTMLElement>('[data-stop="done"]')!.click();
    el.shadowRoot!.querySelector("mc-dialog")!.dispatchEvent(
      new CustomEvent("mc-dialog-dismiss", { bubbles: true, composed: true }),
    );
    expect(seen).toEqual([{ type: "host", table: "t1", participant: "p2" }, { type: "done" }, { type: "close" }]);
  });

  it("is a real field for a rename, and says nobody for a host with no people", async () => {
    const rename = await mount(
      model({ kind: "rename", reach: null, tables: [], rename: { value: "Table 1", label: "Name" } }),
    );
    const field = rename.shadowRoot!.querySelector<HTMLElement & { value: string; maxLength: number }>(
      '[data-stop="rename-field"]',
    )!;
    expect(field.value).toBe("Table 1");
    expect(field.maxLength).toBe(40);
    const host = await mount(model({ kind: "host", reach: null, tables: [], hostNobody: "Nobody is seated." }));
    expect(host.shadowRoot!.querySelector(".none")!.textContent).toBe("Nobody is seated.");
  });
});
