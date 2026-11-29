import { describe, expect, test } from "vitest";
import { MAX_CHAT_KEPT } from "../live/room-state.js";
import { RoomModel } from "../live/room-model.js";
import { chatLineModels } from "./room-chat-lines.js";
import { lastChatLines } from "./room-chat-unread.js";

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
