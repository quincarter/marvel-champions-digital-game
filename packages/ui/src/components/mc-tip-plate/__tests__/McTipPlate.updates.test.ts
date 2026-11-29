// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "../mc-tip-plate.js";

afterEach(() => document.body.replaceChildren());

const settle = async (el: HTMLElement & { updateComplete: Promise<boolean> }): Promise<void> => {
  await el.updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 20));
  await el.updateComplete;
};

describe("mc-tip-plate updates", () => {
  it("renders once on mount and once per property change: the placement goes to the plate style, not to state", async () => {
    const anchor = document.createElement("button");
    document.body.append(anchor);
    const el = document.createElement("mc-tip-plate");
    const updated = vi.spyOn(el as unknown as { updated: () => void }, "updated");
    el.heading = "Justice";
    el.tagline = "Thwarting";
    el.body = "A tip.";
    el.anchor = anchor;
    document.body.append(el);
    await settle(el);
    expect(updated).toHaveBeenCalledTimes(1);
    expect(el.placement).not.toBeNull();
    const plate = el.shadowRoot!.querySelector<HTMLElement>(".plate")!;
    expect(plate.style.visibility).toBe("");
    expect(plate.style.left).not.toBe("");

    el.heading = "Aggression";
    await settle(el);
    expect(updated).toHaveBeenCalledTimes(2);
    // A re-render keeps the placed style.
    expect(plate.style.visibility).toBe("");
  });
});
