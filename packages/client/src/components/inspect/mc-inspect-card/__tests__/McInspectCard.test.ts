// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-inspect-card";
import type { InspectCardInput } from "../../shared/inspect.types";
import type { InspectEventDetail } from "../../shared/inspect-events.types";

afterEach(() => document.body.replaceChildren());

const card = (over: Partial<InspectCardInput> = {}): InspectCardInput => ({
  name: "Photon Blast",
  typeLine: "Event · Attack · Aggression",
  cost: { value: "4", caption: null },
  stats: null,
  rulesText: "Deal 3 damage.",
  printed: null,
  flavor: "Pow.",
  pips: { icons: ["E", "E"], label: "generates 2 energy when spent" },
  footerLeft: "Core Set · 004",
  footerRight: "×2 in set",
  picture: null,
  artMissing: null,
  artAspect: 1,
  largeText: false,
  ...over,
});

async function mounted(input: InspectCardInput) {
  const el = document.createElement("mc-inspect-card");
  el.card = input;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-inspect-card", () => {
  it("draws the face: cost, name, type line, text, flavor, pips and footer", async () => {
    const el = await mounted(card());
    const root = el.shadowRoot!;
    expect(root.querySelector(".value")!.textContent).toBe("4");
    expect(root.querySelector(".name")!.textContent).toBe("Photon Blast");
    expect(root.querySelector(".type")!.textContent).toContain("Attack");
    expect(root.querySelector(".rules")!.textContent).toBe("Deal 3 damage.");
    expect(root.querySelectorAll(".pip").length).toBe(2);
    expect(root.querySelector(".foot")!.textContent).toContain("Core Set");
  });

  it("tags a card a house rule changes, and no other (issue #1655)", async () => {
    const tagged = await mounted(card({ houseRule: "Balanced" }));
    expect(tagged.shadowRoot!.querySelector(".house-rule")!.textContent).toBe("Balanced");
    const plain = await mounted(card());
    expect(plain.shadowRoot!.querySelector(".house-rule")).toBeNull();
  });

  it("colors each pip as its resource type is printed on the card", async () => {
    const el = await mounted(
      card({ pips: { icons: ["m", "p", "e", "w"], types: ["mental", "physical", "energy", "wild"], label: "x" } }),
    );
    const pips = [...el.shadowRoot!.querySelectorAll(".pip")];
    expect(pips.map((pip) => pip.getAttribute("data-resource"))).toEqual(["mental", "physical", "energy", "wild"]);
  });

  it("draws the scan in the picture box as a whole image, and says why when there is none", async () => {
    // The picture is the page's own image, not a hole onto the canvas, which a routed page hides (#1148).
    const el = await mounted(card({ picture: { src: "/art/photon.webp", missing: "no scan" } }));
    const tile = el.artArea!.querySelector("mc-picture-tile")!;
    expect(tile.picture).toEqual({ src: "/art/photon.webp", missing: "no scan" });
    await tile.updateComplete;
    expect(tile.shadowRoot!.querySelector("img")!.getAttribute("style")).toContain("object-fit:contain");
    expect(tile.getAttribute("ground")).toBe("parchment");
    el.card = card({ artMissing: "no scan" });
    await el.updateComplete;
    expect(el.artArea!.querySelector("mc-picture-tile")).toBeNull();
    expect(el.artArea!.textContent).toContain("no scan");
  });

  it("shows the per player caption under a scaled price and the superseded printed text", async () => {
    const el = await mounted(
      card({ cost: { value: "4", caption: "2 per\nplayer" }, printed: { label: "printed text", text: "Old." } }),
    );
    expect(el.shadowRoot!.querySelector(".caption")!.textContent).toContain("2 per");
    expect(el.shadowRoot!.querySelector(".printed p")!.textContent).toBe("Old.");
  });

  it("sizes the picture box from the scan's proportions and the text from the large text setting", async () => {
    const el = await mounted(card({ artAspect: 0.625, largeText: true }));
    expect(el.style.getPropertyValue("--art-aspect")).toBe("0.625");
    expect(el.style.getPropertyValue("--card-body")).toBe("17px");
  });

  it("says dismiss for a tap on the panel", async () => {
    const el = await mounted(card());
    const seen: InspectEventDetail[] = [];
    el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
    const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0, pointerType: "touch" };
    const panel = el.shadowRoot!.querySelector(".card")!;
    panel.dispatchEvent(new PointerEvent("pointerdown", at));
    panel.dispatchEvent(new PointerEvent("pointerup", at));
    expect(seen).toEqual([{ type: "dismiss" }]);
  });
});
