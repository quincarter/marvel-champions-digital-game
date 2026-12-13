// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import "../../mc-lobby-chat/mc-lobby-chat.js";
import "../../mc-lobby-chat-pill/mc-lobby-chat-pill.js";
import "../mc-lobby-popped.js";
import type { McLobbyChat } from "../../mc-lobby-chat/McLobbyChat.js";
import type { McLobbyChatPill } from "../../mc-lobby-chat-pill/McLobbyChatPill.js";
import type { LobbyButtonModel, LobbyChatModel, LobbyChatPillModel, LobbyEvent } from "../../room-lobby.types.js";

afterEach(() => document.body.replaceChildren());

const bringBack: LobbyButtonModel = {
  stop: "chat-bring-back",
  label: "Bring back",
  kind: "secondary",
  command: { type: "chat", what: "bring-back" },
};

const chat = (over: Partial<LobbyChatModel> = {}): LobbyChatModel => ({
  title: "Chat",
  floating: false,
  enabled: true,
  off: "Chat is off.",
  popped: false,
  poppedText: "Chat is in its own window.",
  bringBack,
  popBlocked: null,
  notice: null,
  popout: { stop: "chat-popout", label: "Pop out", kind: "secondary", command: { type: "chat", what: "popout" } },
  close: null,
  lines: { lines: [], empty: "Nobody yet", toEnd: 0 },
  compose: { value: "", placeholder: "Say", sendLabel: "Send", disabled: false },
  ...over,
});

const pill = (over: Partial<LobbyChatPillModel> = {}): LobbyChatPillModel => ({
  open: { stop: "chat-pill", label: "Chat", kind: "primary", command: { type: "chat", what: "open" } },
  unread: 0,
  popped: false,
  poppedText: "Chat is in its own window.",
  bringBack,
  ...over,
});

async function mountChat(m: LobbyChatModel): Promise<McLobbyChat> {
  const el = document.createElement("mc-lobby-chat") as McLobbyChat;
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

async function mountPill(m: LobbyChatPillModel): Promise<McLobbyChatPill> {
  const el = document.createElement("mc-lobby-chat-pill") as McLobbyChatPill;
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const poppedOf = (host: HTMLElement) => host.shadowRoot!.querySelector("mc-lobby-popped") as HTMLElement | null;
const press = (popped: HTMLElement): void =>
  popped.shadowRoot!.querySelector("mc-lobby-button")!.shadowRoot!.querySelector<HTMLElement>("mc-button")!.click();

describe("mc-lobby-popped, composed by the chat panel and the chat pill", () => {
  it("is one placeholder in both: the same words and the one bring-back command", async () => {
    const panel = await mountChat(chat({ popped: true }));
    const small = await mountPill(pill({ popped: true }));
    for (const [host, layout] of [
      [panel, "panel"],
      [small, "card"],
    ] as const) {
      const popped = poppedOf(host)!;
      expect(popped.getAttribute("layout")).toBe(layout);
      expect(popped.shadowRoot!.querySelector(".words")!.textContent).toBe("Chat is in its own window.");
      const seen: LobbyEvent[] = [];
      host.addEventListener("mc-room-lobby", (event) => seen.push((event as CustomEvent<LobbyEvent>).detail));
      press(popped);
      expect(seen).toEqual([{ type: "chat", what: "bring-back" }]);
    }
  });

  it("follows the pop-out and bring-back transitions in both presentations", async () => {
    const panel = await mountChat(chat());
    const small = await mountPill(pill());
    expect(poppedOf(panel)).toBeNull();
    expect(poppedOf(small)).toBeNull();
    panel.model = chat({ popped: true });
    small.model = pill({ popped: true });
    await Promise.all([panel.updateComplete, small.updateComplete]);
    expect(poppedOf(panel)).not.toBeNull();
    expect(poppedOf(small)).not.toBeNull();
    panel.model = chat();
    small.model = pill();
    await Promise.all([panel.updateComplete, small.updateComplete]);
    expect(poppedOf(panel)).toBeNull();
    expect(poppedOf(small)).toBeNull();
  });

  it("shows only the off words when chat is turned off while it is popped out", async () => {
    const panel = await mountChat(chat({ popped: true, enabled: false }));
    expect(poppedOf(panel)).toBeNull();
    expect(panel.shadowRoot!.querySelector(".words")!.textContent).toBe("Chat is off.");
  });
});
