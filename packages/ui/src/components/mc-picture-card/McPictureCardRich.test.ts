import { afterEach, describe, expect, it } from "vitest";
import "./mc-picture-card.js";

afterEach(() => document.body.replaceChildren());

function tap(element: Element): void {
  const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
  element.dispatchEvent(new PointerEvent("pointerdown", at));
  element.dispatchEvent(new PointerEvent("pointerup", at));
}

describe("mc-picture-card with lines, a stripe and an activate key", () => {
  const mount = async () => {
    const card = document.createElement("mc-picture-card");
    card.picture = { src: "/hero.png", cover: { x: 0.5, y: 0.3 } };
    card.lines = [
      { text: "Spider-Man", size: 14, height: 19, weight: 800 },
      { text: "Justice", size: 11, height: 14, label: true },
    ];
    card.stripe = ["#c62828", "#1565c0"];
    card.artHeight = 100;
    card.activateKey = "open:a";
    document.body.append(card);
    await card.updateComplete;
    return card;
  };

  it("draws the picture tile at its height, a stripe, its lines, and heavier frame when heavy", async () => {
    const card = await mount();
    expect(card.shadowRoot!.querySelector(".art")!.getAttribute("style")).toBe("height:100px");
    expect(card.shadowRoot!.querySelectorAll(".stripe span")).toHaveLength(2);
    expect([...card.shadowRoot!.querySelectorAll(".line")].map((l) => l.textContent)).toEqual([
      "Spider-Man",
      "Justice",
    ]);
    expect(card.artElement?.tagName).toBe("MC-PICTURE-TILE");
    expect(card.style.getPropertyValue("--mc-card-border")).toBe("2px");
    card.heavy = true;
    await card.updateComplete;
    expect(card.style.getPropertyValue("--mc-card-border")).toBe("5px");
  });

  it("raises mc-activate with its key on a tap, and takes no press without a key", async () => {
    const card = await mount();
    const keys: string[] = [];
    card.addEventListener("mc-activate", (e) => keys.push((e as CustomEvent<{ key: string }>).detail.key));
    tap(card.shadowRoot!.querySelector(".tap")!);
    expect(keys).toEqual(["open:a"]);
    card.activateKey = "";
    await card.updateComplete;
    expect(card.shadowRoot!.querySelector(".tap")).toBeNull();
  });
});

describe("mc-picture-card hero tile parts", () => {
  it("draws stamps on the picture, a tag, a team-up plate and a two-line display caption, and a red frame when chosen", async () => {
    const card = document.createElement("mc-picture-card");
    card.model = {
      src: null,
      focusY: 0.2,
      dim: false,
      chip: "",
      chipTone: "action",
      title: "Spider-Man",
      detail: "Precon · Peter Parker",
      detailTone: "caution",
      initial: "S",
      stamps: [{ label: "Justice", fill: "#f0c040", ink: "#111111" }],
      tag: "Seat 1",
      plate: "Team-up with Ms. Marvel",
      selected: true,
      detailLines: 2,
      titleDisplay: true,
      titleSize: 22,
    };
    document.body.append(card);
    await card.updateComplete;
    const root = card.shadowRoot!;
    expect(root.querySelector(".chip")).toBeNull();
    expect(root.querySelector(".stamp")!.textContent).toBe("Justice");
    expect(root.querySelector(".tag")!.textContent).toBe("Seat 1");
    expect(root.querySelector(".plate")!.textContent).toBe("Team-up with Ms. Marvel");
    expect(root.querySelector(".title.display")!.getAttribute("style")).toContain("22px");
    expect(root.querySelector(".detail.caution.two")).toBeTruthy();
    expect(card.style.getPropertyValue("--mc-card-frame")).toBe("var(--mc-line-red)");
    expect(card.style.getPropertyValue("--mc-card-border")).toBe("4px");
    card.remove();
  });

  it("sizes the picture, its stripe and its words by a share of the card width with art-ratio, in CSS", async () => {
    const card = document.createElement("mc-picture-card");
    card.picture = { src: "/hero.png" };
    card.lines = [{ text: "Spider-Man", size: 14, height: 19 }];
    card.stripe = ["#c62828"];
    card.artRatio = 0.66;
    document.body.append(card);
    await card.updateComplete;
    const root = card.shadowRoot!;
    expect(root.querySelector(".art")!.getAttribute("style")).toBe("height:calc(100cqw * 0.66)");
    expect(root.querySelector(".stripe")!.getAttribute("style")).toContain("calc(calc(100cqw * 0.66) - 7px)");
    expect(root.querySelector(".words")!.getAttribute("style")).toContain("calc(calc(100cqw * 0.66) + 6px)");
  });
});
