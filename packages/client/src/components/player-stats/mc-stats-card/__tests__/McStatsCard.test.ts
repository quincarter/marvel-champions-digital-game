// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-stats-card";
import type { PressDetail } from "@mc/ui";
import type { StatsCardModel } from "../mc-stats-card.types.js";

afterEach(() => document.body.replaceChildren());

async function card(overrides: Partial<StatsCardModel> = {}) {
  const el = document.createElement("mc-stats-card");
  el.card = {
    key: "card:all:played:strip:0:01008",
    cardId: "01008",
    value: "12 played",
    detail: "In 5 games",
    picture: { src: "/c.png" },
    ...overrides,
  };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const heard = (el: HTMLElement): PressDetail[] => {
  const seen: PressDetail[] = [];
  el.addEventListener("mc-pressed", (e) => seen.push(e.detail));
  return seen;
};

describe("mc-stats-card", () => {
  it("is a focus stop under its key and shows its picture and what you did with it", async () => {
    const el = await card();
    const root = el.shadowRoot!;
    expect(el.getAttribute("data-stop")).toBe("card:all:played:strip:0:01008");
    expect(root.querySelector("mc-picture-tile")!.getAttribute("card-id")).toBe("01008");
    expect(root.querySelector(".value")!.textContent).toBe("12 played");
    expect(root.querySelector(".detail")!.textContent).toBe("In 5 games");
  });

  it("does nothing on a tap, and opens the card on Enter, Inspect and a hold", async () => {
    const el = await card();
    const seen = heard(el);
    el.press();
    expect(seen).toEqual([]);
    el.click();
    el.inspect();
    expect(seen).toEqual([
      { action: { type: "card", cardId: "01008" }, hold: true },
      { action: { type: "card", cardId: "01008" }, hold: true },
    ]);
  });

  it("shows and opens another face of the card when it names one", async () => {
    const el = await card({ cardId: "01001a", face: { kind: "alterEgo" } });
    const seen = heard(el);
    el.inspect();
    expect(seen).toEqual([{ action: { type: "card", cardId: "01001a", face: { kind: "alterEgo" } }, hold: true }]);
    const tile = el.shadowRoot!.querySelector("mc-picture-tile") as HTMLElement & { cardFace?: unknown };
    expect(tile.cardFace).toEqual({ kind: "alterEgo" });
  });

  it("opens the card on Enter with real focus on it (the focus service's ring), once, and the key goes no further", async () => {
    const el = await card();
    const seen = heard(el);
    let reachedWindow = 0;
    const onWindow = (): void => void reachedWindow++;
    window.addEventListener("keydown", onWindow);
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", shiftKey: true, bubbles: true, composed: true }));
    window.removeEventListener("keydown", onWindow);
    expect(seen).toEqual([{ action: { type: "card", cardId: "01008" }, hold: true }]);
    // The plain Enter was this card's alone; the Shift one is not a press and goes on.
    expect(reachedWindow).toBe(1);
  });

  it("keeps its card hover on a picture the render recreated after the card was cleared", async () => {
    const el = await card();
    const model = el.card;
    const seen: string[] = [];
    el.addEventListener("mc-card-hover", (e) => seen.push((e as CustomEvent<{ cardId: string }>).detail.cardId));
    el.card = null;
    await el.updateComplete;
    el.card = model;
    await el.updateComplete;
    el.shadowRoot!.querySelector("mc-picture-tile")!.dispatchEvent(
      Object.assign(new Event("pointerenter"), { pointerType: "mouse" }),
    );
    expect(seen).toEqual(["01008"]);
  });
});
