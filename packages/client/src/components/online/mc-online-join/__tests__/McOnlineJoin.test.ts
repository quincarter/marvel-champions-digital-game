// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-online-join.js";
import type { McOnlineJoin } from "../McOnlineJoin.js";

afterEach(() => document.body.replaceChildren());

async function mount(props: Partial<McOnlineJoin> = {}): Promise<McOnlineJoin> {
  const el = document.createElement("mc-online-join");
  Object.assign(el, { detail: "Type the code.", placeholder: "Room code", goLabel: "Join" }, props);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const field = (el: HTMLElement) => el.shadowRoot!.querySelector<HTMLElement>("mc-text-field")!;
const chip = (el: HTMLElement) => el.shadowRoot!.querySelector<HTMLElement>("mc-chip")!;
const inputOf = (el: HTMLElement) => field(el).shadowRoot!.querySelector("input")!;

function heard(el: HTMLElement) {
  const seen: unknown[] = [];
  el.addEventListener("mc-online", (event) => seen.push((event as CustomEvent).detail));
  return seen;
}

describe("mc-online-join", () => {
  it("names the field and the button as the code and join stops", async () => {
    const el = await mount();
    expect(field(el).dataset.stop).toBe("code");
    expect((chip(el) as unknown as { stop: string }).stop).toBe("join");
  });

  it("says what was typed, once, without the field's own event going on", async () => {
    const el = await mount();
    const seen = heard(el);
    const outer = vi.fn();
    document.body.addEventListener("mc-input", outer);
    await (field(el) as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    inputOf(el).value = "abc123";
    inputOf(el).dispatchEvent(new Event("input"));
    expect(seen).toEqual([{ type: "code", text: "abc123" }]);
    expect(outer).not.toHaveBeenCalled();
  });

  it("joins on Enter in the field and on a press of Join, and not while a room is opening", async () => {
    const el = await mount();
    const seen = heard(el);
    await (field(el) as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    inputOf(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    chip(el).click();
    expect(seen).toEqual([{ type: "join" }, { type: "join" }]);
    const busy = await mount({ disabled: true });
    const none = heard(busy);
    await (field(busy) as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    inputOf(busy).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    chip(busy).click();
    expect(none).toEqual([]);
  });

  it("keeps the code as it was while a room is opening: typing or pasting is refused and put back", async () => {
    const el = await mount({ disabled: true, value: "ABC123" });
    const seen = heard(el);
    await (field(el) as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    expect(inputOf(el).disabled).toBe(true);
    inputOf(el).value = "ZZZZZZ";
    inputOf(el).dispatchEvent(new Event("input"));
    expect(seen).toEqual([]);
    expect(inputOf(el).value).toBe("ABC123");
    expect(el.field).toBe(field(el));
  });

  it("refuses a press of Join and Enter the moment the section is disabled, before either child has redrawn", async () => {
    const el = await mount();
    const seen = heard(el);
    await (field(el) as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    el.disabled = true;
    // Lit has not flushed: the chip still shows the enabled state.
    expect((chip(el) as unknown as { disabled: boolean }).disabled).toBe(false);
    chip(el).click();
    inputOf(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(seen).toEqual([]);
    expect(el.join()).toBe(false);
  });
});
