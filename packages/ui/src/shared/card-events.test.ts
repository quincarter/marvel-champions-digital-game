import { afterEach, describe, expect, it, vi } from "vitest";
import { watchCard, type CardHoverDetail } from "./card-events.js";

afterEach(() => document.body.replaceChildren());

const pointer = (type: string, pointerType: string): Event => Object.assign(new Event(type), { pointerType });

describe("watchCard", () => {
  it("raises mc-card-hover with the card and the picture's box when a mouse enters, and -end when it leaves", () => {
    const el = document.createElement("div");
    document.body.append(el);
    const seen: string[] = [];
    document.body.addEventListener("mc-card-hover", (e) => seen.push(`hover:${(e.detail as CardHoverDetail).cardId}`));
    document.body.addEventListener("mc-card-hover-end", (e) => seen.push(`end:${e.detail.cardId}`));
    watchCard(el, () => ({ cardId: "01094" }));
    el.dispatchEvent(pointer("pointerenter", "mouse"));
    el.dispatchEvent(pointer("pointerleave", "mouse"));
    expect(seen).toEqual(["hover:01094", "end:01094"]);
  });

  it("raises no hover for a finger or pen, and nothing while no card is shown", () => {
    const el = document.createElement("div");
    document.body.append(el);
    const hover = vi.fn();
    document.body.addEventListener("mc-card-hover", hover);
    let card: { cardId: string } | null = { cardId: "01094" };
    watchCard(el, () => card);
    el.dispatchEvent(pointer("pointerenter", "touch"));
    card = null;
    el.dispatchEvent(pointer("pointerenter", "mouse"));
    expect(hover).not.toHaveBeenCalled();
  });

  it("stops listening when undone", () => {
    const el = document.createElement("div");
    document.body.append(el);
    const hover = vi.fn();
    document.body.addEventListener("mc-card-hover", hover);
    const undo = watchCard(el, () => ({ cardId: "x" }));
    undo();
    el.dispatchEvent(pointer("pointerenter", "mouse"));
    expect(hover).not.toHaveBeenCalled();
  });

  it("ends the hover it raised even when the picture was recycled for another card before the mouse left", () => {
    const el = document.createElement("div");
    document.body.append(el);
    const seen: string[] = [];
    document.body.addEventListener("mc-card-hover-end", (e) => seen.push(`end:${e.detail.cardId}`));
    let card = { cardId: "A" };
    watchCard(el, () => card);
    el.dispatchEvent(pointer("pointerenter", "mouse"));
    card = { cardId: "B" };
    el.dispatchEvent(pointer("pointerleave", "mouse"));
    expect(seen).toEqual(["end:A"]);
  });

  it("ends the hover when it is undone while the mouse is still over it", () => {
    const el = document.createElement("div");
    document.body.append(el);
    const seen: string[] = [];
    document.body.addEventListener("mc-card-hover-end", (e) => seen.push(`end:${e.detail.cardId}`));
    const undo = watchCard(el, () => ({ cardId: "A" }));
    el.dispatchEvent(pointer("pointerenter", "mouse"));
    undo();
    expect(seen).toEqual(["end:A"]);
  });

  it("refresh ends A and starts B when the card changed under a still mouse", () => {
    const el = document.createElement("div");
    document.body.append(el);
    const seen: string[] = [];
    document.body.addEventListener("mc-card-hover", (e) => seen.push(`hover:${(e.detail as CardHoverDetail).cardId}`));
    document.body.addEventListener("mc-card-hover-end", (e) => seen.push(`end:${e.detail.cardId}`));
    let card = { cardId: "A" };
    const watch = watchCard(el, () => card);
    el.dispatchEvent(pointer("pointerenter", "mouse"));
    watch.refresh();
    card = { cardId: "B" };
    watch.refresh();
    expect(seen).toEqual(["hover:A", "end:A", "hover:B"]);
  });

  describe("under a stationary pointer", () => {
    const track = () => {
      const seen: string[] = [];
      document.body.addEventListener("mc-card-hover", (e) =>
        seen.push(`hover:${(e.detail as CardHoverDetail).cardId}`),
      );
      document.body.addEventListener("mc-card-hover-end", (e) => seen.push(`end:${e.detail.cardId}`));
      return seen;
    };

    it("announces the card again when it goes A, then null, then B with the mouse still over the picture", () => {
      const el = document.createElement("div");
      document.body.append(el);
      const seen = track();
      let card: { cardId: string } | null = { cardId: "A" };
      const watch = watchCard(el, () => card);
      el.dispatchEvent(pointer("pointerenter", "mouse"));
      card = null;
      watch.refresh();
      card = { cardId: "B" };
      watch.refresh();
      expect(seen).toEqual(["hover:A", "end:A", "hover:B"]);
      expect(watch.over).toBe(true);
    });

    it("does not end and start again for an equal face built afresh by each redraw", () => {
      const el = document.createElement("div");
      document.body.append(el);
      const seen = track();
      const watch = watchCard(el, () => ({ cardId: "A", face: { kind: "hero", side: "A" } }));
      el.dispatchEvent(pointer("pointerenter", "mouse"));
      watch.refresh();
      watch.refresh();
      expect(seen).toEqual(["hover:A"]);
    });

    it("inspects nothing when the card under a held press changed before the hold fired", () => {
      vi.useFakeTimers();
      try {
        const el = document.createElement("div");
        document.body.append(el);
        const inspected: string[] = [];
        document.body.addEventListener("mc-card-inspect", (e) => inspected.push((e as CustomEvent).detail.cardId));
        let card = { cardId: "A" };
        const watch = watchCard(el, () => card);
        // A press is a fresh event each time (the activation path claims an event once).
        const down = () =>
          Object.assign(new Event("pointerdown", { bubbles: true }), {
            pointerId: 1,
            button: 0,
            clientX: 5,
            clientY: 5,
            pointerType: "touch",
          });
        el.dispatchEvent(down());
        // The cell is reused for another card with no pointer movement.
        card = { cardId: "B" };
        watch.refresh();
        vi.advanceTimersByTime(600);
        expect(inspected).toEqual([]);
        // The same press on a card that stays does inspect.
        el.dispatchEvent(
          Object.assign(new Event("pointerup", { bubbles: true }), { pointerId: 1, button: 0, clientX: 5, clientY: 5 }),
        );
        el.dispatchEvent(down());
        vi.advanceTimersByTime(600);
        expect(inspected).toEqual(["B"]);
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
