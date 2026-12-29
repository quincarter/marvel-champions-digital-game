// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { LitElement } from "lit";
import "../mc-room-chat-dialog.js";
import { acceptSend } from "../../../room-chat/room-chat.types.js";
import type { McRoomChatDialog } from "../McRoomChatDialog.js";
import type { RoomChatDialogModel, RoomChatEvent, RoomDialogEvent } from "../mc-room-chat-dialog.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<RoomChatDialogModel> = {}): RoomChatDialogModel => ({
  heading: "Room chat",
  notice: null,
  lines: { lines: [{ id: "0", who: "Ava", text: "hi", mine: false }], empty: "No messages", toEnd: 1 },
  value: "draft",
  placeholder: "Say something",
  sendLabel: "Send",
  close: { key: "close", label: "Close", kind: "secondary" },
  glyphs: {},
  ...over,
});

async function mount(m: RoomChatDialogModel): Promise<McRoomChatDialog> {
  const el = document.createElement("mc-room-chat-dialog") as McRoomChatDialog;
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-room-chat-dialog", () => {
  it("composes the lines, the compose row with the dialog's stop names, and Close", async () => {
    const el = await mount(model());
    const lines = el.shadowRoot!.querySelector("mc-chat-lines")!;
    await (lines as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    expect(lines.shadowRoot!.querySelector(".line")!.textContent!.trim()).toBe("Ava: hi");
    const compose = el.compose!;
    expect(compose.fieldStop).toBe("field");
    expect(compose.sendStop).toBe("send");
    expect(compose.value).toBe("draft");
  });

  it("says who else can read the chat where the model does", async () => {
    const text = (el: McRoomChatDialog) => el.shadowRoot!.querySelector(".notice")?.textContent ?? null;
    expect(text(await mount(model({ notice: "The owner can read this." })))).toBe("The owner can read this.");
    expect(text(await mount(model()))).toBeNull();
  });

  it("keeps the same compose element when a line arrives", async () => {
    const el = await mount(model());
    const before = el.compose;
    el.model = model({ lines: { lines: [], empty: "No messages", toEnd: 2 } });
    await el.updateComplete;
    expect(el.compose).toBe(before);
  });

  it("raises a typed press for Close and lets the compose row's send through", async () => {
    const el = await mount(model());
    const presses: RoomDialogEvent[] = [];
    const sends: RoomChatEvent[] = [];
    el.addEventListener("mc-room-dialog", (event) => presses.push((event as CustomEvent<RoomDialogEvent>).detail));
    el.addEventListener("mc-room-chat", (event) => sends.push((event as CustomEvent<RoomChatEvent>).detail));
    el.shadowRoot!.querySelector("mc-popup-button")!.dispatchEvent(
      new CustomEvent("mc-activate", { detail: { key: "close" }, bubbles: true, composed: true }),
    );
    el.compose!.dispatchEvent(
      new CustomEvent("mc-room-chat", { detail: { type: "send", via: "button" }, bubbles: true, composed: true }),
    );
    expect(presses).toEqual([{ type: "press", key: "close" }]);
    expect(sends).toEqual([{ type: "send", via: "button" }]);
  });

  it("sends two lines in a row through the nested compose row with no parent redraw, the field empty after each", async () => {
    const el = await mount(model({ value: "" }));
    const compose = el.compose!;
    await compose.updateComplete;
    const field = compose.field!.shadowRoot!.querySelector("input")!;
    const sent: string[] = [];
    el.addEventListener("mc-room-chat", (event) => {
      sent.push((event as CustomEvent<{ text: string }>).detail.text);
      acceptSend(event);
    });
    for (const text of ["one", "two"]) {
      field.value = text;
      field.dispatchEvent(new Event("input"));
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
      expect(field.value).toBe("");
    }
    expect(sent).toEqual(["one", "two"]);
  });
});

describe("mc-room-chat-dialog on a desktop", () => {
  const movable = { place: null, moveLabel: "Move" };
  /** Escape from `pick`'s element, and whether it got past the dialog to the window (the game's keys). */
  async function escape(over: Partial<RoomChatDialogModel>, pick: (el: McRoomChatDialog) => Promise<Element>) {
    const el = await mount(model(over));
    const presses: RoomDialogEvent[] = [];
    el.addEventListener("mc-room-dialog", (event) => presses.push((event as CustomEvent<RoomDialogEvent>).detail));
    const target = await pick(el);
    let leaked = false;
    const hear = () => (leaked = true);
    window.addEventListener("keydown", hear);
    target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }));
    window.removeEventListener("keydown", hear);
    return { presses, leaked };
  }

  const inField = async (el: McRoomChatDialog): Promise<Element> => {
    await el.compose!.updateComplete;
    return el.compose!.field!;
  };

  it("closes on Escape from the field, and the key goes no further", async () => {
    expect(await escape({ movable }, inField)).toEqual({
      presses: [{ type: "press", key: "close" }],
      leaked: false,
    });
    expect((await escape({}, inField)).presses).toEqual([]);
  });

  it("stays open on Escape in a line's Copy menu", async () => {
    const lines = { ...model().lines, copy: "Copy" };
    const inMenu = async (el: McRoomChatDialog): Promise<Element> => {
      const list = el.shadowRoot!.querySelector("mc-chat-lines") as LitElement;
      await list.updateComplete;
      list
        .shadowRoot!.querySelector(".line")!
        .dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, composed: true, cancelable: true }));
      await list.updateComplete;
      const menu = list.shadowRoot!.querySelector("mc-context-menu") as LitElement;
      await menu.updateComplete;
      return menu.shadowRoot!.querySelector(".item")!;
    };
    // Neither the dialog nor the window's key handlers (the focus route's) hear it.
    expect(await escape({ movable, lines }, inMenu)).toEqual({ presses: [], leaked: false });
  });

  it("offers Bring back in place of the field while the chat is in its own window", async () => {
    const el = await mount(
      model({
        movable,
        popped: {
          text: "Chat is in its own window.",
          bringBack: { key: "bring-back", label: "Bring back", kind: "primary" },
        },
      }),
    );
    expect(el.compose).toBeNull();
    expect(el.shadowRoot!.querySelector(".popped mc-popup-button")).not.toBeNull();
    expect(el.shadowRoot!.querySelector(".popped .waiting")!.textContent).toBe("draft");
  });
});
