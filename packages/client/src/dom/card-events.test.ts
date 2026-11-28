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
