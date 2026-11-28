// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-epic-reach-row.js";
import type { McEpicReachRow } from "../McEpicReachRow.js";
import type { EpicReachModel } from "../../epic.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<EpicReachModel> = {}): EpicReachModel => ({
  key: "t2:rhino1",
  cardId: "01090",
  name: "Rhino (5)",
  tableName: "Table 2",
  picture: { src: null, missing: "Rhino" },
  noHero: null,
  actions: [
    {
      stop: "row:remote:t2:rhino1:c1",
      label: "Spider-Man attacks",
      look: "primary",
      action: { type: "remote", rowKey: "t2:rhino1", characterId: "c1" },
    },
  ],
  ...over,
});

async function mount(m: EpicReachModel): Promise<McEpicReachRow> {
  const el = document.createElement("mc-epic-reach-row");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-epic-reach-row", () => {
  it("shows the card, its table and one stable-keyed button per character, carrying the typed action", async () => {
    const el = await mount(model());
    const root = el.shadowRoot!;
    expect(root.querySelector(".name")!.textContent).toBe("Rhino (5)");
    expect(root.querySelector(".table")!.textContent).toBe("Table 2");
    const button = root.querySelector<HTMLElement & { action: unknown }>("[data-stop]")!;
    expect(button.dataset.stop).toBe("row:remote:t2:rhino1:c1");
    expect(button.action).toEqual({ type: "remote", rowKey: "t2:rhino1", characterId: "c1" });
  });

  it("says no hero can in words, with no buttons", async () => {
    const el = await mount(model({ noHero: "No hero can attack it.", actions: [] }));
    expect(el.shadowRoot!.querySelector(".none")!.textContent).toBe("No hero can attack it.");
    expect(el.shadowRoot!.querySelector("[data-stop]")).toBeNull();
  });

  it("raises the card hover from the picture", async () => {
    const el = await mount(model());
    const seen: string[] = [];
    el.addEventListener("mc-card-hover", (event) =>
      seen.push((event as CustomEvent<{ cardId: string }>).detail.cardId),
    );
    el.shadowRoot!.querySelector(".art")!.dispatchEvent(
      new PointerEvent("pointerenter", { pointerType: "mouse", composed: true }),
    );
    expect(seen).toEqual(["01090"]);
  });
});
