// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-inspect-sheet";
import type { InspectEventDetail } from "../../shared/inspect-events.types";
import type { InspectSectionsInput, InspectSheetInput } from "../../shared/inspect.types";

afterEach(() => document.body.replaceChildren());

const sections: InspectSectionsInput = {
  ground: "paper",
  notices: [],
  rightNow: null,
  perPlayer: null,
  howItWorks: null,
  timing: null,
  notes: [],
  chipRows: [],
  keywords: null,
  yourPlay: null,
  history: null,
  empty: null,
};

const input = (over: Partial<InspectSheetInput> = {}): InspectSheetInput => ({
  card: {
    name: "Photon Blast",
    typeLine: "Event",
    cost: null,
    stats: "HP 3",
    rulesText: "Deal 3 damage.",
    printed: null,
    flavor: null,
    pips: null,
    footerLeft: "",
    footerRight: "",
    picture: null,
    artMissing: null,
    artAspect: 1.4,
    largeText: false,
  },
  stacked: true,
  expanded: false,
  header: sections,
  sections,
  actions: { stack: false, note: null, buttons: [{ id: "play", label: "Play", kind: "primary", big: true }] },
  side: null,
  expandLabel: "Full rules text",
  closeLabel: "Close",
  closeGlyph: null,
  hidden: false,
  stepper: null,
  ...over,
});

const stepper = {
  position: "Card 2 of 5",
  swipeHint: "Swipe left or right for the other cards",
  previousLabel: "Previous card",
  nextLabel: "Next card",
  entered: 0,
  turn: 0,
  motion: false,
} as const;

async function sheet(i: InspectSheetInput) {
  const el = document.createElement("mc-inspect-sheet");
  el.input = i;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-inspect-sheet", () => {
  it("draws the name, type line, stats, rules text and a quiet row of Full rules text and Close", async () => {
    const el = await sheet(input());
    const root = el.shadowRoot!;
    expect(root.querySelector(".name")!.textContent).toBe("Photon Blast");
    expect(root.querySelector(".stats")!.textContent).toBe("HP 3");
    expect(root.querySelector(".rules")!.textContent).toBe("Deal 3 damage.");
    expect([...root.querySelectorAll(".quiet [data-stop]")].map((n) => n.getAttribute("data-stop"))).toEqual([
      "expand",
      "close",
    ]);
    expect(el.hasAttribute("stacked")).toBe(true);
    expect(el.artArea).not.toBeNull();
    expect(el.scroller).not.toBeNull();
  });

  it("tags a card a house rule changes, and no other (issue #1655)", async () => {
    const base = input();
    const tagged = await sheet({ ...base, card: { ...base.card, houseRule: "Balanced" } });
    expect(tagged.shadowRoot!.querySelector(".house-rule")!.textContent).toBe("Balanced");
    const plain = await sheet(input());
    expect(plain.shadowRoot!.querySelector(".house-rule")).toBeNull();
  });

  it("draws the scan in the picture box as an image inside the scrolling body (#1148)", async () => {
    const base = input();
    const el = await sheet({
      ...base,
      card: { ...base.card, picture: { src: "/art/photon.webp", missing: "no scan" } },
    });
    const tile = el.artArea!.querySelector("mc-picture-tile")!;
    expect(tile.picture?.src).toBe("/art/photon.webp");
    await tile.updateComplete;
    expect(tile.shadowRoot!.querySelector("img")!.getAttribute("style")).toContain("object-fit:contain");
    expect(el.scroller!.contains(el.artArea)).toBe(true);
    document.body.replaceChildren();
    const none = await sheet(input({ card: { ...base.card, artMissing: "no scan" } }));
    expect(none.artArea!.querySelector("mc-picture-tile")).toBeNull();
    expect(none.artArea!.textContent).toContain("no scan");
  });

  it("draws the printed resource pips after the flavor, each colored as its resource type", async () => {
    const base = input();
    const el = await sheet({
      ...base,
      card: {
        ...base.card,
        flavor: "Boom.",
        pips: { icons: ["m", "p", "e", "w"], types: ["mental", "physical", "energy", "wild"], label: "generates 4" },
      },
    });
    const root = el.shadowRoot!;
    expect([...root.querySelectorAll(".pip")].map((pip) => pip.getAttribute("data-resource"))).toEqual([
      "mental",
      "physical",
      "energy",
      "wild",
    ]);
    expect(root.querySelector(".pips-label")!.textContent).toBe("generates 4");
    expect(root.querySelector(".flavor")!.nextElementSibling).toBe(root.querySelector(".pips"));
    document.body.replaceChildren();
    const none = await sheet(input());
    expect(none.shadowRoot!.querySelector(".pips")).toBeNull();
  });

  it("adds the side toggle as a third quiet button, and only Close for a facedown card", async () => {
    const side = await sheet(input({ side: { label: "Show other side", glyph: null } }));
    expect(side.shadowRoot!.querySelectorAll(".quiet [data-stop]").length).toBe(3);
    document.body.replaceChildren();
    const hidden = await sheet(input({ hidden: true }));
    expect(
      [...hidden.shadowRoot!.querySelectorAll(".quiet [data-stop]")].map((n) => n.getAttribute("data-stop")),
    ).toEqual(["close"]);
  });

  it("says expand and close, and reflects the expanded state", async () => {
    const el = await sheet(input({ expanded: true }));
    expect(el.hasAttribute("expanded")).toBe(true);
    const seen: InspectEventDetail[] = [];
    el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
    for (const stop of ["expand", "close"])
      el.shadowRoot!.querySelector(`[data-stop="${stop}"]`)!.dispatchEvent(
        new CustomEvent("mc-press", { bubbles: true, composed: true }),
      );
    expect(seen).toEqual([{ type: "expand" }, { type: "close" }]);
  });

  it("keeps the grab handle when the sheet steps through nothing", async () => {
    const el = await sheet(input());
    expect(el.shadowRoot!.querySelector(".handle")).not.toBeNull();
    expect(el.shadowRoot!.querySelector("mc-stepper")).toBeNull();
  });

  it("puts the card stepper and the swipe line where the handle was, and its arrows step the list (#1498)", async () => {
    const el = await sheet(input({ stepper }));
    const root = el.shadowRoot!;
    expect(root.querySelector(".handle")).toBeNull();
    const control = root.querySelector("mc-stepper")!;
    expect(control.label).toBe("Card 2 of 5");
    expect(root.querySelector(".swipe")!.textContent).toBe("Swipe left or right for the other cards");
    const seen: InspectEventDetail[] = [];
    el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
    await control.updateComplete;
    // A real tap on each arrow the stepper draws: next, then previous.
    for (const key of ["step:next", "step:previous"]) {
      const arrow = control.shadowRoot!.querySelector(`[data-stop="${key}"]`)!;
      const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
      arrow.dispatchEvent(new PointerEvent("pointerdown", at));
      arrow.dispatchEvent(new PointerEvent("pointerup", at));
    }
    expect(seen).toEqual([
      { type: "step", direction: 1 },
      { type: "step", direction: -1 },
    ]);
  });

  it("leaves the swipe line out when the last input was not a touch", async () => {
    const el = await sheet(input({ stepper: { ...stepper, swipeHint: null } }));
    expect(el.shadowRoot!.querySelector("mc-stepper")).not.toBeNull();
    expect(el.shadowRoot!.querySelector(".swipe")).toBeNull();
  });
});

describe("mc-inspect-sheet after a chip (#1679)", () => {
  const back = { label: "Back to Cloak", glyph: null };

  it("has Back over the scrolling body, in the grab handle's place, and says back", async () => {
    const el = await sheet(input({ back }));
    const root = el.shadowRoot!;
    expect(root.querySelector(".handle")).toBeNull();
    const button = root.querySelector('[data-stop="back"]')!;
    expect(button.closest(".body")).toBeNull();
    const seen: InspectEventDetail[] = [];
    el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
    button.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "back" }]);
  });

  it("keeps the stepper under it and drops the swipe line for height", async () => {
    const el = await sheet(input({ back, stepper }));
    const root = el.shadowRoot!;
    expect(root.querySelector('[data-stop="back"]')).not.toBeNull();
    expect(root.querySelector("mc-stepper")).not.toBeNull();
    expect(root.querySelector(".swipe")).toBeNull();
  });
});
