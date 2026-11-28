// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-name-conflict-sheet.js";
import type { McNameConflictSheet } from "../McNameConflictSheet.js";
import type {
  NameConflictEvent,
  NameConflictSheetModel,
} from "../../../../components/name-conflict/name-conflict.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<NameConflictSheetModel> = {}): NameConflictSheetModel => ({
  mode: "list",
  title: "Cards that can't be played",
  subtitle: "Answer each card.",
  rows: [
    {
      index: 0,
      line: "Line one",
      status: "pending",
      statusText: "Pick an answer",
      canReplace: true,
      replaceLabel: "Replace",
      keepLabel: "Keep",
    },
    {
      index: 1,
      line: "Line two",
      status: "kept",
      statusText: "Kept",
      canReplace: false,
      replaceLabel: "Replace",
      keepLabel: "Keep",
    },
  ],
  candidates: [],
  noLegal: null,
  back: { label: "Back", glyph: null },
  forward: { label: "Play", glyph: null, enabled: false, reason: "Answer every card first." },
  ...over,
});

async function mount(m: NameConflictSheetModel): Promise<McNameConflictSheet> {
  const el = document.createElement("mc-name-conflict-sheet");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const stops = (el: McNameConflictSheet): string[] =>
  [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]")].map((node) => node.dataset.stop!);

const heard = (el: McNameConflictSheet): NameConflictEvent[] => {
  const seen: NameConflictEvent[] = [];
  el.addEventListener("mc-name-conflict", (event) => seen.push((event as CustomEvent<NameConflictEvent>).detail));
  return seen;
};

describe("mc-name-conflict-sheet", () => {
  it("lists the clashes as rows with the footer's Back and Continue, in the order the pad walks them", async () => {
    const el = await mount(model());
    expect(el.shadowRoot!.querySelectorAll("mc-conflict-row")).toHaveLength(2);
    expect(el.shadowRoot!.querySelector("mc-dialog")!.hasAttribute("tall")).toBe(false);
    const rowStops = [...el.shadowRoot!.querySelectorAll("mc-conflict-row")].flatMap((row) =>
      [...row.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]")].map((n) => n.dataset.stop),
    );
    expect(rowStops).toEqual(["replace:0", "keep:0", "keep:1"]);
    expect(stops(el)).toEqual(["back", "continue"]);
  });

  it("dims Continue with its reason until every card is answered, and says Back and Continue as typed events", async () => {
    const el = await mount(model());
    const seen = heard(el);
    const forward = el.shadowRoot!.querySelector<HTMLElement>('[data-stop="continue"]')!;
    expect(forward.hasAttribute("disabled")).toBe(true);
    el.shadowRoot!.querySelector('[data-stop="back"]')!.dispatchEvent(
      new CustomEvent("mc-press", { bubbles: true, composed: true }),
    );
    forward.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "back" }, { type: "continue" }]);
  });

  it("shows the picker's candidates, or the words that stand in for none", async () => {
    const candidate = {
      cardId: "01010",
      name: "Backflip",
      selected: true,
      meta: "Event",
      cost: "Cost 1",
      badge: "JUSTICE",
      src: null,
      start: null,
    };
    const el = await mount(model({ mode: "picker", candidates: [candidate] }));
    expect(el.shadowRoot!.querySelectorAll("mc-replacement-row")).toHaveLength(1);
    expect(el.shadowRoot!.querySelector("mc-dialog")!.hasAttribute("tall")).toBe(true);
    expect(stops(el)).toEqual(["cancel", "confirm"]);
    const none = await mount(model({ mode: "picker", noLegal: "No legal replacement." }));
    expect(none.shadowRoot!.querySelector(".none")!.textContent).toBe("No legal replacement.");
  });

  it("does not let a tap on the scrim reach the screen under it", async () => {
    const el = await mount(model());
    const outside: Event[] = [];
    document.body.addEventListener("mc-dialog-dismiss", (event) => outside.push(event));
    el.shadowRoot!.querySelector("mc-dialog")!.dispatchEvent(
      new CustomEvent("mc-dialog-dismiss", { bubbles: true, composed: true }),
    );
    expect(outside).toEqual([]);
  });
});
