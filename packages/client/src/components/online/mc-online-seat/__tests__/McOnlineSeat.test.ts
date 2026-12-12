// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-online-seat.js";
import type { McOnlineSeat } from "../McOnlineSeat.js";

afterEach(() => document.body.replaceChildren());

async function mount(props: Partial<McOnlineSeat> = {}): Promise<McOnlineSeat> {
  const el = document.createElement("mc-online-seat");
  Object.assign(
    el,
    { heading: "You have a seat in room ABC123", detail: "Carry on here.", label: "Continue here", target: "ABC123" },
    props,
  );
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const chip = (el: HTMLElement) => el.shadowRoot!.querySelector<HTMLElement>("mc-chip")!;

describe("mc-online-seat", () => {
  it("shows the title and detail and names the button as the continue stop", async () => {
    const el = await mount();
    expect(el.shadowRoot!.querySelector("h2")!.textContent).toBe("You have a seat in room ABC123");
    expect(el.shadowRoot!.querySelector("p")!.textContent).toBe("Carry on here.");
    expect((chip(el) as unknown as { stop: string }).stop).toBe("continue");
    expect((chip(el) as unknown as { label: string }).label).toBe("Continue here");
  });

  it("raises the continue event with the room, and nothing while a room is opening", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-online", (event) => heard((event as CustomEvent).detail));
    chip(el).click();
    expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "continue", target: "ABC123" });
    const busy = await mount({ disabled: true });
    const none = vi.fn();
    busy.addEventListener("mc-online", none);
    chip(busy).click();
    expect(none).not.toHaveBeenCalled();
  });

  it("refuses a second press in the busy transition, before the chip has redrawn", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-online", (event) => heard((event as CustomEvent).detail));
    chip(el).click();
    el.disabled = true;
    chip(el).click();
    expect(heard).toHaveBeenCalledOnce();
  });
});
