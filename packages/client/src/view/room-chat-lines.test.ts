import { describe, expect, test } from "vitest";
import { MAX_CHAT_KEPT } from "../live/room-state.js";
import { RoomModel } from "../live/room-model.js";
import type { RoomChatLine } from "../live/room-state.js";
import { ChatTranscript, chatLineModels } from "./room-chat-lines.js";
import { unreadChatCount as unreadInLobby } from "./room-notices.js";
import { lastChatLines, unreadChatCount } from "./room-chat-unread.js";

describe("chatLineModels", () => {
  test("a line keeps its id as older lines are evicted at capacity", () => {
    const model = new RoomModel({
      role: "guest",
      name: "Me",
      build: { appVersion: "1", contentVersion: "1" },
      linkBase: "https://example.test/",
    });
    const send = (text: string) =>
      model.onMessage({ v: 1, ch: "chat", kind: "said", from: "p", name: "Ava", text, at: 1 } as never);
    for (let i = 0; i < MAX_CHAT_KEPT; i++) send(`line ${i}`);
    const before = chatLineModels(lastChatLines(model.state().chat, 60));
    send("newest");
    const after = chatLineModels(lastChatLines(model.state().chat, 60));
    expect(after).toHaveLength(before.length);
    // The oldest shown line left; every other line kept its id and its words, and the newest has a new id.
    expect(after.slice(0, -1).map((line) => line.id)).toEqual(before.slice(1).map((line) => line.id));
    expect(new Set(after.map((line) => line.id)).size).toBe(after.length);
    expect(after[after.length - 1]!.text).toBe("newest");
    expect(before.map((line) => line.id)).not.toContain(after[after.length - 1]!.id);
  });

  test("a reconnect's overlapping backlog keeps the old ids, and only the new lines get new ones", () => {
    const model = new RoomModel({
      role: "guest",
      name: "Me",
      build: { appVersion: "1", contentVersion: "1" },
      linkBase: "https://example.test/",
    });
    const raw = (n: number) => ({ from: "p", name: "Ava", text: `line ${n}`, at: n });
    model.onMessage({ v: 1, ch: "chat", kind: "backlog", lines: [raw(1), raw(2), raw(2)] } as never);
    const before = chatLineModels(model.state().chat).map((line) => line.id);
    model.onMessage({ v: 1, ch: "chat", kind: "backlog", lines: [raw(1), raw(2), raw(2), raw(3)] } as never);
    const after = chatLineModels(model.state().chat).map((line) => line.id);
    expect(after.slice(0, 3)).toEqual(before);
    expect(after).toHaveLength(4);
    expect(before).not.toContain(after[3]);
  });
});

describe("the server's welcome (#1454)", () => {
  const me = () =>
    new RoomModel({
      role: "guest",
      name: "Me",
      build: { appVersion: "1", contentVersion: "1" },
      linkBase: "https://example.test/",
    });
  const welcome = (text: string, at: number) => ({ v: 1, ch: "chat", kind: "server-welcome", text, at }) as never;
  const said = (text: string, at: number) =>
    ({ v: 1, ch: "chat", kind: "said", from: "p", name: "Ava", text, at }) as never;
  const shown = (model: RoomModel) => chatLineModels(model.state().chat).map(({ who, text }) => `${who}: ${text}`);

  test("comes after the history and before what is said next, as the server's own line, which only a lobby calls unread", () => {
    const model = me();
    model.onMessage({
      v: 1,
      ch: "chat",
      kind: "backlog",
      lines: [{ from: "p", name: "Ava", text: "old", at: 1 }],
    } as never);
    model.onMessage(welcome("Be kind.", 5));
    expect(chatLineModels(model.state().chat)[1]).toMatchObject({ who: "Server", server: true, mine: false });
    expect(unreadChatCount(model.state().chat, 1), "in a game nobody has spoken").toBe(0);
    expect(unreadInLobby(model.state(), 0), "a lobby whose chat is closed says there is something to read").toBe(1);
    model.onMessage(said("hello", 6));
    expect(shown(model)).toEqual(["Ava: old", "Server: Be kind.", "Ava: hello"]);
    expect(unreadChatCount(model.state().chat, 1)).toBe(1);
  });

  test("is shown once however often the device reconnects, and new words take its place", () => {
    const model = me();
    model.onMessage(welcome("Be kind.", 5));
    const [first] = chatLineModels(model.state().chat);
    expect(model.onMessage(welcome("Be kind.", 9))).toBe(false);
    expect(chatLineModels(model.state().chat)).toEqual([first]);
    expect(model.onMessage(welcome("Closed on Friday.", 12))).toBe(true);
    expect(shown(model)).toEqual(["Server: Closed on Friday."]);
  });
});

const line = (seq: number): RoomChatLine => ({ from: "p", text: `line ${seq}`, at: seq, mine: false, seq });
const run = (from: number, count: number): RoomChatLine[] => Array.from({ length: count }, (_, i) => line(from + i));

describe("ChatTranscript", () => {
  test("draws and scrolls the first time, and not for the same lines in a new array", () => {
    const transcript = new ChatTranscript();
    const chat = run(0, 5);
    expect(transcript.update(chat)).toEqual({ changed: true, toEnd: true });
    expect(transcript.update([...chat])).toEqual({ changed: false, toEnd: false });
  });

  test("a primed transcript asks for no scroll until something new arrives", () => {
    const transcript = new ChatTranscript();
    transcript.prime(run(0, 5));
    expect(transcript.update(run(0, 5)).toEnd).toBe(false);
    expect(transcript.update(run(0, 6))).toEqual({ changed: true, toEnd: true });
  });

  test("at capacity, where the count no longer moves, a new line still redraws and scrolls", () => {
    const transcript = new ChatTranscript();
    transcript.update(run(0, 200));
    expect(transcript.update(run(1, 200))).toEqual({ changed: true, toEnd: true });
  });

  test("a change in the middle of the history redraws without scrolling", () => {
    const transcript = new ChatTranscript();
    const chat = run(0, 5);
    transcript.update(chat);
    const edited = [...chat.slice(0, 2), line(99), ...chat.slice(3)];
    expect(transcript.changed(edited)).toBe(true);
    expect(transcript.update(edited)).toEqual({ changed: true, toEnd: false });
  });

  test("a backlog that keeps every seq but corrects a displayed field redraws, without asking for a scroll", () => {
    const transcript = new ChatTranscript();
    const chat = run(0, 3);
    transcript.update(chat);
    const renamed = chat.map((l, i) => (i === 1 ? { ...l, name: "Ava" } : l));
    expect(transcript.update(renamed)).toEqual({ changed: true, toEnd: false });
    const mine = renamed.map((l, i) => (i === 0 ? { ...l, mine: true } : l));
    expect(transcript.update(mine)).toEqual({ changed: true, toEnd: false });
  });
});
