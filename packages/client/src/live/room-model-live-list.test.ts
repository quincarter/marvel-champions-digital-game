import { describe, expect, it } from "vitest";
import type { ServerMessage } from "@mc/sync-worker/room-protocol";
import { RoomModel } from "./room-model.js";

const welcomed = (caps: readonly string[]): RoomModel => {
  const m = new RoomModel({
    role: "guest",
    name: "Ava",
    build: { appVersion: "1", contentVersion: "1" },
    linkBase: "https://example.test/",
    roomId: "room",
    now: () => 1000,
  });
  m.onMessage({
    v: 1,
    ch: "room",
    kind: "welcome",
    you: { id: "me", role: "watcher", name: "Ava" },
    caps,
    participants: [{ id: "me", role: "watcher", name: "Ava" }],
    tables: [],
  } as unknown as ServerMessage);
  return m;
};

describe("the no-live-list capability (a server that does not list rooms, #1454)", () => {
  it("is read from the welcome: only a room that lists it says the server does not list rooms", () => {
    expect(welcomed(["watch", "chat", "no-live-list"]).state().liveListOff).toBe(true);
    expect(welcomed(["watch", "chat"]).state().liveListOff).toBe(false);
  });
});
