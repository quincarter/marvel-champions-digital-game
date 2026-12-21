import { describe, expect, it } from "vitest";
import { DEVICE_KEY_PATTERN } from "@mc/sync-worker/room-protocol";
import { FakeRoomAccess } from "./test-support/fake-room-access.js";
import { deviceKeyFor, newDeviceSecret } from "./device-key.js";
import { LiveRoomController } from "./live-room-controller.js";
import { MemorySeatTokenStore } from "./room-seat-store.js";
import type { RoomSocketDeps, WebSocketLike } from "./room-socket.js";

describe("the device key", () => {
  it("is stable for a room on one device, and different in every room and on every device", async () => {
    const secret = newDeviceSecret();
    const first = await deviceKeyFor(secret, "room00000001");
    expect(first).toMatch(DEVICE_KEY_PATTERN);
    expect(await deviceKeyFor(secret, "room00000001")).toBe(first);
    expect(await deviceKeyFor(secret, "room00000002")).not.toBe(first);
    expect(await deviceKeyFor(newDeviceSecret(), "room00000001")).not.toBe(first);
  });

  it("is null for a secret that is not one, and never shows the secret", async () => {
    expect(await deviceKeyFor("not base64!", "room00000001")).toBeNull();
    expect(await deviceKeyFor("", "room00000001")).toBeNull();
    const secret = newDeviceSecret();
    expect(await deviceKeyFor(secret, "room00000001")).not.toContain(secret.slice(0, 8));
  });
});

class FakeSocket implements WebSocketLike {
  static all: FakeSocket[] = [];
  readyState = 0;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  sent: { kind: string; [k: string]: unknown }[] = [];
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string): void {
    this.sent.push(JSON.parse(data));
  }
  close(): void {
    this.readyState = 3;
  }
}

const BUILD = { appVersion: "1.0.0", contentVersion: "p1" };
const OFFICIAL = "https://sync.example";
const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

/** A device joining a room as a guest with no sync identity (no seat master given). */
async function joinWith(deviceSecret: string | undefined, syncUrl: string, roomId = "room00000002") {
  FakeSocket.all = [];
  const socket: RoomSocketDeps = {
    WebSocket: FakeSocket,
    setTimer: () => null,
    clearTimer: () => undefined,
    random: () => 0.5,
    access: new FakeRoomAccess(),
  };
  const controller = new LiveRoomController({
    syncUrl: OFFICIAL,
    officialUrl: OFFICIAL,
    watchBase: "https://web.example/",
    onStatus: () => undefined,
    socket,
    room: {
      build: BUILD,
      seatStore: new MemorySeatTokenStore(),
      ...(deviceSecret ? { deviceSecret } : {}),
      onState: () => undefined,
      onDecks: () => undefined,
      resolveRoomCode: async () => ({ ok: true as const, roomId }),
    },
  });
  controller.setEnabled(true);
  controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "Ann", mods: [], syncUrl });
  await settle();
  const ws = FakeSocket.all.at(-1)!;
  ws.readyState = 1;
  ws.onopen?.({});
  return ws.sent[0]!;
}

describe("the hello's device key", () => {
  it("is sent with no sync identity, on the official server and on one someone else runs", async () => {
    const secret = newDeviceSecret();
    const expected = await deviceKeyFor(secret, "room00000002");
    const official = await joinWith(secret, OFFICIAL);
    expect(official).toMatchObject({ kind: "hello", deviceKey: expected });
    expect(official).not.toHaveProperty("seatKey");
    expect(await joinWith(secret, "http://192.168.1.5:8787")).toMatchObject({ deviceKey: expected });
  });

  it("is the same on a second visit, and left out when the device has no secret", async () => {
    const secret = newDeviceSecret();
    const a = await joinWith(secret, OFFICIAL);
    const b = await joinWith(secret, OFFICIAL);
    expect(a["deviceKey"]).toBe(b["deviceKey"]);
    expect(await joinWith(secret, OFFICIAL, "room00000003")).not.toMatchObject({ deviceKey: a["deviceKey"] });
    expect(await joinWith(undefined, OFFICIAL)).not.toHaveProperty("deviceKey");
  });
});
