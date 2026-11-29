// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-online-host.js";
import type { McOnlineHost } from "../McOnlineHost.js";

afterEach(() => document.body.replaceChildren());

async function mount(props: Partial<McOnlineHost> = {}): Promise<McOnlineHost> {
  const el = document.createElement("mc-online-host");
  Object.assign(el, { detail: "Set up a table.", label: "Host a room" }, props);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const chip = (el: HTMLElement) => el.shadowRoot!.querySelector<HTMLElement>("mc-chip")!;

describe("mc-online-host", () => {
  it("says what hosting does and names the button as the host stop", async () => {
    const el = await mount();
    expect(el.shadowRoot!.querySelector("p")!.textContent).toBe("Set up a table.");
    expect((chip(el) as unknown as { stop: string }).stop).toBe("host");
    expect((chip(el) as unknown as { label: string }).label).toBe("Host a room");
  });

  it("raises the host event for a press, and nothing while a room is opening", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-online", (event) => heard((event as CustomEvent).detail));
    chip(el).click();
    expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "host" });
    const busy = await mount({ disabled: true, label: "Connecting…" });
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
    // The scene sets the section busy; the chip has not rendered its disabled state yet.
    el.disabled = true;
    expect((chip(el) as unknown as { disabled: boolean }).disabled).toBe(false);
    chip(el).click();
    expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "host" });
  });
});
