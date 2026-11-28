// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-conflict-row.js";
import type { McConflictRow } from "../McConflictRow.js";
import type { ConflictRowModel } from "../../name-conflict.types.js";

afterEach(() => document.body.replaceChildren());

const row = (over: Partial<ConflictRowModel> = {}): ConflictRowModel => ({
  index: 2,
  line: "Colossus's Shadowcat can't be played beside Shadowcat",
  status: "pending",
  statusText: "Pick an answer",
  canReplace: true,
  replaceLabel: "Replace",
  keepLabel: "Keep as a resource",
  ...over,
});

async function mount(model: ConflictRowModel): Promise<McConflictRow> {
  const el = document.createElement("mc-conflict-row");
  el.model = model;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const stops = (el: McConflictRow): string[] =>
  [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]")].map((node) => node.dataset.stop!);

describe("mc-conflict-row", () => {
  it("shows the line and the status in words, with Replace and Keep stops keyed by the row", async () => {
    const el = await mount(row());
    expect(el.shadowRoot!.querySelector(".line")!.textContent).toBe(
      "Colossus's Shadowcat can't be played beside Shadowcat",
    );
    expect(el.shadowRoot!.querySelector(".status")!.textContent).toBe("Pick an answer");
    expect(stops(el)).toEqual(["replace:2", "keep:2"]);
  });

  it("has Keep alone for a card that cannot be replaced", async () => {
    expect(stops(await mount(row({ canReplace: false })))).toEqual(["keep:2"]);
  });

  it("marks a kept card's Keep as chosen and carries typed actions", async () => {
    const el = await mount(row({ status: "kept", statusText: "Kept as a resource" }));
    const keep = el.shadowRoot!.querySelector<HTMLElement & { action: unknown }>('[data-stop="keep:2"]')!;
    expect(keep.hasAttribute("selected")).toBe(true);
    expect(keep.action).toEqual({ type: "keep", index: 2 });
    const replace = el.shadowRoot!.querySelector<HTMLElement & { action: unknown }>('[data-stop="replace:2"]')!;
    expect(replace.action).toEqual({ type: "replace", index: 2 });
  });
});
