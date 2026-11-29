// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "../mc-dialog";

afterEach(() => document.body.replaceChildren());

const settle = async (el: HTMLElement & { updateComplete: Promise<boolean> }): Promise<void> => {
  await el.updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 0));
  await el.updateComplete;
};

describe("mc-dialog updates", () => {
  it("renders once on mount when a host refuses the grab handle (the answer is read before the first render)", async () => {
    const el = document.createElement("mc-dialog");
    el.addEventListener("mc-dialog-grab", (event) => event.preventDefault());
    const updated = vi.spyOn(el as unknown as { updated: () => void }, "updated");
    el.heading = "Leave?";
    document.body.append(el);
    await settle(el);
    expect(updated).toHaveBeenCalledTimes(1);
    expect(el.shadowRoot!.querySelector(".grab")).toBeNull();
  });

  it("renders once on mount with the handle offered, and once per property change", async () => {
    const el = document.createElement("mc-dialog");
    const updated = vi.spyOn(el as unknown as { updated: () => void }, "updated");
    el.heading = "Search help";
    document.body.append(el);
    await settle(el);
    expect(updated).toHaveBeenCalledTimes(1);
    expect(el.shadowRoot!.querySelector(".grab")).not.toBeNull();

    el.heading = "Rules";
    await settle(el);
    expect(updated).toHaveBeenCalledTimes(2);
    el.locked = true;
    await settle(el);
    expect(updated).toHaveBeenCalledTimes(3);
  });
});
