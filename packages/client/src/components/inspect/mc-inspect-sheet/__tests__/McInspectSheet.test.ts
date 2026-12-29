// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-inspect-sheet";
import type { InspectEventDetail } from "../../shared/inspect-events.types";
import type { InspectSectionsInput, InspectSheetInput } from "../../shared/inspect.types";

afterEach(() => document.body.replaceChildren());

const sections: InspectSectionsInput = {
  ground: "ink",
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
    footer: "",
    picture: null,
    artMissing: null,
    artAspect: 1.4,
    largeText: false,
  },
  stacked: true,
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
  it("draws the name and type line over the body, with Close on the bar", async () => {
    const el = await sheet(input());
    const root = el.shadowRoot!;
    expect(root.querySelector(".name")!.textContent).toBe("Photon Blast");
    expect(root.querySelector(".stats")!.textContent).toBe("HP 3");
    expect(root.querySelector(".rules")!.textContent).toBe("Deal 3 damage.");
    // Neither the bar nor the footer scrolls, so no swipe lifts over Close or Play.
    const close = root.querySelector('[data-stop="close"]')!;
    expect(close.closest(".head")).not.toBeNull();
    expect(root.querySelector("mc-inspect-actions")!.closest(".body")).toBeNull();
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

  it("adds the side toggle over the actions, and only when there is one", async () => {
    const side = await sheet(input({ side: { label: "Show other side", glyph: null } }));
    expect(side.shadowRoot!.querySelector('.foot [data-stop="side"]')).not.toBeNull();
    document.body.replaceChildren();
    const none = await sheet(input());
    expect(none.shadowRoot!.querySelector('[data-stop="side"]')).toBeNull();
  });

  it("enlarges the picture on a press of it, a key's click included, and says close", async () => {
    const base = input();
    const el = await sheet(
      input({
        stacked: true,
        expandLabel: "Show the card smaller",
        card: { ...base.card, picture: { src: "/art/photon.webp", missing: "no scan" } },
      }),
    );
    expect(el.shadowRoot!.querySelector('[data-stop="expand"]')!.getAttribute("aria-pressed")).toBe("true");
    const seen: InspectEventDetail[] = [];
    el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
    const art = el.shadowRoot!.querySelector<HTMLElement>('[data-stop="expand"]')!;
    expect(art.getAttribute("aria-label")).toBe("Show the card smaller");
    art.click();
    el.shadowRoot!.querySelector('[data-stop="close"]')!.dispatchEvent(
      new CustomEvent("mc-press", { bubbles: true, composed: true }),
    );
    expect(seen).toEqual([{ type: "expand" }, { type: "close" }]);
  });

  it("does not enlarge the picture when a finger only lifts over it", async () => {
    const base = input();
    const el = await sheet(input({ card: { ...base.card, picture: { src: "/a.webp", missing: "" } } }));
    const seen: InspectEventDetail[] = [];
    el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
    const art = el.shadowRoot!.querySelector('[data-stop="expand"]')!;
    const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
    art.dispatchEvent(new PointerEvent("pointerup", at));
    expect(seen).toEqual([]);
    art.dispatchEvent(new PointerEvent("pointerdown", at));
    art.dispatchEvent(new PointerEvent("pointerup", at));
    expect(seen).toEqual([{ type: "expand" }]);
  });

  it("has no arrows when the sheet steps through nothing", async () => {
    const el = await sheet(input());
    expect(el.shadowRoot!.querySelector('[data-stop^="step:"]')).toBeNull();
    expect(el.shadowRoot!.querySelector(".position")).toBeNull();
  });

  it("says where the card stands, and the footer's arrows step the list (#1498)", async () => {
    const el = await sheet(input({ stepper }));
    const root = el.shadowRoot!;
    expect(root.querySelector(".position .count")!.textContent).toBe("Card 2 of 5");
    expect(root.querySelector(".swipe")!.textContent).toBe("Swipe left or right for the other cards");
    const seen: InspectEventDetail[] = [];
    el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
    for (const key of ["step:next", "step:previous"])
      root
        .querySelector(`.foot [data-stop="${key}"]`)!
        .dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([
      { type: "step", direction: 1 },
      { type: "step", direction: -1 },
    ]);
  });

  it("leaves the swipe line out when the last input was not a touch", async () => {
    const el = await sheet(input({ stepper: { ...stepper, swipeHint: null } }));
    expect(el.shadowRoot!.querySelector(".position")).not.toBeNull();
    expect(el.shadowRoot!.querySelector(".swipe")).toBeNull();
  });
});

describe("mc-inspect-sheet after a chip (#1679)", () => {
  const back = { label: "Back to Cloak", glyph: null };

  it("has Back over the scrolling body, and says back", async () => {
    const el = await sheet(input({ back }));
    const root = el.shadowRoot!;
    const button = root.querySelector('[data-stop="back"]')!;
    expect(button.closest(".body")).toBeNull();
    const seen: InspectEventDetail[] = [];
    el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
    button.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "back" }]);
  });
});
