import { afterEach, describe, expect, it } from "vitest";
import "../mc-tip-chip.js";
import type { McTipChip } from "../McTipChip.js";
import { stop, tap } from "../../../shared/test-tap.js";

afterEach(() => document.body.replaceChildren());

async function mount(set: Partial<McTipChip> = {}): Promise<McTipChip> {
  const chip = document.createElement("mc-tip-chip") as McTipChip;
  Object.assign(chip, {
    label: "Justice",
    value: "aspect:justice",
    stop: "hero-chip:aspect:justice",
    infoLabel: "About Justice",
    infoStop: "hero-chip-info:justice",
    ...set,
  });
  document.body.append(chip);
  await chip.updateComplete;
  await (chip.shadowRoot!.querySelector("mc-filter-chip") as HTMLElement & { updateComplete: Promise<unknown> })
    .updateComplete;
  return chip;
}

function record(chip: McTipChip): string[] {
  const seen: string[] = [];
  chip.addEventListener("mc-activate", (e) => seen.push(`activate:${(e as CustomEvent<{ key: string }>).detail.key}`));
  chip.addEventListener("mc-info", (e) => seen.push(`info:${(e as CustomEvent<{ key: string }>).detail.key}`));
  return seen;
}

describe("mc-tip-chip", () => {
  it("marks the body and the i segment as focus stops", async () => {
    const chip = await mount();
    expect(stop(chip, "hero-chip:aspect:justice").tagName).toBe("MC-FILTER-CHIP");
    expect(stop(chip, "hero-chip-info:justice").tagName).toBe("MC-BUTTON");
  });

  it("has no i segment (and no info stop) without an info label", async () => {
    const chip = await mount({ infoLabel: "" });
    expect(chip.infoElement).toBeNull();
    expect(() => stop(chip, "hero-chip-info:justice")).toThrow();
  });

  it("filters on a tap of the body and opens the tip on a tap of the i, never both", async () => {
    const chip = await mount();
    const seen = record(chip);
    const body = chip.shadowRoot!.querySelector("mc-filter-chip")!.shadowRoot!.querySelector("mc-button")!;
    tap(body);
    expect(seen).toEqual(["activate:aspect:justice"]);
    tap(chip.infoElement!);
    expect(seen).toEqual(["activate:aspect:justice", "info:aspect:justice"]);
  });

  it("presses from a keyboard click on either stop", async () => {
    const chip = await mount();
    const seen = record(chip);
    stop(chip, "hero-chip:aspect:justice").click();
    stop(chip, "hero-chip-info:justice").click();
    expect(seen).toEqual(["activate:aspect:justice", "info:aspect:justice"]);
  });

  it("does not filter from a keyboard click while disabled", async () => {
    const chip = await mount({ disabled: true, reason: "Nothing here" });
    const seen = record(chip);
    stop(chip, "hero-chip:aspect:justice").click();
    expect(seen).toEqual([]);
  });

  it("says chosen with a check and the count when it is not chosen, so colour is never the only cue", async () => {
    const off = await mount({ count: 3 });
    const label = (chip: McTipChip): string =>
      (chip.shadowRoot!.querySelector("mc-filter-chip") as unknown as { text: string }).text;
    expect(label(off)).toBe("Justice 3");
    const on = await mount({ selected: true, count: 3 });
    expect(label(on)).toBe("✓ Justice");
  });

  it("says a mouse entering and leaving the i, and nothing for a touch, even after the chip is re-attached", async () => {
    const chip = await mount();
    const seen: unknown[] = [];
    chip.addEventListener("mc-info-hover", (e) => seen.push((e as CustomEvent).detail));
    const move = (type: string, pointerType: string) => {
      const event = new Event(type);
      Object.assign(event, { pointerType });
      chip.infoElement!.dispatchEvent(event);
    };
    move("pointerenter", "mouse");
    move("pointerleave", "mouse");
    move("pointerenter", "touch");
    expect(seen).toEqual([
      { key: "aspect:justice", over: true },
      { key: "aspect:justice", over: false },
    ]);
    const parent = chip.parentElement!;
    chip.remove();
    parent.append(chip);
    await chip.updateComplete;
    seen.length = 0;
    move("pointerenter", "mouse");
    expect(seen).toEqual([{ key: "aspect:justice", over: true }]);
  });

  it("does not call a mouse that has not moved off the i a leave (the tip's plate covering it)", async () => {
    const chip = await mount();
    const info = chip.infoElement!;
    info.getBoundingClientRect = () => ({ left: 10, top: 10, right: 50, bottom: 50 }) as DOMRect;
    const seen: boolean[] = [];
    chip.addEventListener("mc-info-hover", (e) => seen.push((e as CustomEvent).detail.over));
    const leave = (clientX: number, clientY: number) =>
      info.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse", clientX, clientY }));
    leave(30, 30);
    expect(seen).toEqual([]);
    leave(60, 30);
    expect(seen).toEqual([false]);
  });

  it("shows the i as chosen while its tip is open", async () => {
    const chip = await mount({ infoOpen: true });
    expect(chip.infoElement!.hasAttribute("selected")).toBe(true);
  });
});
