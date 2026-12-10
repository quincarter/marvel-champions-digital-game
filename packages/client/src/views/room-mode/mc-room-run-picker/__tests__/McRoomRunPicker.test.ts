// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-room-run-picker.js";
import { collectStops } from "../../../../dom/element-stops.js";
import type { RoomModeEventDetail } from "../../../../components/room-mode/shared/room-mode-events.types.js";
import type { RoomRunPickerModel } from "../mc-room-run-picker.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<RoomRunPickerModel> = {}): RoomRunPickerModel => ({
  title: "Choose a campaign run",
  intro: "The room plays one of your campaigns.",
  status: null,
  note: null,
  rows: [
    {
      id: "a",
      name: "Mutants",
      detail: "Box · Scenario 2 of 5",
      heroes: "Storm, Cyclops",
      chooseLabel: "Choose",
      disabled: undefined,
    },
    {
      id: "b",
      name: "Wasp",
      detail: "Box · 1 of 3 completed",
      heroes: "Wasp",
      chooseLabel: "In this room",
      disabled: "In this room",
    },
  ],
  cancelLabel: "Close",
  ...over,
});

async function mount(m: RoomRunPickerModel) {
  const el = document.createElement("mc-room-run-picker");
  el.model = m;
  document.body.append(el);
  const seen: RoomModeEventDetail[] = [];
  el.addEventListener("mc-room-mode", (event) => seen.push(event.detail));
  for (let pass = 0; pass < 4; pass++) {
    await el.updateComplete;
    const walk = async (root: ParentNode): Promise<void> => {
      for (const child of root.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>("*")) {
        await child.updateComplete;
        if (child.shadowRoot) await walk(child.shadowRoot);
      }
    };
    await walk(el.shadowRoot!);
  }
  return { el, seen };
}

const stopOf = (el: HTMLElement, key: string) => collectStops(el).find((s) => s.key === key)!.element;

describe("mc-room-run-picker", () => {
  it("lists a Choose stop for each run, then Close", async () => {
    const { el } = await mount(model());
    expect(collectStops(el).map((s) => s.key)).toEqual(["run:a", "run:b", "cancel"]);
    const text = el.shadowRoot!.textContent ?? "";
    expect(text).toContain("Mutants");
    expect(text).toContain("Storm, Cyclops");
  });

  it("says which run was chosen, and cancel", async () => {
    const { el, seen } = await mount(model());
    stopOf(el, "run:a").click();
    stopOf(el, "cancel").click();
    expect(seen).toEqual([{ type: "run", runId: "a" }, { type: "cancel" }]);
  });

  it("does nothing on the run the room already plays", async () => {
    const { el, seen } = await mount(model());
    stopOf(el, "run:b").click();
    expect(seen).toEqual([]);
  });

  it("shows the status words and the note", async () => {
    const { el } = await mount(model({ rows: [], status: "No campaign in progress.", note: "Not accepted." }));
    expect(el.shadowRoot!.querySelector(".status")?.textContent).toBe("No campaign in progress.");
    expect(el.shadowRoot!.querySelector(".note")?.textContent).toBe("Not accepted.");
    expect(collectStops(el).map((s) => s.key)).toEqual(["cancel"]);
  });
});

describe("mc-room-run-picker copies", () => {
  it("wears the Online copy chip on a copy's row only", async () => {
    const base = model();
    const { el } = await mount(model({ rows: [{ ...base.rows[0]!, copyChip: "Online copy" }, base.rows[1]!] }));
    const chips = [...el.shadowRoot!.querySelectorAll("mc-stamp")];
    expect(chips.map((chip) => chip.getAttribute("label"))).toEqual(["Online copy"]);
  });
});
