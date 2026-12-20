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
    expect(isLiveHidden(entry("ABCDEF", undefined, "custom"), hidden)).toBe(false);
    expect(isLiveHidden(entry("GHIJKL", undefined, "official"), hidden)).toBe(false);
    showLiveRoom("official:ABCDEF", s);
    expect(isLiveHidden(entry("ABCDEF", undefined, "official"), liveHidden(s, 2000))).toBe(false);
  });

  it("drops a hidden room once its listing can no longer be up, so a reused code shows", () => {
    const s = memory();
    hideLiveRoom(entry("ABCDEF"), s, 1000);
    expect(liveHidden(s, 1000 + LIVE_ENTRY_TTL_MS).rooms.size).toBe(0);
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
});
