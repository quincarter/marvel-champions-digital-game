// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "../mc-log-line";

afterEach(() => document.body.replaceChildren());

const settle = async (el: HTMLElement & { updateComplete: Promise<boolean> }): Promise<void> => {
  await el.updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 0));
  await el.updateComplete;
};

describe("mc-log-line updates", () => {
  it("renders once on mount and once per property change, and never reflects an empty data-stop", async () => {
    const el = document.createElement("mc-log-line");
    const updated = vi.spyOn(el as unknown as { updated: () => void }, "updated");
    el.tag = "R1.1";
    el.text = "Round begins";
    document.body.append(el);
    await settle(el);
    expect(updated).toHaveBeenCalledTimes(1);
    expect(el.stop).toBeNull();
    expect(el.hasAttribute("data-stop")).toBe(false);

    el.text = "Round ends";
    await settle(el);
    expect(updated).toHaveBeenCalledTimes(2);

    el.stop = "moment:l7";
    el.action = { type: "moment", id: "l7" };
    await settle(el);
    expect(updated).toHaveBeenCalledTimes(3);
    expect(el.getAttribute("data-stop")).toBe("moment:l7");

    // Losing the action clears the stop in the same update: no attribute is left behind and no second render follows.
    el.action = null;
    await settle(el);
    expect(updated).toHaveBeenCalledTimes(4);
    expect(el.stop).toBeNull();
    expect(el.hasAttribute("data-stop")).toBe(false);
  });
});
