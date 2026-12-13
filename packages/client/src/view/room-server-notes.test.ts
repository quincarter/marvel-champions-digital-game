import { describe, expect, it } from "vitest";
import { roomServerNotesOf } from "./room-server-notes.js";

describe("roomServerNotesOf", () => {
  it("says nothing before a check, and that it is checking while one runs", () => {
    expect(roomServerNotesOf(null, "1.6.0")).toEqual([]);
    expect(roomServerNotesOf({ text: "a.b", result: null }, "1.6.0")).toEqual([{ tone: "info", text: "Checking…" }]);
  });

  it("names a server that answered, and warns when its version is not the game's", () => {
    const ok = { ok: true, url: "https://a.b", info: { name: "Friends", version: "1.6.0" } } as const;
    expect(roomServerNotesOf({ text: "a.b", result: ok }, "1.6.0")).toEqual([
      { tone: "ok", text: "Found Friends, version 1.6.0." },
    ]);
    const notes = roomServerNotesOf({ text: "a.b", result: ok }, "1.7.0");
    expect(notes.map((n) => n.tone)).toEqual(["ok", "warn"]);
    expect(notes[1]!.text).toContain("1.7.0");
  });

  it("gives a plain message for each way a check fails", () => {
    for (const reason of [
      "address",
      "insecure",
      "local-network",
      "unreachable",
      "not-room-server",
      "protocol",
    ] as const) {
      const [note] = roomServerNotesOf({ text: "a.b", result: { ok: false, reason } }, "1.6.0");
      expect(note!.tone).toBe("error");
      expect(note!.text).not.toContain("online.roomServerError");
    }
  });
});
