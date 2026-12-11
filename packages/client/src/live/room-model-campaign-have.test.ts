import { describe, expect, it } from "vitest";
import { RoomModel } from "./room-model.js";

describe("campaign-have in the room model", () => {
  const model = new RoomModel({
    role: "guest",
    name: "Ava",
    build: { appVersion: "1", contentVersion: "1" },
    linkBase: "https://example.test/",
    roomId: "room",
  });
  const have = { v: 1, ch: "room", kind: "campaign-have", runId: "run", from: "p1" } as const;

  it("keeps one have per participant and forgets it on gone", () => {
    expect(model.onMessage({ ...have, stamp: { branch: "run", rev: 1, writeId: "w1", ancestry: [] } })).toBe(true);
    expect(model.onMessage({ ...have, stamp: null, gone: true })).toBe(true);
    // Already forgotten: nothing changed.
    expect(model.onMessage({ ...have, stamp: null, gone: true })).toBe(false);
    // Haves of participants not in the roster are never shown.
    expect(model.state().campaignHaves).toEqual([]);
  });
});
