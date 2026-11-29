// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { PressEvent } from "@mc/ui";
import { briefingEvents, find, mount, press } from "../../test-support.js";
import "../mc-briefing-card-thumb.js";
import "../../mc-briefing-inspect-chip/mc-briefing-inspect-chip.js";

afterEach(() => document.body.replaceChildren());

describe("mc-briefing-card-thumb", () => {
  it("a press and a hold both open the card in Inspect, as the same action", async () => {
    const el = await mount("mc-briefing-card-thumb", {
      stop: "call-inspect:0",
      card: { cardId: "01001", name: "Desperate Measures" },
      picture: { src: null, missing: "No scan" },
    });
    const seen: PressEvent["detail"][] = [];
    el.addEventListener("mc-pressed", (event) => seen.push((event as PressEvent).detail));
    press(el);
    (el as unknown as { inspect(): void }).inspect();
    expect(seen.map((s) => s.hold)).toEqual([false, true]);
    expect(seen[0]!.action).toEqual({ type: "inspect", cardId: "01001", name: "Desperate Measures" });
    expect(el.getAttribute("data-stop")).toBe("call-inspect:0");
  });

  it("with no card it is the plain frame and presses nothing", async () => {
    const el = await mount("mc-briefing-card-thumb", { picture: { src: null, missing: "No scan" } });
    const seen = briefingEvents(el);
    const pressed: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => pressed.push(event));
    press(el);
    expect(pressed).toEqual([]);
    expect(seen).toEqual([]);
  });

  it("draws the magnifier badge only when asked", async () => {
    const plain = await mount("mc-briefing-card-thumb", { card: { cardId: "1", name: "A" } });
    expect(find(plain, ".badge")).toBeNull();
    const badged = await mount("mc-briefing-card-thumb", { card: { cardId: "1", name: "A" }, badge: true });
    expect(find(badged, ".badge")).not.toBeNull();
  });

  it("names the card under a resting mouse again when the cell is reused for another card", async () => {
    const el = await mount<HTMLElement & { card: { cardId: string; name: string } }>("mc-briefing-card-thumb", {
      card: { cardId: "A", name: "A" },
      picture: { src: null },
    });
    const art = find(el, "mc-card-art")!;
    const seen: string[] = [];
    el.addEventListener("mc-card-hover", (event) => seen.push(`hover:${(event as CustomEvent).detail.cardId}`));
    el.addEventListener("mc-card-hover-end", (event) => seen.push(`end:${(event as CustomEvent).detail.cardId}`));
    const enter = (target: Element): void => {
      const event = new Event("pointerenter") as Event & { pointerType?: string };
      event.pointerType = "mouse";
      target.dispatchEvent(event);
    };
    enter(art);
    el.card = { cardId: "B", name: "B" };
    await (el as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    await (art as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    expect(seen).toEqual(["hover:A", "end:A", "hover:B"]);
  });

  it("a thumb and an inspect chip raise the same tap and hold for the same card", async () => {
    const card = { cardId: "01001", name: "Desperate Measures", choice: { optionId: "x", label: "Take" } };
    const thumb = await mount("mc-briefing-card-thumb", { card, picture: { src: null } });
    const chip = await mount("mc-briefing-inspect-chip", { card, label: "Inspect" });
    const heard = (el: HTMLElement): PressEvent["detail"][] => {
      const seen: PressEvent["detail"][] = [];
      el.addEventListener("mc-pressed", (event) => seen.push((event as PressEvent).detail));
      return seen;
    };
    const a = heard(thumb);
    const b = heard(chip);
    for (const el of [thumb, chip]) {
      press(el);
      (el as unknown as { inspect(): void }).inspect();
    }
    expect(a).toEqual(b);
    expect(a.map((d) => d.hold)).toEqual([false, true]);
  });
});
