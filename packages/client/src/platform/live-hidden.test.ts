import { describe, expect, it } from "vitest";
import {
  HIDDEN_HOST_PREFIX,
  HIDDEN_ROOM_RENEW_MS,
  HIDDEN_ROOM_TTL_MS,
  hideLiveHost,
  hideLiveRoom,
  isLiveHidden,
  liveHidden,
  showLiveHost,
  showLiveRoom,
  type HiddenStorage,
} from "./live-hidden.js";
import { onSaveDataChanged } from "../sync/save-data-changed.js";

function memory(): HiddenStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
  } as HiddenStorage & { map: Map<string, string> };
}

const entry = (code: string, hostId?: string, server?: "official" | "custom") => ({
  code,
  host: "Peter",
  ...(hostId ? { hostId } : {}),
  ...(server ? { server } : {}),
});

describe("hidden Live now rooms and hosts (#1598)", () => {
  it("hides a room on one server only, and shows it again", () => {
    const s = memory();
    hideLiveRoom(entry("ABCDEF", undefined, "official"), s, 1000);
    const hidden = liveHidden(s, 2000);
    expect(isLiveHidden(entry("ABCDEF", undefined, "official"), hidden)).toBe(true);
    // A self-hosted server is another place: its code is not the official room's.
    expect(isLiveHidden(entry("ABCDEF", undefined, "custom"), { ...hidden, serverHost: "rooms.example.com" })).toBe(
      false,
    );
    expect(isLiveHidden(entry("GHIJKL", undefined, "official"), hidden)).toBe(false);
    showLiveRoom("official:ABCDEF", s);
    expect(isLiveHidden(entry("ABCDEF", undefined, "official"), liveHidden(s, 2000))).toBe(false);
  });

  it("hides every room of a host by its account id, whatever the room or its host's name", () => {
    const s = memory();
    hideLiveHost({ hostId: "h".repeat(20), host: "Peter" }, s, 5);
    const hidden = liveHidden(s);
    expect(isLiveHidden(entry("ZZZZZZ", "h".repeat(20)), hidden)).toBe(true);
    expect(isLiveHidden(entry("ZZZZZZ", "k".repeat(20)), hidden)).toBe(false);
    expect(hidden.hosts.get("h".repeat(20))).toEqual({ hostId: "h".repeat(20), name: "Peter", at: 5 });
    showLiveHost("h".repeat(20), s);
    expect(liveHidden(s).hosts.size).toBe(0);
  });

  it("can't hide a host whose listing has no account id", () => {
    const s = memory();
    hideLiveHost({ host: "Peter" }, s);
    expect(s.map.size).toBe(0);
  });

  it("keeps each hidden host in its own synced key, and tells sync", () => {
    const s = memory();
    const reasons: string[] = [];
    const off = onSaveDataChanged((r) => reasons.push(r));
    hideLiveHost({ hostId: "a".repeat(20), host: "A" }, s);
    hideLiveHost({ hostId: "b".repeat(20), host: "B" }, s);
    off();
    expect([...s.map.keys()].sort()).toEqual([
      `${HIDDEN_HOST_PREFIX}${"a".repeat(20)}`,
      `${HIDDEN_HOST_PREFIX}${"b".repeat(20)}`,
    ]);
    expect(reasons).toEqual(["progress", "progress"]);
  });

  it("reads nothing hidden from a store with nonsense in it", () => {
    const s = memory();
    s.setItem(`${HIDDEN_HOST_PREFIX}x`, "{not json");
    expect(liveHidden(s).hosts.size).toBe(0);
  });

  it("keeps a hidden room past an empty list and a list of another server", () => {
    const s = memory();
    hideLiveRoom(entry("ABCDEF", undefined, "official"), s, 1000);
    const near = 1000 + 10;
    expect(liveHidden(s, near, { listed: [] }).rooms.has("official:ABCDEF")).toBe(true);
    const other = [{ code: "ABCDEF", server: "custom" as const }];
    expect(liveHidden(s, near, { listed: other, serverHost: "rooms.example.com" }).rooms.size).toBe(1);
    expect(s.map.size).toBe(1);
  });

  it("renews the stamp of a room seen in a list only once it is old, so sync stays quiet", () => {
    const s = memory();
    hideLiveRoom(entry("ABCDEF", undefined, "official"), s, 1000);
    const key = "mc-live-hidden-room:official:ABCDEF";
    const listed = [{ code: "ABCDEF", server: "official" as const }];
    const reasons: string[] = [];
    const off = onSaveDataChanged((r) => reasons.push(r));
    expect(liveHidden(s, 1000 + 10, { listed }).rooms.size).toBe(1);
    expect(s.map.get(key)).toBe("1000");
    expect(reasons).toEqual([]);
    const later = 1000 + HIDDEN_ROOM_RENEW_MS;
    expect(liveHidden(s, later, { listed }).rooms.size).toBe(1);
    expect(s.map.get(key)).toBe(String(later));
    off();
    expect(reasons).toEqual(["progress"]);
  });

  it("keeps a room renewed while listed past 24 h from hiding, and drops one not renewed", () => {
    const s = memory();
    hideLiveRoom(entry("ABCDEF", undefined, "official"), s, 0);
    const listed = [{ code: "ABCDEF", server: "official" as const }];
    for (let t = HIDDEN_ROOM_RENEW_MS; t <= HIDDEN_ROOM_TTL_MS + HIDDEN_ROOM_RENEW_MS; t += HIDDEN_ROOM_RENEW_MS)
      liveHidden(s, t, { listed });
    const after = HIDDEN_ROOM_TTL_MS + HIDDEN_ROOM_RENEW_MS + 1;
    expect(liveHidden(s, after).rooms.size).toBe(1);
    // Not renewed: gone after 24 h, whatever the list says.
    expect(liveHidden(s, after + HIDDEN_ROOM_TTL_MS, { listed: [] }).rooms.size).toBe(0);
    expect(s.map.size).toBe(0);
  });

  it("ignores a hidden host for a room on a self-hosted server", () => {
    const s = memory();
    hideLiveHost({ hostId: "h".repeat(20), host: "Peter" }, s, 5);
    const hidden = liveHidden(s, 6, { serverHost: "rooms.example.com" });
    expect(isLiveHidden(entry("ZZZZZZ", "h".repeat(20), "official"), hidden)).toBe(true);
    expect(isLiveHidden(entry("ZZZZZZ", "h".repeat(20), "custom"), hidden)).toBe(false);
    expect(isLiveHidden(entry("ZZZZZZ", "h".repeat(20)), hidden)).toBe(false);
  });

  it("keys a room by its real server, so the view's name for it does not matter", () => {
    const s = memory();
    hideLiveRoom(entry("ABCDEF"), s, 1000, "rooms.example.com");
    expect([...s.map.keys()]).toEqual(["mc-live-hidden-room:rooms.example.com:ABCDEF"]);
    // Self-hosted in use: "custom" and an unnamed server are the same place; "official" is not.
    const hidden = liveHidden(s, 2000, { serverHost: "rooms.example.com" });
    expect(isLiveHidden(entry("ABCDEF"), hidden)).toBe(true);
    expect(isLiveHidden(entry("ABCDEF", undefined, "custom"), hidden)).toBe(true);
    expect(isLiveHidden(entry("ABCDEF", undefined, "official"), hidden)).toBe(false);
    // Hiding an official room while the official one is in use holds when the self-hosted one is in use.
    hideLiveRoom(entry("OFFICL"), s, 1000, "");
    expect(
      isLiveHidden(entry("OFFICL", undefined, "official"), liveHidden(s, 2000, { serverHost: "rooms.example.com" })),
    ).toBe(true);
    expect(isLiveHidden(entry("OFFICL"), liveHidden(s, 2000))).toBe(true);
  });
});
