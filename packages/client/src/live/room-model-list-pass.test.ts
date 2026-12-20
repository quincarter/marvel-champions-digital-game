import { describe, expect, it } from "vitest";
import type { ServerMessage } from "@mc/sync-worker/room-protocol";
import { RoomModel } from "./room-model.js";

const welcomed = (caps: readonly string[]): RoomModel => {
  const m = new RoomModel({
    role: "host",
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
    you: { id: "me", role: "host", name: "Ava" },
    caps,
    participants: [{ id: "me", role: "host", name: "Ava" }],
    tables: [],
  } as unknown as ServerMessage);
  return m;
};

describe("the list-pass capability (listing a room needs an account, #1598)", () => {
  it("is read from the welcome: only a room that advertises it asks for a pass", () => {
    expect(welcomed(["watch", "list-pass"]).state().listPass).toBe(true);
    expect(welcomed(["watch"]).state().listPass).toBe(false);
  });
});
