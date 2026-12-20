import { describe, expect, it } from "vitest";
import { LIVE_ENTRY_TTL_MS } from "@mc/sync-worker/room-protocol";
import {
  HIDDEN_HOST_PREFIX,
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

  it("drops a hidden room once its listing can no longer be up, so a reused code shows", () => {
    const s = memory();
    hideLiveRoom(entry("ABCDEF"), s, 1000);
    expect(liveHidden(s, 1000 + LIVE_ENTRY_TTL_MS, { listed: [] }).rooms.size).toBe(0);
    expect(s.map.size).toBe(0);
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

  it("keeps a hidden room hidden past its time while it is still listed, renewing the stamp only when half old", () => {
    const s = memory();
    hideLiveRoom(entry("ABCDEF", undefined, "official"), s, 1000);
    const key = "mc-live-hidden-room:official:ABCDEF";
    const listed = [{ code: "ABCDEF", server: "official" as const }];
    // Young stamp: nothing written.
    const reasons: string[] = [];
    const off = onSaveDataChanged((r) => reasons.push(r));
    expect(liveHidden(s, 1000 + 10, { listed }).rooms.has("official:ABCDEF")).toBe(true);
    expect(s.map.get(key)).toBe("1000");
    expect(reasons).toEqual([]);
    // Half the time on: renewed, and still hidden well past the original time.
    const later = 1000 + LIVE_ENTRY_TTL_MS / 2;
    expect(liveHidden(s, later, { listed }).rooms.has("official:ABCDEF")).toBe(true);
    expect(s.map.get(key)).toBe(String(later));
    off();
    expect(reasons).toEqual(["progress"]);
    expect(liveHidden(s, 1000 + LIVE_ENTRY_TTL_MS + 5, { listed }).rooms.has("official:ABCDEF")).toBe(true);
    // Gone from the list and past the time: dropped.
    expect(liveHidden(s, 1000 + 3 * LIVE_ENTRY_TTL_MS, { listed: [] }).rooms.size).toBe(0);
    expect(s.map.size).toBe(0);
  });

  it("drops nothing when the list is not known, and keeps a gone room that is still within its time", () => {
    const s = memory();
    hideLiveRoom(entry("ABCDEF", undefined, "official"), s, 1000);
    expect(liveHidden(s, 1000 + LIVE_ENTRY_TTL_MS * 3).rooms.size).toBe(1);
    expect(liveHidden(s, 1000 + 5, { listed: [] }).rooms.size).toBe(1);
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
