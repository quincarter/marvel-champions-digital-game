// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import "../mc-chat-compose.js";
import { acceptSend } from "../../room-chat.types.js";
import type { McChatCompose } from "../McChatCompose.js";
import type { RoomChatEvent } from "../mc-chat-compose.types.js";

afterEach(() => document.body.replaceChildren());

async function mount(over: Partial<McChatCompose> = {}): Promise<McChatCompose> {
  const el = document.createElement("mc-chat-compose") as McChatCompose;
  Object.assign(el, { placeholder: "Say something", sendLabel: "Send", ...over });
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const seen = (el: McChatCompose): RoomChatEvent[] => {
  const out: RoomChatEvent[] = [];
  el.addEventListener("mc-room-chat", (event) => out.push((event as CustomEvent<RoomChatEvent>).detail));
  return out;
};

describe("mc-chat-compose", () => {
  it("names its two stops and hands the draft to the field", async () => {
    const el = await mount({ value: "hello" });
    const stops = [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]")].map((p) => p.dataset.stop);
    expect(stops).toEqual(["chat-field", "chat-send"]);
    expect((el.shadowRoot!.querySelector("mc-text-field") as unknown as { value: string }).value).toBe("hello");
  });

  it("sends from Send (a keyboard click on its stop) as a button press", async () => {
    const el = await mount();
    const events = seen(el);
    el.shadowRoot!.querySelector<HTMLElement>('[data-stop="chat-send"]')!.click();
    expect(events).toEqual([{ type: "send", via: "button", text: "" }]);
  });

  const input = (el: McChatCompose): HTMLInputElement =>
    el.shadowRoot!.querySelector("mc-text-field")!.shadowRoot!.querySelector("input")!;
  const enter = (el: McChatCompose, init: KeyboardEventInit = {}): void => {
    input(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true, ...init }));
  };

  it("sends on a real Enter in the input, once per press (repeated Enter sends each time)", async () => {
    const el = await mount();
    const events = seen(el);
    enter(el);
    enter(el);
    expect(events).toEqual([
      { type: "send", via: "enter", text: "" },
      { type: "send", via: "enter", text: "" },
    ]);
  });

  it("does not send on the Enter that ends an IME composition", async () => {
    const el = await mount();
    const events = seen(el);
    enter(el, { isComposing: true });
    expect(events).toEqual([]);
  });

  it("sends nothing from Enter or from Send while it is disabled", async () => {
    const el = await mount({ disabled: true });
    const events = seen(el);
    enter(el);
    el.shadowRoot!.querySelector<HTMLElement>('[data-stop="chat-send"]')!.click();
    expect(events).toEqual([]);
  });

  it("refuses Send and Enter the moment disabled is set, before the child has redrawn", async () => {
    const el = await mount();
    const events = seen(el);
    const button = el.shadowRoot!.querySelector<HTMLElement & { disabled: boolean }>('[data-stop="chat-send"]')!;
    el.disabled = true;
    // No await: the child button is still enabled for this turn.
    expect(button.disabled).toBe(false);
    button.click();
    enter(el);
    expect(el.send("button")).toBe(false);
    expect(events).toEqual([]);
    el.disabled = false;
    expect(el.send("button")).toBe(true);
    expect(events).toEqual([{ type: "send", via: "button", text: "" }]);
  });

  it("refuses an edit past max (280 by default): it is put back to the draft and never reported", async () => {
    const el = await mount({ value: "kept" });
    const typed: string[] = [];
    el.addEventListener("mc-input", (event) => typed.push((event as CustomEvent<{ value: string }>).detail.value));
    expect(el.max).toBe(280);
    const field = input(el);
    field.value = "x".repeat(281);
    field.dispatchEvent(new Event("input"));
    expect(typed).toEqual([]);
    expect(field.value).toBe("kept");
    field.value = "x".repeat(280);
    field.dispatchEvent(new Event("input"));
    expect(typed).toEqual(["x".repeat(280)]);
  });

  it("takes any length when max is 0", async () => {
    const el = await mount({ max: 0 });
    const typed: string[] = [];
    el.addEventListener("mc-input", (event) => typed.push((event as CustomEvent<{ value: string }>).detail.value));
    input(el).value = "x".repeat(400);
    input(el).dispatchEvent(new Event("input"));
    expect(typed).toHaveLength(1);
  });

  it("puts an over-limit edit back to the last accepted text with no parent redraw, and Enter sends what shows", async () => {
    const el = await mount({ value: "" });
    const typed: string[] = [];
    el.addEventListener("mc-input", (event) => typed.push((event as CustomEvent<{ value: string }>).detail.value));
    const events = seen(el);
    const field = input(el);
    field.value = "x".repeat(280);
    field.dispatchEvent(new Event("input"));
    // The parent keeps its draft without redrawing: `value` is still "", yet 281 goes back to the 280 accepted.
    field.value = "x".repeat(281);
    field.dispatchEvent(new Event("input"));
    expect(field.value).toBe("x".repeat(280));
    expect(typed).toEqual(["x".repeat(280)]);
    enter(el);
    expect(events).toEqual([{ type: "send", via: "enter", text: "x".repeat(280) }]);
    // An explicit reset from the parent is the new accepted text.
    el.value = "again";
    await el.updateComplete;
    field.value = "y".repeat(300);
    field.dispatchEvent(new Event("input"));
    expect(field.value).toBe("again");
  });

  it("sends two lines in a row with no parent redraw: each is exactly what showed, and the field is empty after each", async () => {
    const el = await mount({ value: "" });
    const events = seen(el);
    el.addEventListener("mc-room-chat", (event) => acceptSend(event));
    const field = input(el);
    for (const text of ["first", "second"]) {
      field.value = text;
      field.dispatchEvent(new Event("input"));
      enter(el);
      expect(field.value).toBe("");
    }
    // A press of Send after typing clears too, and an empty draft sends nothing to clear.
    field.value = "third";
    field.dispatchEvent(new Event("input"));
    el.shadowRoot!.querySelector<HTMLElement>('[data-stop="chat-send"]')!.click();
    expect(field.value).toBe("");
    expect(events.map((e) => e.text)).toEqual(["first", "second", "third"]);
    expect(el.draft).toBe("");
  });

  it("clear() empties the field and the held draft at once", async () => {
    const el = await mount({ value: "kept" });
    el.clear();
    expect(input(el).value).toBe("");
    expect(el.draft).toBe("");
  });

  it("keeps the draft when the consumer turns a send away, and clears it exactly once when a retry is accepted", async () => {
    const el = await mount({ value: "" });
    const events = seen(el);
    let accept = false;
    el.addEventListener("mc-room-chat", (event) => {
      if (accept) acceptSend(event);
    });
    const field = input(el);
    field.value = "hello";
    field.dispatchEvent(new Event("input"));
    // A gate or a guard refused it: nothing was said, so nothing is cleared.
    enter(el);
    expect(field.value).toBe("hello");
    expect(el.draft).toBe("hello");
    // (an accept that does arrive later is for the ask still pending: it clears that line)
    el.accepted();
    expect(field.value).toBe("");
    field.value = "hello";
    field.dispatchEvent(new Event("input"));
    accept = true;
    enter(el);
    expect(field.value).toBe("");
    el.accepted();
    expect(events.map((e) => e.text)).toEqual(["hello", "hello"]);
    field.value = "next";
    field.dispatchEvent(new Event("input"));
    el.accepted();
    expect(field.value, "an accept with no send pending clears nothing").toBe("next");
  });

  it("does not clear a draft that was edited after the send was asked", async () => {
    const el = await mount({ value: "" });
    const field = input(el);
    field.value = "one";
    field.dispatchEvent(new Event("input"));
    enter(el);
    field.value = "one more";
    field.dispatchEvent(new Event("input"));
    el.accepted();
    expect(el.draft).toBe("one more");
  });
});
