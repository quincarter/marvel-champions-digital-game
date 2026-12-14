import { describe, expect, it } from "vitest";
import {
  MAX_CAMPAIGN_ANCESTOR_RECENT,
  MAX_CAMPAIGN_ANCESTRY,
  MAX_CAMPAIGN_HAVE_BYTES,
  MAX_LOG_HANDOFF_CHARS,
  MAX_LOG_HANDOFF_PARTS,
  MAX_CAMPAIGN_RECENT,
  MAX_CAMPAIGN_BETWEEN_BYTES,
  MAX_CAMPAIGN_BETWEEN_ITEMS,
  MAX_CAMPAIGN_KEY_CHARS,
  cleanRoomName,
  MAX_ROOM_PASSWORD_LENGTH,
  MAX_ROOM_TICKET_LENGTH,
  roomPasswordTooLong,
  roomPasswordUsable,
  MAX_CAMPAIGN_REQUEST_BYTES,
  parseClientMessage,
} from "./room-protocol.js";

const parse = (m: object) => parseClientMessage(JSON.stringify({ v: 1, ...m }));

describe("several tables: parsing", () => {
  it("reads tables, pods, mode and seat tables in a lobby-set", () => {
    const m = parse({
      ch: "room",
      kind: "lobby-set",
      settings: { mode: "epic" },
      pods: [{ id: "pa", name: "Pod A" }],
      tables: [{ id: "t1", name: "One", pod: "pa", difficulty: { level: 2 }, host: null }],
      seats: [{ id: "s1", label: "Hero", table: "t1" }],
    });
    expect(m).not.toBeNull();
    expect(parse({ ch: "room", kind: "lobby-set", settings: { mode: "huge" } })).toBeNull();
    expect(parse({ ch: "room", kind: "lobby-set", tables: [{ id: "T 1", name: "x", pod: "pa" }] })).toBeNull();
    expect(parse({ ch: "room", kind: "lobby-set", seats: [{ id: "s1", label: "H", table: "BAD ID" }] })).toBeNull();
  });

  it("reads follow, table tokens and the pod channel", () => {
    expect(parse({ ch: "room", kind: "hello", caps: [], follow: ["t2"], tableTokens: ["x"] })).not.toBeNull();
    expect(parse({ ch: "room", kind: "hello", caps: [], follow: "some" })).toBeNull();
    expect(parse({ ch: "room", kind: "follow", tables: "all" })).not.toBeNull();
    expect(parse({ ch: "room", kind: "follow", tables: [1] })).toBeNull();
    expect(parse({ ch: "pod", kind: "event", table: "t1", seq: 3, event: { a: 1 } })).not.toBeNull();
    expect(parse({ ch: "pod", kind: "inbound", table: "t1", seq: -1, event: 1 })).toBeNull();
    expect(parse({ ch: "pod", kind: "event", table: "t1", seq: 1 })).toBeNull();
    expect(parse({ ch: "pod", kind: "state", state: { loki: 40 } })).not.toBeNull();
    expect(parse({ ch: "pod", kind: "state" })).toBeNull();
  });
});

describe("two teams: parsing", () => {
  it("reads the competitive mode, tie-breaks and a seat's team in a lobby-set", () => {
    expect(
      parse({
        ch: "room",
        kind: "lobby-set",
        settings: { mode: "competitive", tieBreaks: false },
        seats: [{ id: "s1", label: "Iron Man", team: "registration" }],
      }),
    ).not.toBeNull();
    expect(parse({ ch: "room", kind: "lobby-set", settings: { tieBreaks: "yes" } })).toBeNull();
    expect(parse({ ch: "room", kind: "lobby-set", seats: [{ id: "s1", label: "H", team: "villains" }] })).toBeNull();
  });

  it("reads the team messages and caps a sealed scenario's size", () => {
    expect(parse({ ch: "room", kind: "team-set", seat: "s1", team: "resistance" })).not.toBeNull();
    expect(parse({ ch: "room", kind: "team-set", seat: "s1", team: "hydra" })).toBeNull();
    expect(parse({ ch: "room", kind: "team-ready", team: "registration", ready: true })).not.toBeNull();
    expect(parse({ ch: "room", kind: "team-ready", team: "registration" })).toBeNull();
    expect(parse({ ch: "room", kind: "scenario-submit", team: "registration", scenario: { a: 1 } })).not.toBeNull();
    expect(parse({ ch: "room", kind: "scenario-submit", team: "registration" })).toBeNull();
    expect(
      parse({ ch: "room", kind: "scenario-submit", team: "registration", scenario: "x".repeat(41 * 1024) }),
    ).toBeNull();
    expect(parse({ ch: "room", kind: "sealed-reveal" })).not.toBeNull();
  });
});

describe("between-scenarios campaign messages: parsing", () => {
  const between = {
    ch: "room",
    kind: "campaign-between",
    runId: "run-1",
    rev: 3,
    step: "aftermath",
    prompts: [{ seat: "s1" }],
    proposals: [],
    locked: [],
    seats: [],
  };
  const req = { ch: "room", runId: "run-1", rev: 3, ref: 1 };

  it("reads a between state and refuses a bad step, a missing list or too many entries", () => {
    expect(parse(between)).not.toBeNull();
    expect(parse({ ...between, step: "lobby" })).toBeNull();
    expect(parse({ ...between, locked: undefined })).toBeNull();
    expect(parse({ ...between, seats: undefined })).toBeNull();
    expect(parse({ ...between, seats: [1, 2, 3, 4, 5] })).toBeNull();
    expect(parse({ ...between, rev: -1 })).toBeNull();
    expect(parse({ ...between, runId: "" })).toBeNull();
    expect(parse({ ...between, prompts: Array.from({ length: MAX_CAMPAIGN_BETWEEN_ITEMS }, () => 1) })).not.toBeNull();
    expect(parse({ ...between, prompts: Array.from({ length: MAX_CAMPAIGN_BETWEEN_ITEMS + 1 }, () => 1) })).toBeNull();
    expect(parse({ ...between, proposals: ["x".repeat(MAX_CAMPAIGN_BETWEEN_BYTES)] })).toBeNull();
  });

  it("reads an answer, an edit and a mark, with or without a seat", () => {
    expect(parse({ ...req, kind: "campaign-answer", key: "k", picked: ["a"] })).not.toBeNull();
    expect(parse({ ...req, kind: "campaign-answer", key: "k", picked: [], seat: "s2" })).not.toBeNull();
    expect(parse({ ...req, kind: "campaign-answer", key: "", picked: [] })).toBeNull();
    expect(parse({ ...req, kind: "campaign-answer", key: "k" })).toBeNull();
    expect(parse({ ...req, kind: "campaign-answer", key: "k", picked: [], seat: "bad seat" })).toBeNull();
    expect(
      parse({ ...req, kind: "campaign-answer", key: "k", picked: "x".repeat(MAX_CAMPAIGN_REQUEST_BYTES) }),
    ).toBeNull();
    expect(parse({ ...req, ref: 1.5, kind: "campaign-answer", key: "k", picked: [] })).toBeNull();
    expect(parse({ ...req, kind: "campaign-edit", edit: "deck", payload: { cards: [] } })).not.toBeNull();
    expect(parse({ ...req, kind: "campaign-edit", edit: "trade", payload: {} })).toBeNull();
    expect(parse({ ...req, kind: "campaign-edit", edit: "freeze" })).not.toBeNull();
    expect(parse({ ...req, kind: "campaign-edit", edit: "deck" })).toBeNull();
    expect(parse({ ...req, kind: "campaign-mark", proposalKey: "p", mark: "wait" })).not.toBeNull();
    expect(parse({ ...req, kind: "campaign-mark", proposalKey: "p", mark: "maybe" })).toBeNull();
  });

  it("reads a result, accepted or refused with one of the known reasons", () => {
    const res = { ...req, kind: "campaign-result", seat: "s1", to: "p1" };
    expect(parse(res)).not.toBeNull();
    expect(parse({ ...res, refused: "stale", reason: "Newer revision" })).not.toBeNull();
    expect(parse({ ...res, refused: "nope" })).toBeNull();
    expect(parse({ ...res, reason: "x".repeat(MAX_CAMPAIGN_KEY_CHARS + 1) })).toBeNull();
    expect(parse({ ...res, seat: undefined })).toBeNull();
    expect(parse({ ...res, to: undefined })).toBeNull();
    expect(parse({ ...res, to: "" })).toBeNull();
  });

  it("reads a campaign-have: a stamp or null, a short seat hint, a capped ancestry", () => {
    const stamp = { branch: "b", rev: 3, writeId: "w", ancestry: [{ branch: "a", atRev: 1 }] };
    const have = { ch: "room", kind: "campaign-have", runId: "run-1", stamp };
    expect(parse(have)).not.toBeNull();
    expect(parse({ ...have, stamp: null, seatHint: "h1" })).not.toBeNull();
    expect(parse({ ...have, stamp: undefined })).toBeNull();
    expect(parse({ ...have, runId: "" })).toBeNull();
    expect(parse({ ...have, seatHint: "" })).toBeNull();
    expect(parse({ ...have, seatHint: "x".repeat(81) })).toBeNull();
    expect(parse({ ...have, seatHint: "h4" })).not.toBeNull();
    for (const bad of ["seat-1", "h", "H1", "h1x", "h123", "1", 7]) {
      expect(parse({ ...have, seatHint: bad }), String(bad)).toBeNull();
    }
    expect(parse({ ...have, stamp: { ...stamp, rev: 1.5 } })).toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, rev: -1 } })).toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, branch: "x".repeat(81) } })).toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, writeId: undefined } })).toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, ancestry: "no" } })).toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, ancestry: [{ branch: "a" }] } })).toBeNull();
    const full = Array.from({ length: MAX_CAMPAIGN_ANCESTRY }, (_, i) => ({ branch: `b${i}`, atRev: i }));
    expect(parse({ ...have, stamp: { ...stamp, ancestry: full } })).not.toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, ancestry: [...full, { branch: "z", atRev: 0 }] } })).toBeNull();
    expect(parse({ ...have, extra: "x".repeat(4096) })).toBeNull();
  });

  it("reads a stamp's lineage: recent writes, ancestry write ids and the legacy flag, each bounded", () => {
    const stamp = {
      branch: "b",
      rev: 3,
      writeId: "w",
      recent: [{ rev: 3, id: "abcd1234" }],
      ancestry: [{ branch: "a", atRev: 1, id: "abcd1234" }],
    };
    const have = { ch: "room", kind: "campaign-have", runId: "run-1", stamp };
    expect(parse(have)).not.toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, legacy: true } })).not.toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, legacy: false } })).toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, recent: "no" } })).toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, recent: [{ rev: 3 }] } })).toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, recent: [{ rev: 1.5, id: "x" }] } })).toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, recent: [{ rev: 3, id: "x".repeat(17) }] } })).toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, ancestry: [{ branch: "a", atRev: 1, id: "" }] } })).toBeNull();
    // The first ancestry entry may carry the ancestor line's recent writes; no other entry may.
    const hop = (recent: unknown) => ({ branch: "a", atRev: 5, id: "abcd1234", recent });
    const ok = Array.from({ length: MAX_CAMPAIGN_ANCESTOR_RECENT }, (_, i) => ({ rev: 20 - i, id: "abcd1234" }));
    expect(parse({ ...have, stamp: { ...stamp, ancestry: [hop(ok)] } })).not.toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, ancestry: [hop([...ok, { rev: 0, id: "x" }])] } })).toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, ancestry: [hop([{ rev: 5 }])] } })).toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, ancestry: [hop("no")] } })).toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, ancestry: [{ branch: "z", atRev: 6 }, hop(ok)] } })).toBeNull();
    const writes = Array.from({ length: MAX_CAMPAIGN_RECENT }, (_, i) => ({ rev: i, id: "abcd1234" }));
    expect(parse({ ...have, stamp: { ...stamp, recent: writes } })).not.toBeNull();
    expect(parse({ ...have, stamp: { ...stamp, recent: [...writes, { rev: 99, id: "z" }] } })).toBeNull();
  });

  it("a stamp at every cap, with uuid-length ids, still fits one campaign-have", () => {
    const uuid = "123e4567-e89b-42d3-a456-426614174000";
    const stamp = {
      branch: uuid,
      rev: 1234,
      writeId: uuid,
      recent: Array.from({ length: MAX_CAMPAIGN_RECENT }, (_, i) => ({ rev: 1234 - i, id: "abcd1234" })),
      ancestry: Array.from({ length: MAX_CAMPAIGN_ANCESTRY }, (_, i) => ({
        branch: uuid,
        atRev: 1000 + i,
        id: "abcd1234",
      })),
    };
    const have = { v: 1, ch: "room", kind: "campaign-have", runId: uuid, stamp, seatHint: "h4" };
    expect(new TextEncoder().encode(JSON.stringify(have)).length).toBeLessThanOrEqual(MAX_CAMPAIGN_HAVE_BYTES);
    expect(parse(have)).not.toBeNull();
  });
});

describe("the organizer hand-off's log parts: parsing", () => {
  const part = { ch: "pod", kind: "log-handoff", gen: 2, snap: "sn", part: 0, parts: 3, data: "{}" };

  it("reads a part and rejects a bad index or total, an over-long or non-string chunk", () => {
    expect(parse(part)).not.toBeNull();
    expect(parse({ ...part, part: 3 })).toBeNull();
    expect(parse({ ...part, parts: 0, part: 0 })).toBeNull();
    expect(parse({ ...part, parts: MAX_LOG_HANDOFF_PARTS + 1 })).toBeNull();
    expect(parse({ ...part, gen: -1 })).toBeNull();
    expect(parse({ ...part, snap: undefined })).toBeNull();
    expect(parse({ ...part, snap: "" })).toBeNull();
    expect(parse({ ...part, data: 5 })).toBeNull();
    expect(parse({ ...part, data: "x".repeat(MAX_LOG_HANDOFF_CHARS + 1) })).toBeNull();
    expect(parse({ ...part, data: "x".repeat(MAX_LOG_HANDOFF_CHARS) })).not.toBeNull();
  });
});

describe("host succession: parsing", () => {
  const stamp = { gid: "g1", epoch: 0, count: 12, sum: "abc" };

  it("reads host-order and rejects a bad slot, a long, repeated or malformed order", () => {
    expect(parse({ ch: "room", kind: "host-order", slot: "t1", order: ["s1", "s2", "s3"] })).not.toBeNull();
    expect(parse({ ch: "room", kind: "host-order", slot: "@organizer", order: [] })).not.toBeNull();
    expect(parse({ ch: "room", kind: "host-order", slot: "T 1", order: [] })).toBeNull();
    expect(parse({ ch: "room", kind: "host-order", slot: "@other", order: [] })).toBeNull();
    expect(parse({ ch: "room", kind: "host-order", slot: "t1", order: ["a", "b", "c", "d"] })).toBeNull();
    expect(parse({ ch: "room", kind: "host-order", slot: "t1", order: ["a", "a"] })).toBeNull();
    expect(parse({ ch: "room", kind: "host-order", slot: "t1", order: [1] })).toBeNull();
    expect(parse({ ch: "room", kind: "host-order", slot: "t1" })).toBeNull();
  });

  it("reads host-handoff", () => {
    expect(parse({ ch: "room", kind: "host-handoff", slot: "t1", to: "s2" })).not.toBeNull();
    expect(parse({ ch: "room", kind: "host-handoff", slot: "t1", to: "bad seat" })).toBeNull();
    expect(parse({ ch: "room", kind: "host-handoff", slot: "", to: "s2" })).toBeNull();
  });

  it("reads host-claim and rejects a malformed LogStamp, gen or mods", () => {
    const claim = { ch: "room", kind: "host-claim", slot: "t1", gen: 0, stamp, mods: [{ id: "m", version: "1.0" }] };
    expect(parse(claim)).not.toBeNull();
    expect(parse({ ...claim, slot: "BAD" })).toBeNull();
    expect(parse({ ...claim, gen: -1 })).toBeNull();
    expect(parse({ ...claim, gen: 1.5 })).toBeNull();
    expect(parse({ ...claim, stamp: { ...stamp, gid: "" } })).toBeNull();
    expect(parse({ ...claim, stamp: { ...stamp, epoch: "0" } })).toBeNull();
    expect(parse({ ...claim, stamp: { ...stamp, count: -2 } })).toBeNull();
    expect(parse({ ...claim, stamp: { ...stamp, sum: 5 } })).toBeNull();
    expect(parse({ ...claim, stamp: { gid: "g1", epoch: 0, count: 0 } })).toBeNull();
    expect(parse({ ...claim, stamp: null })).toBeNull();
    expect(parse({ ...claim, proof: { at: 10, sum: "s10" } })).not.toBeNull();
    expect(parse({ ...claim, proof: { at: -1, sum: "s10" } })).toBeNull();
    expect(parse({ ...claim, proof: { at: 10, sum: "" } })).toBeNull();
    expect(parse({ ...claim, proof: { at: 10 } })).toBeNull();
    expect(parse({ ...claim, mods: [{ id: "m" }] })).toBeNull();
    expect(parse({ ...claim, mods: undefined })).toBeNull();
  });

  it("reads host-decline with an optional short reason", () => {
    expect(parse({ ch: "room", kind: "host-decline", slot: "t1", gen: 2 })).not.toBeNull();
    expect(parse({ ch: "room", kind: "host-decline", slot: "t1", gen: 2, why: "no-pack" })).not.toBeNull();
    expect(parse({ ch: "room", kind: "host-decline", slot: "t1", gen: 2, why: "x".repeat(33) })).toBeNull();
    expect(parse({ ch: "room", kind: "host-decline", slot: "t1", gen: 2, why: "No pack!" })).toBeNull();
    expect(parse({ ch: "room", kind: "host-decline", slot: "t1", why: "x" })).toBeNull();
  });
});

describe("room names and passwords (#1454)", () => {
  it("cleans a name as a player's name is: NFC, no format characters, nothing visible left is no name", () => {
    expect(cleanRoomName("\u200B")).toBeNull();
    expect(cleanRoomName("\u200B\u202E \u2066")).toBeNull();
    expect(cleanRoomName("Fri\u200Bday  night")).toBe("Friday night");
    expect(cleanRoomName("Cafe\u0301")).toBe("Caf\u00e9");
  });

  it("has one password rule: 64 code points, well-formed, something visible", () => {
    expect(roomPasswordUsable("tesseract")).toBe(true);
    expect(roomPasswordUsable("\u{1F600}".repeat(MAX_ROOM_PASSWORD_LENGTH))).toBe(true);
    expect(roomPasswordTooLong("\u{1F600}".repeat(MAX_ROOM_PASSWORD_LENGTH))).toBe(false);
    expect(roomPasswordTooLong("\u{1F600}".repeat(MAX_ROOM_PASSWORD_LENGTH + 1))).toBe(true);
    expect(roomPasswordUsable("x".repeat(MAX_ROOM_PASSWORD_LENGTH + 1))).toBe(false);
    expect(roomPasswordUsable("   ")).toBe(false);
    expect(roomPasswordUsable("\ud800")).toBe(false);
    expect(roomPasswordUsable("ok\udc00")).toBe(false);
    expect(roomPasswordUsable(7)).toBe(false);
  });

  it("parses a hello only with a ticket in shape and a room-set only with a password in range", () => {
    const hello = (roomTicket: string) =>
      parse({
        ch: "room",
        kind: "hello",
        caps: ["watch"],
        build: { appVersion: "1", contentVersion: "c" },
        roomTicket,
      });
    // A hello carries a ticket, never a password, and only one of the right shape and length.
    expect(hello(`1799999999999.${"A".repeat(43)}`)).not.toBeNull();
    expect(hello("x".repeat(MAX_ROOM_TICKET_LENGTH + 1))).toBeNull();
    expect(hello("not a ticket")).toBeNull();
    expect(hello("\ud800")).toBeNull();
    expect(parse({ ch: "room", kind: "room-set", password: "\ud800" })).toBeNull();
    expect(parse({ ch: "room", kind: "room-set", password: "x".repeat(MAX_ROOM_PASSWORD_LENGTH + 1) })).toBeNull();
    expect(parse({ ch: "room", kind: "room-set", password: "fine" })).not.toBeNull();
  });
});
