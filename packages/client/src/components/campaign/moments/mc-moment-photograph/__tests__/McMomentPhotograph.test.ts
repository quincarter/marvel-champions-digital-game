// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "../mc-moment-photograph.js";
import type { PhotographMomentModel } from "../../../../../view/campaign-moment/briefing-moment.types.js";
import type { McMomentPhotograph } from "../McMomentPhotograph.js";

const model: PhotographMomentModel = {
  kind: "photograph",
  key: "photo-test",
  reducedMotion: true,
  heading: "Hope Summers's photograph",
  summary: "Damage in the log: 4.",
  pictureLabel: "The photograph in words.",
  notes: ["A note."],
  cardId: "40130",
  picture: { src: null },
  scratches: { total: 4, old: 2 },
  morlocks: { count: 2, text: "2 Morlocks saved" },
};

async function mount(value: PhotographMomentModel): Promise<McMomentPhotograph> {
  const element = document.createElement("mc-moment-photograph") as McMomentPhotograph;
  element.model = value;
  document.body.append(element);
  await element.updateComplete;
  return element;
}

describe("mc-moment-photograph", () => {
  it("scratches once per damage, marks only the new ones, and writes the Morlocks under it", async () => {
    const element = await mount(model);
    const root = element.shadowRoot!;
    expect(root.querySelectorAll(".scratch")).toHaveLength(4);
    expect(root.querySelectorAll(".scratch[data-fresh]")).toHaveLength(2);
    expect(new Set([...root.querySelectorAll(".scratch")].map((path) => path.getAttribute("d"))).size).toBe(4);
    expect(root.querySelector(".caption")!.textContent).toBe("2 Morlocks saved");
    expect(root.querySelectorAll(".tally")).toHaveLength(2);
    // The card hover popover reads the picture's card.
    expect(root.querySelector("mc-picture-tile")!.getAttribute("card-id")).toBe("40130");
    expect(root.querySelector(".photo")!.getAttribute("aria-label")).toBe("The photograph in words.");
    expect(root.querySelector("button, [data-stop], [tabindex]")).toBeNull();
    element.remove();
  });

  it("leaves the print clean with no damage", async () => {
    const element = await mount({ ...model, scratches: { total: 0, old: 0 }, morlocks: { count: 0, text: "None" } });
    expect(element.shadowRoot!.querySelector(".scratch")).toBeNull();
    expect(element.shadowRoot!.querySelector(".tallies")).toBeNull();
    element.remove();
  });
});
