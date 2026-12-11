import { describe, expect, it } from "vitest";
import { GameRoomLogic, LOBBY_ROOM_CAPS, ROOM_CAPS, sha256Hex, type RoomSocket } from "./game-room.js";
import {
  LATENCY_REPORT_MIN_MS,
  MAX_PING_MS,
  ROOM_PING,
  ROOM_PONG,
  latencyWorthReporting,
  parseClientMessage,
  pingQuality,
  type Participant,
  type ServerMessage,
} from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD = { appVersion: "1.2.3", contentVersion: "c9" };

class FakeSocket implements RoomSocket {
  attachment: Participant | null = null;
  sent: string[] = [];
  closed: number | undefined;
  send(text: string) {
    this.sent.push(text);
  }
  close(code?: number) {
    this.closed = code;
  }
  getParticipant() {
    return this.attachment;
  }
  setParticipant(p: Participant) {
    this.attachment = p;
  }
  clearParticipant() {
    this.attachment = null;
  }
  messages(): ServerMessage[] {
    return this.sent.filter((t) => t.startsWith("{")).map((t) => JSON.parse(t) as ServerMessage);
  }
  lastRoster(): Participant[] {
    const rosters = this.messages().filter((m) => m.ch === "room" && m.kind === "roster");
    const last = rosters.at(-1);
    return last && last.ch === "room" && last.kind === "roster" ? [...last.participants] : [];
  }
}

async function setup() {
  const storage = new MemoryStorage();
  const clock = { now: 1_000 };
  const limits = { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024 };
  const room = new GameRoomLogic(storage, limits, () => clock.now);
  await room.create(await sha256Hex(TOKEN), clock.now, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const send = (s: RoomSocket, m: unknown) => room.message(s, JSON.stringify({ v: 1, ...(m as object) }));
  const join = async (hello: { token?: string; name: string }) => {
    const s = new FakeSocket();
    await send(s, { ch: "room", kind: "hello", caps: ["watch", "chat", "seats", "ping"], build: BUILD, ...hello });
    return s;
  };
  const latency = (s: RoomSocket, ms: number) => send(s, { ch: "room", kind: "latency", ms });
  return { room, clock, join, latency };
}

describe("the room's keepalive (#1419)", () => {
  it("answers a plain ping with a pong, before a hello and after one, and counts no refusal", async () => {
    const { room, join } = await setup();
    const stranger = new FakeSocket();
    for (let i = 0; i < 8; i++) await room.message(stranger, ROOM_PING);
    expect(stranger.sent).toEqual(Array(8).fill(ROOM_PONG));
    expect(stranger.closed).toBeUndefined();
    const host = await join({ token: TOKEN, name: "Hosty" });
    host.sent = [];
    await room.message(host, ROOM_PING);
    expect(host.sent).toEqual([ROOM_PONG]);
  });

  it("is advertised as the ping capability by watch rooms and lobby rooms alike", () => {
    expect(ROOM_CAPS).toContain("ping");
    expect(LOBBY_ROOM_CAPS).toContain("ping");
  });
});

describe("latency reports (#1419)", () => {
  it("parses only a whole number of milliseconds up to the cap", () => {
    const parse = (ms: unknown) => parseClientMessage(JSON.stringify({ v: 1, ch: "room", kind: "latency", ms }));
    expect(parse(42)).not.toBeNull();
    expect(parse(0)).not.toBeNull();
    expect(parse(MAX_PING_MS)).not.toBeNull();
    expect(parse(MAX_PING_MS + 1)).toBeNull();
    expect(parse(-1)).toBeNull();
    expect(parse(4.5)).toBeNull();
    expect(parse("42")).toBeNull();
  });

  it("puts the ping on the participant and sends everyone the roster", async () => {
    const { join, latency } = await setup();
    const host = await join({ token: TOKEN, name: "Hosty" });
    const guest = await join({ name: "Ann" });
    await latency(guest, 87);
    const annOnHost = host.lastRoster().find((p) => p.name === "Ann");
    expect(annOnHost?.ping).toBe(87);
    expect(guest.lastRoster().find((p) => p.name === "Ann")?.ping).toBe(87);
    // Kept on the socket, so a hibernated room wakes with it.
    expect(guest.attachment?.ping).toBe(87);
  });

  it("takes one report per participant a window, dropping the rest without a refusal", async () => {
    const { join, latency, clock } = await setup();
    const host = await join({ token: TOKEN, name: "Hosty" });
    await latency(host, 40);
    for (let i = 0; i < 8; i++) await latency(host, 300 + i);
    expect(host.lastRoster()[0]?.ping).toBe(40);
    expect(host.messages().some((m) => m.ch === "room" && m.kind === "refused")).toBe(false);
    expect(host.closed).toBeUndefined();
    clock.now += LATENCY_REPORT_MIN_MS;
    await latency(host, 310);
    expect(host.lastRoster()[0]?.ping).toBe(310);
  });
});

describe("ping quality", () => {
  it("bands under 100, under 250 and past it", () => {
    expect(pingQuality(0)).toBe("good");
    expect(pingQuality(99)).toBe("good");
    expect(pingQuality(100)).toBe("fair");
    expect(pingQuality(249)).toBe("fair");
    expect(pingQuality(250)).toBe("poor");
  });

  it("reports the first value, a change of band, or a big jump, and keeps small wobbles local", () => {
    expect(latencyWorthReporting(null, 30)).toBe(true);
    expect(latencyWorthReporting(30, 60)).toBe(false);
    expect(latencyWorthReporting(30, 90)).toBe(true); // 60 ms jump, half of 30
    expect(latencyWorthReporting(90, 110)).toBe(true); // good to fair
    expect(latencyWorthReporting(150, 200)).toBe(false); // 50 ms but under half of 150
    expect(latencyWorthReporting(400, 600)).toBe(true); // 200 ms, half of 400
    expect(latencyWorthReporting(400, 550)).toBe(false);
  });
});
