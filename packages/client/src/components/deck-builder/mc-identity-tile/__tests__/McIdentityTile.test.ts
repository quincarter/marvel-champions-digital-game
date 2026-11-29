// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { HOLD_MS } from "@mc/ui/tap";
import { inner, mount, press, tap } from "../../shared/test-support.js";
import "../mc-identity-tile.js";
import type { McIdentityTile } from "../McIdentityTile.js";
import type { PressDetail } from "@mc/ui";

afterEach(() => document.body.replaceChildren());

const model = { id: "01001a", name: "Spider-Man", picture: { src: "a.png" } };

const heard = (el: HTMLElement): PressDetail[] => {
  const seen: PressDetail[] = [];
  el.addEventListener("mc-pressed", (e) => seen.push((e as CustomEvent<PressDetail>).detail));
  return seen;
};

describe("mc-identity-tile", () => {
  it("is the identity:<id> stop and shows the name over the art", async () => {
    const el = await mount<McIdentityTile>("mc-identity-tile", { model });
    expect(el.dataset.stop).toBe("identity:01001a");
    expect(inner(el, ".bar")!.textContent).toBe("Spider-Man");
    expect(inner(el, "mc-card-art")!.getAttribute("card-id")).toBe("01001a");
  });

  it("picks the hero on a tap and on the route's Enter, and inspects on the route's Inspect", async () => {
    const el = await mount<McIdentityTile>("mc-identity-tile", { model });
    const seen = heard(el);
    tap(el);
    press(el);
    el.inspect();
    expect(seen).toEqual([
      { action: { type: "pick-hero", id: "01001a" }, hold: false },
      { action: { type: "pick-hero", id: "01001a" }, hold: false },
      { action: { type: "hero-inspect", id: "01001a" }, hold: true },
    ]);
  });

  it("drops its stop and actions when the model is cleared, and takes the next hero's when it is set", async () => {
    const el = await mount<McIdentityTile>("mc-identity-tile", { model });
    const seen = heard(el);
    el.model = null;
    await el.updateComplete;
    expect(el.dataset.stop ?? "").toBe("");
    tap(el);
    press(el);
    el.inspect();
    el.click();
    expect(seen).toEqual([]);
    el.model = { id: "01002a", name: "Captain Marvel", picture: { src: "b.png" } };
    await el.updateComplete;
    expect(el.dataset.stop).toBe("identity:01002a");
    press(el);
    expect(seen).toEqual([{ action: { type: "pick-hero", id: "01002a" }, hold: false }]);
  });

  it("raises exactly one Inspect for a hold or a right-click on the picture: the tile's, never also the card's", async () => {
    vi.useFakeTimers();
    const el = await mount<McIdentityTile>("mc-identity-tile", { model });
    const pressed = heard(el);
    const cardInspects: unknown[] = [];
    el.addEventListener("mc-card-inspect", (event) => cardInspects.push((event as CustomEvent).detail));
    const art = inner<HTMLElement>(el, "mc-card-art")!;
    const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0, pointerType: "mouse" };
    art.dispatchEvent(new PointerEvent("pointerdown", at));
    vi.advanceTimersByTime(HOLD_MS + 1);
    art.dispatchEvent(new PointerEvent("pointerup", at));
    art.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true }));
    expect(pressed).toEqual([
      { action: { type: "hero-inspect", id: "01001a" }, hold: true },
      { action: { type: "hero-inspect", id: "01001a" }, hold: true },
    ]);
    expect(cardInspects).toEqual([]);
    vi.useRealTimers();
  });
});
