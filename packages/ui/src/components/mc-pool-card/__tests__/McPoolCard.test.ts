// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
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
});
