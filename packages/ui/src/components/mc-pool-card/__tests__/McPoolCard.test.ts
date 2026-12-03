// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { tap } from "../../../shared/test-tap.js";
import "../mc-pool-card.js";
import type { McPoolCard } from "../McPoolCard.js";

afterEach(() => document.body.replaceChildren());

async function mount(over: Partial<McPoolCard> = {}): Promise<McPoolCard> {
  const element = document.createElement("mc-pool-card") as McPoolCard;
  Object.assign(element, { cardId: "01001", titleText: "Web-Swing", cost: 2, caption: "Event", ...over });
  document.body.append(element);
  await element.updateComplete;
  return element;
}

describe("mc-pool-card", () => {
  it("shows the name, caption and cost pip, and the heavier frame only while a copy is held", async () => {
    const element = await mount({ copies: 1, showCount: true });
    const root = element.shadowRoot!;
    expect(root.querySelector(".title")!.textContent).toBe("Web-Swing");
    expect(root.querySelector(".line")!.textContent).toBe("Event");
    expect(root.querySelector(".cost")!.textContent).toBe("2");
    expect(root.querySelector(".count")!.textContent).toBe("×1");
    expect(element.hasAttribute("held")).toBe(true);
    element.copies = 0;
    await element.updateComplete;
    expect(element.hasAttribute("held")).toBe(false);
    expect(root.querySelector(".count")).toBeNull();
    element.highlighted = true;
    await element.updateComplete;
    expect(element.hasAttribute("held")).toBe(true);
  });

  it("leaves out the pip of a card with no cost and presses with its id", async () => {
    const element = await mount({ cost: null });
    expect(element.shadowRoot!.querySelector(".cost")).toBeNull();
    const seen: unknown[] = [];
    element.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent).detail));
    element.click();
    expect(seen).toEqual([{ action: "01001", hold: false }]);
  });

  it("marks a card the deck cannot hold as dimmed", async () => {
    const element = await mount({ dimmed: true, variant: "boxed" });
    expect(element.hasAttribute("dimmed")).toBe(true);
    expect(element.getAttribute("variant")).toBe("boxed");
  });

  describe("the tap on the face", () => {
    const heard = (element: McPoolCard): unknown[] => {
      const seen: unknown[] = [];
      element.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent).detail.action));
      return seen;
    };

    it("keeps its binding across flat, deck and boxed: one tap on the face is one press each time", async () => {
      const element = await mount();
      const seen = heard(element);
      tap(element.faceBox!);
      for (const variant of ["deck", "boxed", "flat", "deck"] as const) {
        element.variant = variant;
        await element.updateComplete;
        tap(element.faceBox!);
      }
      expect(seen).toEqual(["01001", "01001", "01001", "01001", "01001"]);
    });

    it("presses nothing when the face was reused for another card between the press and the lift", async () => {
      const element = await mount();
      const seen = heard(element);
      const face = element.faceBox!;
      const init = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
      face.dispatchEvent(new PointerEvent("pointerdown", init));
      element.cardId = "01002";
      await element.updateComplete;
      face.dispatchEvent(new PointerEvent("pointerup", init));
      expect(seen).toEqual([]);
      tap(element.faceBox!);
      expect(seen).toEqual(["01002"]);
    });

    it("binds again after the card is detached and attached", async () => {
      const element = await mount({ variant: "deck" });
      const seen = heard(element);
      element.remove();
      document.body.append(element);
      await element.updateComplete;
      tap(element.faceBox!);
      expect(seen).toEqual(["01001"]);
    });

    it("does not press for a tap on a control in the slot", async () => {
      const element = await mount();
      const control = document.createElement("button");
      control.slot = "controls";
      element.append(control);
      const seen = heard(element);
      tap(control);
      expect(seen).toEqual([]);
    });
  });
});

describe("mc-pool-card cost badge", () => {
  it("wears the card's aspect colour and ink over the printed cost", async () => {
    const element = await mount({ costColor: "#c62828", costInk: "#ffffff" });
    const badge = element.shadowRoot!.querySelector<HTMLElement>(".cost")!;
    expect(badge.style.getPropertyValue("--mc-cost-fill")).toBe("#c62828");
    expect(badge.style.getPropertyValue("--mc-cost-ink")).toBe("#ffffff");
  });

  it("keeps the plain badge when no colour is given", async () => {
    const element = await mount();
    expect(element.shadowRoot!.querySelector<HTMLElement>(".cost")!.getAttribute("style") ?? "").toBe("");
  });
});
