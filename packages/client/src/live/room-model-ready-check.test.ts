import { describe, expect, it } from "vitest";
import type { ServerMessage } from "@mc/sync-worker/room-protocol";
import { RoomModel } from "./room-model.js";

let clock = 1000;
const welcomed = (caps: readonly string[]): RoomModel => {
  const m = new RoomModel({
    role: "guest",
    name: "Ava",
    build: { appVersion: "1", contentVersion: "1" },
    linkBase: "https://example.test/",
    roomId: "room",
    now: () => clock,
  });
  m.onMessage({
    v: 1,
    ch: "room",
    kind: "welcome",
    you: { id: "me", role: "watcher", name: "Ava" },
    caps,
    participants: [{ id: "me", role: "watcher", name: "Ava", readyCheck: true, watchOnly: true }],
    tables: [],
  } as unknown as ServerMessage);
  return m;
};
const send = (m: RoomModel, check: unknown): boolean =>
  m.onMessage({ v: 1, ch: "room", kind: "ready-check", check } as unknown as ServerMessage);
const check = (over: object = {}) => ({ id: 1, durationMs: 30_000, leftMs: 30_000, answers: {}, ...over });

describe("the ready check in the room model (#1490)", () => {
  it("is off by default and on when the welcome lists ready-check", () => {
    expect(welcomed(["watch"]).state().readyCheckOffered).toBe(false);
    expect(welcomed(["watch", "ready-check"]).state().readyCheckOffered).toBe(true);
  });

  it("keeps the check with the device clock it arrived at", () => {
    const m = welcomed(["ready-check"]);
    expect(m.state().readyCheck).toBeNull();
    clock = 7000;
    expect(send(m, check({ leftMs: 12_000 }))).toBe(true);
    expect(m.state().readyCheck).toEqual({ check: check({ leftMs: 12_000 }), receivedAt: 7000 });
  });

  it("replaces it with a newer message and clears it on null", () => {
    const m = welcomed(["ready-check"]);
    clock = 1000;
    send(m, check());
    clock = 9000;
    send(m, check({ leftMs: 21_000, answers: { s1: "ready" } }));
    expect(m.state().readyCheck).toMatchObject({ receivedAt: 9000, check: { leftMs: 21_000 } });
    send(m, null);
    expect(m.state().readyCheck).toBeNull();
  });

  it("forgets the check when the socket drops, and carries the participant's flags", () => {
    const m = welcomed(["ready-check"]);
    send(m, check());
    expect(m.state().participants[0]).toMatchObject({ readyCheck: true, watchOnly: true });
    m.dropped();
    expect(m.state().readyCheck).toBeNull();
  });
});
