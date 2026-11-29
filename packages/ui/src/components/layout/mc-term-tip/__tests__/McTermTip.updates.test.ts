// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "../mc-term-tip";

afterEach(() => document.body.replaceChildren());

const settle = async (el: HTMLElement & { updateComplete: Promise<boolean> }): Promise<void> => {
  await el.updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 20));
  await el.updateComplete;
};

describe("mc-term-tip updates", () => {
  it("renders once on mount and once per property change: the placement goes to the plate style, not to state", async () => {
    const anchor = document.createElement("span");
    document.body.append(anchor);
    const el = document.createElement("mc-term-tip");
    const updated = vi.spyOn(el as unknown as { updated: () => void }, "updated");
    el.heading = "Threat";
    el.body = "Pressure toward the scheme.";
    el.anchor = anchor;
    document.body.append(el);
    await settle(el);
    expect(updated).toHaveBeenCalledTimes(1);
    expect(el.place).not.toBeNull();
    const plate = el.shadowRoot!.querySelector<HTMLElement>(".plate")!;
    expect(plate.style.visibility).toBe("");

    el.heading = "Scheme";
    await settle(el);
    expect(updated).toHaveBeenCalledTimes(2);
    expect(plate.style.visibility).toBe("");
  });
});
