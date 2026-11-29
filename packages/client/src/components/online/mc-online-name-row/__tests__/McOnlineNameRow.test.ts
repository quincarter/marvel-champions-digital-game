// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-online-name-row.js";
import type { McOnlineNameRow } from "../McOnlineNameRow.js";

afterEach(() => document.body.replaceChildren());

async function mount(props: Partial<McOnlineNameRow> = {}): Promise<McOnlineNameRow> {
  const el = document.createElement("mc-online-name-row");
  Object.assign(el, { label: "Playing as Gareth", changeLabel: "Change name" }, props);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const chip = (el: HTMLElement) => el.shadowRoot!.querySelector<HTMLElement & { disabled: boolean }>("mc-chip")!;

describe("mc-online-name-row", () => {
  it("says the line and offers the name stop", async () => {
    const el = await mount();
    expect(el.shadowRoot!.querySelector(".who")!.textContent).toBe("Playing as Gareth");
    await (chip(el) as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    expect(chip(el).dataset.stop).toBe("name");
  });

  it("raises the screen's name event once for a press", async () => {
    const el = await mount();
    const heard = vi.fn();
    const outer = vi.fn();
    document.body.addEventListener("mc-pressed", outer);
    el.addEventListener("mc-online", (event) => heard((event as CustomEvent).detail));
    chip(el).click();
    expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "name" });
    expect(outer).not.toHaveBeenCalled();
  });

  it("is inert while a room is opening", async () => {
    const el = await mount({ disabled: true });
    const heard = vi.fn();
    el.addEventListener("mc-online", heard);
    chip(el).click();
    expect(heard).not.toHaveBeenCalled();
  });
});
