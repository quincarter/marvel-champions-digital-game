import { afterEach, describe, expect, it, vi } from "vitest";
import { HOLD_MS } from "../../../shared/tap.js";
import "../mc-card-art";

afterEach(() => document.body.replaceChildren());

async function art(cardId: string) {
  const el = document.createElement("mc-card-art");
  el.cardId = cardId;
  el.face = { kind: "hero" };
  el.picture = { src: "a.png", missing: "Spider-Man" };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-card-art", () => {
  it("draws its picture in a tile", async () => {
    const el = await art("01001a");
    const tile = el.shadowRoot!.querySelector("mc-picture-tile")!;
    expect(tile.picture?.src).toBe("a.png");
  });

  it("raises the card hover events for the card and face it stands for", async () => {
    const el = await art("01001a");
    const seen: unknown[] = [];
    document.body.addEventListener("mc-card-hover", (e) => seen.push((e as CustomEvent).detail));
    document.body.addEventListener("mc-card-hover-end", (e) => seen.push((e as CustomEvent).detail));
    el.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    el.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    expect(seen).toHaveLength(2);
    expect(seen[0]).toMatchObject({ cardId: "01001a", face: { kind: "hero" } });
    expect(seen[1]).toEqual({ cardId: "01001a" });
  });

  it("raises nothing without a card", async () => {
    const el = await art("");
    const seen: unknown[] = [];
    document.body.addEventListener("mc-card-hover", (e) => seen.push(e));
    el.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    expect(seen).toHaveLength(0);
  });

  it("swaps the hover when the cell is reused for another card or face under a resting mouse", async () => {
    const el = await art("01001a");
    const seen: string[] = [];
    document.body.addEventListener("mc-card-hover", (e) => seen.push(`hover:${(e as CustomEvent).detail.cardId}`));
    document.body.addEventListener("mc-card-hover-end", (e) => seen.push(`end:${(e as CustomEvent).detail.cardId}`));
    el.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    el.cardId = "01002a";
    await el.updateComplete;
    expect(seen).toEqual(["hover:01001a", "end:01001a", "hover:01002a"]);
    el.face = { kind: "other" };
    await el.updateComplete;
    expect(seen.slice(3)).toEqual(["end:01002a", "hover:01002a"]);
    el.cardId = "";
    await el.updateComplete;
    expect(seen.at(-1)).toBe("end:01002a");
  });

  it("starts watching when the card id arrives after the first render", async () => {
    const el = await art("");
    const seen: unknown[] = [];
    document.body.addEventListener("mc-card-hover", (e) => seen.push((e as CustomEvent).detail.cardId));
    el.cardId = "01003a";
    await el.updateComplete;
    el.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    expect(seen).toEqual(["01003a"]);
  });

  it("with hover-only raises the hover but no Inspect for a hold or a right-click", async () => {
    vi.useFakeTimers();
    const el = await art("01001a");
    el.hoverOnly = true;
    await el.updateComplete;
    const seen: string[] = [];
    for (const name of ["mc-card-hover", "mc-card-inspect"]) {
      document.body.addEventListener(name, () => seen.push(name));
    }
    const at = { bubbles: true, clientX: 5, clientY: 5, pointerId: 1, button: 0, pointerType: "mouse" };
    el.dispatchEvent(new PointerEvent("pointerenter", at));
    el.dispatchEvent(new PointerEvent("pointerdown", at));
    vi.advanceTimersByTime(HOLD_MS + 1);
    el.dispatchEvent(new PointerEvent("pointerup", at));
    el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(seen).toEqual(["mc-card-hover"]);
    // Off again: the same gestures inspect.
    el.hoverOnly = false;
    await el.updateComplete;
    el.dispatchEvent(new PointerEvent("pointerdown", at));
    vi.advanceTimersByTime(HOLD_MS + 1);
    el.dispatchEvent(new PointerEvent("pointerup", at));
    expect(seen).toEqual(["mc-card-hover", "mc-card-inspect"]);
    vi.useRealTimers();
  });
});
