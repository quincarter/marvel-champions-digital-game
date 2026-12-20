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
const blocked = (m: RoomModel, count: number): boolean =>
  m.onMessage({ v: 1, ch: "room", kind: "blocked", count } as unknown as ServerMessage);

describe("removing a participant in the room model (#1598)", () => {
  it("offers removal only when the welcome lists the remove capability", () => {
    expect(welcomed(["watch"]).state().canRemove).toBe(false);
    expect(welcomed(["watch", "remove"]).state().canRemove).toBe(true);
  });

  it("keeps the count of people kept out, and a new connection starts again from none", () => {
    const m = welcomed(["remove"]);
    expect(m.state().blockedCount).toBe(0);
    expect(blocked(m, 3)).toBe(true);
    expect(m.state().blockedCount).toBe(3);
    blocked(m, 0);
    expect(m.state().blockedCount).toBe(0);
    blocked(m, 2);
    m.onMessage({
      v: 1,
      ch: "room",
      kind: "welcome",
      you: { id: "me", role: "host", name: "Ava" },
      caps: ["remove"],
      participants: [{ id: "me", role: "host", name: "Ava" }],
      tables: [],
    } as unknown as ServerMessage);
    expect(m.state().blockedCount).toBe(0);
  });

  it("counts each keep-out that matched nothing, and not one that did", () => {
    const m = welcomed(["remove"]);
    expect(m.state().keepOutUnmatched).toBe(0);
    blocked(m, 1);
    expect(m.state().keepOutUnmatched).toBe(0);
    for (const n of [1, 2]) {
      m.onMessage({ v: 1, ch: "room", kind: "blocked", count: 1, unmatched: true } as unknown as ServerMessage);
      expect(m.state().keepOutUnmatched).toBe(n);
    }
  });

  it("ends a removed player's room for good, with the removed problem", () => {
    const m = welcomed(["remove"]);
    m.onMessage({ v: 1, ch: "room", kind: "closed", reason: "removed" } as unknown as ServerMessage);
    expect(m.state()).toMatchObject({ connection: "ended", problem: "removed" });
  });
});
