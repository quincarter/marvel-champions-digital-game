// @vitest-environment happy-dom
import { watchCard } from "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import { CardEvents } from "./card-events.js";

afterEach(() => document.body.replaceChildren());

const mouse = (type: string): Event => Object.assign(new Event(type), { pointerType: "mouse" });

function setup() {
  const page = document.createElement("div");
  const a = document.createElement("div");
  const b = document.createElement("div");
  page.append(a, b);
  document.body.append(page);
  const cards = new CardEvents({ element: page, rectOf: () => ({ x: 0, y: 0, width: 1, height: 1 }) });
  return { page, a, b, cards };
}

describe("CardEvents hover", () => {
  it("clears the hover when the hovered picture is removed under a stationary pointer", () => {
    const { a, cards } = setup();
    watchCard(a, () => ({ cardId: "X" }));
    a.dispatchEvent(mouse("pointerenter"));
    expect(cards.hovered().size).toBe(1);
    a.remove();
    expect(cards.hovered().size).toBe(0);
  });

  it("is not cleared by another picture of the same card leaving", () => {
    const { a, b, cards } = setup();
    watchCard(a, () => ({ cardId: "X" }));
    watchCard(b, () => ({ cardId: "X" }));
    a.dispatchEvent(mouse("pointerenter"));
    b.dispatchEvent(mouse("pointerenter"));
    a.dispatchEvent(mouse("pointerleave"));
    expect(cards.hovered().size).toBe(1);
    b.dispatchEvent(mouse("pointerleave"));
    expect(cards.hovered().size).toBe(0);
  });

  it("clears a hover when the picture is recycled for another card before the mouse leaves", () => {
    const { a, cards } = setup();
    let card = { cardId: "A" };
    watchCard(a, () => card);
    a.dispatchEvent(mouse("pointerenter"));
    card = { cardId: "B" };
    a.dispatchEvent(mouse("pointerleave"));
    expect(cards.hovered().size).toBe(0);
  });
});

describe("CardEvents box (#1110)", () => {
  it("reports where the hovered picture is now, not where it was when the mouse came in", () => {
    const page = document.createElement("div");
    const a = document.createElement("div");
    page.append(a);
    document.body.append(page);
    let box = { x: 10, y: 20, width: 120, height: 168 };
    const cards = new CardEvents({ element: page, rectOf: () => box });
    watchCard(a, () => ({ cardId: "X" }));
    a.dispatchEvent(mouse("pointerenter"));
    expect([...cards.hovered().values()][0]).toMatchObject({ cardId: "X", x: 10, y: 20, width: 120, height: 168 });
    // The page reflows under a still mouse (the key hints fold): same card, new box.
    box = { x: 14, y: 60, width: 150, height: 210 };
    expect([...cards.hovered().values()][0]).toMatchObject({ cardId: "X", x: 14, y: 60, width: 150, height: 210 });
    // Hidden for now: nothing to hover until it shows again.
    box = { x: 0, y: 0, width: 0, height: 0 };
    expect(cards.hovered().size).toBe(0);
    box = { x: 14, y: 60, width: 150, height: 210 };
    expect(cards.hovered().size).toBe(1);
  });
});
