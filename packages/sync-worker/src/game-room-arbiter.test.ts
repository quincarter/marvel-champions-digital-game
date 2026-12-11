/** Host succession, the arbiter, commit and demote (#884, docs/host-migration.md P5). */
import { describe, expect, it } from "vitest";
import { GameRoomLogic, sha256Hex, type RoomSocket } from "./game-room.js";
import { claimBasis, judgeStamp, modsCovered, withHandOver, withOffer, withoutOffer } from "./game-room-hosting.js";
import type { Participant, RoomBuild, ServerMessage } from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD: RoomBuild = { appVersion: "1.2.3", contentVersion: "c9" };
const GID = "g1";

class FakeSocket implements RoomSocket {
  readonly sent: ServerMessage[] = [];
  closed: { code: number | undefined; reason: string | undefined } | null = null;
  attachment: Participant | null = null;
  send(text: string) {
    this.sent.push(JSON.parse(text) as ServerMessage);
  }
  close(code?: number, reason?: string) {
    this.closed = { code, reason };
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
  of<K extends string>(kind: K) {
    return this.sent.filter((m) => m.kind === kind) as Extract<ServerMessage, { kind: K }>[];
  }
  last<K extends string>(kind: K) {
    return this.of(kind).at(-1);
  }
  get id() {
    return this.attachment!.id;
  }
  get refusals() {
    return this.of("refused").map((m) => m.reason);
  }
}

/** Every `commands` frame carries a checksum at each count, as the client's harness does. */
const sums = (from: number, to: number): Record<string, string> =>
  Object.fromEntries(Array.from({ length: to - from }, (_, i) => [String(from + i + 1), `s${from + i + 1}`]));

async function table({ hostMigration = true, count = 3 }: { hostMigration?: boolean; count?: number } = {}) {
  const storage = new MemoryStorage();
  const clock = { now: 1_000 };
  const limits = { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024, hostMigration };
  const room = new GameRoomLogic(storage, limits, () => clock.now);
  await room.create(await sha256Hex(TOKEN), clock.now, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const send = (s: RoomSocket, m: unknown) => room.message(s, JSON.stringify({ v: 1, ...(m as object) }));
  const join = async (name: string, extra: { token?: string; build?: RoomBuild; seatTokens?: string[] } = {}) => {
    const s = new FakeSocket();
    await send(s, {
      ch: "room",
      kind: "hello",
      caps: ["watch", "chat", "seats", "succession"],
      name,
      build: extra.build ?? BUILD,
      ...(extra.token ? { token: extra.token } : {}),
      ...(extra.seatTokens ? { seatTokens: extra.seatTokens } : {}),
    });
    return s;
  };
  const h = await join("Hosty", { token: TOKEN });
  await send(h, {
    ch: "room",
    kind: "lobby-set",
    settings: { askToSit: true, mods: [{ id: "m", version: "1" }] },
    seats: ["s1", "s2", "s3"].map((id) => ({ id, label: `Hero ${id}` })),
  });
  await send(h, { ch: "room", kind: "seat-assign", seat: "s1", participant: h.id });
  const ann = await join("Ann");
  const bea = await join("Bea");
  await send(h, { ch: "room", kind: "seat-assign", seat: "s2", participant: ann.id });
  await send(h, { ch: "room", kind: "seat-assign", seat: "s3", participant: bea.id });
  await send(h, { ch: "game", kind: "start", table: "t1", header: { h: 1 }, gid: GID });
  if (count > 0) {
    await send(h, {
      ch: "game",
      kind: "commands",
      table: "t1",
      from: 0,
      commands: Array.from({ length: count }, (_, i) => ({ n: i })),
      checksums: { "0": "s0", ...sums(0, count) },
    });
  }
  const claim = (s: FakeSocket, over: Record<string, unknown> = {}) =>
    send(s, {
      ch: "room",
      kind: "host-claim",
      slot: "t1",
      gen: 0,
      stamp: { gid: GID, epoch: 0, count, sum: `s${Math.floor(count / 10) * 10}` },
      mods: [{ id: "m", version: "1" }],
      ...over,
    });
  const lobbyRow = () =>
    storage.get<{ hosting?: Record<string, { gen: number; tokenHash?: string; offer?: unknown; tried?: unknown[] }> }>(
      "lobby",
    );
  const header = () => storage.get<{ e: number }>("t1:header");
  /** Fails the next put that touches `key`. */
  const failPut = (key: string) => {
    const put = storage.put.bind(storage) as (...a: unknown[]) => Promise<unknown>;
    let armed = true;
    (storage as { put: unknown }).put = (...args: unknown[]) => {
      const keys = typeof args[0] === "string" ? [args[0]] : Object.keys(args[0] as object);
      if (armed && keys.includes(key)) {
        armed = false;
        return Promise.reject(new Error("down"));
      }
      return put(...args);
    };
  };
  const puts: string[][] = [];
  const put = storage.put.bind(storage) as (...a: unknown[]) => Promise<unknown>;
  (storage as { put: unknown }).put = (...args: unknown[]) => {
    puts.push(typeof args[0] === "string" ? [args[0]] : Object.keys(args[0] as object));
    return put(...args);
  };
  return { room, storage, clock, send, join, h, ann, bea, claim, lobbyRow, header, failPut, puts, count };
}

describe("the arbiter's pure checks", () => {
  it("accepts a claim on an open offer for its seat, or a slot without a connected host, and refuses the rest", () => {
    const offer = { seat: "s2", until: 100, planned: true as const };
    const row = { gen: 0, offer };
    expect(claimBasis(row, true, ["s2"], 50)).toEqual({ ok: true, seat: "s2" });
    expect(claimBasis(row, true, ["s3"], 50)).toEqual({ ok: false, reason: "not-eligible" });
    expect(claimBasis(row, true, ["s2"], 100)).toEqual({ ok: false, reason: "host-present" });
    expect(claimBasis(undefined, false, ["s3", "s2"], 0)).toEqual({ ok: true, seat: "s3" });
    expect(claimBasis(undefined, false, [], 0)).toEqual({ ok: false, reason: "not-eligible" });
    // Just after a hand-over its host has the reattach window; after it, or once connected, the slot is open or held.
    expect(claimBasis({ gen: 1, reattachUntil: 50 }, false, ["s3"], 10)).toEqual({ ok: false, reason: "claimed" });
    expect(claimBasis({ gen: 1, reattachUntil: 50 }, false, ["s3"], 50)).toEqual({ ok: true, seat: "s3" });
    expect(claimBasis({ gen: 0, offer: { seat: "s2", until: 100, collect: true } }, true, ["s3"], 0)).toEqual({
      ok: true,
      seat: "s3",
    });
  });

  it("checks mods by id and version", () => {
    expect(
      modsCovered(
        [{ id: "m", version: "1" }],
        [
          { id: "m", version: "1" },
          { id: "x", version: "2" },
        ],
      ),
    ).toBe(true);
    expect(modsCovered([{ id: "m", version: "1" }], [{ id: "m", version: "2" }])).toBe(false);
    expect(modsCovered([], [])).toBe(true);
  });

  it("judges a log stamp: same game, not shorter, checksum agrees, a longer log proves the room's checkpoint", () => {
    const room = { gid: "g", count: 12, checksums: { "0": "a", "10": "b" } };
    expect(judgeStamp({ gid: "g", count: 12, sum: "b" }, undefined, room)).toBe(true);
    expect(judgeStamp({ gid: "g", count: 12, sum: "x" }, undefined, room)).toBe(false);
    expect(judgeStamp({ gid: "h", count: 12, sum: "b" }, undefined, room)).toBe(false);
    expect(judgeStamp({ gid: "g", count: 11, sum: "b" }, undefined, room)).toBe(false);
    expect(judgeStamp({ gid: "g", count: 12, sum: "b" }, undefined, { ...room, gid: undefined })).toBe(false);
    // A longer log: its checkpoint (20) is past the room's, so only the proof at 10 can vouch for it.
    expect(judgeStamp({ gid: "g", count: 25, sum: "z" }, undefined, room)).toBe(false);
    expect(judgeStamp({ gid: "g", count: 25, sum: "z" }, { at: 10, sum: "b" }, room)).toBe(true);
    expect(judgeStamp({ gid: "g", count: 25, sum: "z" }, { at: 10, sum: "nope" }, room)).toBe(false);
    expect(judgeStamp({ gid: "g", count: 25, sum: "z" }, { at: 0, sum: "a" }, room)).toBe(false);
  });

  it("changes the row: offer on and off, tried once per seat, a hand-over bumps gen and clears the vacancy", () => {
    const planned = withOffer(undefined, "t1", { seat: "s2", until: 5, planned: true }, "s1");
    expect(planned.t1).toMatchObject({ gen: 0, hostSeat: "s1", offer: { seat: "s2" } });
    const declined = withoutOffer(planned, "t1", { seat: "s2", why: "no-pack" });
    expect(declined.t1).toEqual({ gen: 0, hostSeat: "s1", tried: [{ seat: "s2", why: "no-pack" }] });
    expect(withoutOffer(declined, "t1", { seat: "s2", why: "again" }).t1!.tried).toHaveLength(1);
    expect(withoutOffer(undefined, "t1")).toEqual({});
    const done = withHandOver(
      {
        t1: { gen: 4, order: ["s3"], vacantAt: 9, offer: { seat: "s2", until: 1 }, tried: [{ seat: "s3", why: "x" }] },
      },
      "t1",
      "hash",
      "s2",
      77,
    );
    expect(done.t1).toEqual({ gen: 5, order: ["s3"], tokenHash: "hash", hostSeat: "s2", reattachUntil: 77 });
  });
});

describe("host-claim: the arbiter and the commit", () => {
  it("commits a co-host's claim after the host dropped: one atomic put, token after it, demote, rewind and bookkeeping", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-order", slot: "t1", order: ["s2"] });
    // A proposal result held for Bea's seat belongs to the old generation.
    await t.send(t.bea, { ch: "game", kind: "propose", table: "t1", command: { type: "pass" }, base: 3, pid: 1 });
    await t.send(t.h, { ch: "game", kind: "proposal-accepted", table: "t1", to: t.bea.id, base: 3, pid: 1 });
    const epoch = (await t.header())!.e;
    await t.room.close(t.h);
    t.puts.length = 0;

    await t.claim(t.ann);
    expect(t.ann.refusals).toEqual([]);
    expect(t.ann.of("host-token")).toHaveLength(1);
    // One put held the lobby row and the header; no other put carried either.
    expect(t.puts.filter((keys) => keys.includes("lobby") || keys.includes("t1:header"))).toEqual([
      ["lobby", "t1:header"],
    ]);
    const token = t.ann.last("host-token")!.token;
    expect(token).toHaveLength(32);
    expect((await t.lobbyRow())!.hosting!.t1).toMatchObject({
      gen: 1,
      tokenHash: await sha256Hex(token),
      hostSeat: "s2",
      order: ["s2"],
    });
    expect(JSON.stringify(await t.lobbyRow())).not.toContain(token);
    expect((await t.header())!.e).toBe(epoch + 1);
    // Everyone is told once; the token goes to the claimant alone.
    for (const s of [t.ann, t.bea])
      expect(s.of("host-changed")).toEqual([
        expect.objectContaining({ slot: "t1", gen: 1, host: t.ann.id, hostSeat: "s2" }),
      ]);
    expect(t.bea.of("host-token")).toEqual([]);
    expect(t.bea.last("host-state")).toMatchObject({ gen: 1, state: "present", hostSeat: "s2" });
    expect(t.bea.last("rewind")).toMatchObject({ table: "t1", to: 3, epoch: epoch + 1 });
    // Bea's held result is gone: reconnecting does not bring the old generation's acceptance back.
    const tokens = t.bea.of("seat-token").map((m) => m.token);
    const back = await t.join("Bea", { seatTokens: tokens });
    expect(back.of("proposal-accepted")).toEqual([]);

    // The new host says hello with the minted token and hosts the table; the original token no longer does.
    const fresh = await t.join("Ann", { token, seatTokens: t.ann.of("seat-token").map((m) => m.token) });
    expect(fresh.last("welcome")!.you).toMatchObject({ role: "host", table: "t1" });
    const old = await t.join("Hosty", { token: TOKEN });
    expect(old.last("welcome")!.you.role).toBe("watcher");
    expect(fresh.closed).toBeNull();
  });

  it("demotes a connected old host to a guest: it hears host-changed, its late batch is refused, its token is revoked", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    await t.claim(t.ann);
    expect(t.ann.of("host-token")).toHaveLength(1);
    expect(t.h.of("host-changed")).toHaveLength(1);
    // It was left out of the epoch carrier: it swaps to a guest session and reads the log afresh.
    expect(t.h.of("rewind")).toEqual([]);
    const roster = t.ann.last("roster")!.participants;
    expect(roster.find((p) => p.id === t.h.id)!.role).toBe("watcher");
    await t.send(t.h, {
      ch: "game",
      kind: "commands",
      table: "t1",
      from: 3,
      commands: [{ n: 3 }],
      checksums: sums(3, 4),
    });
    expect(t.h.refusals).toEqual(["not-allowed"]);
    const again = await t.join("Hosty", { token: TOKEN });
    expect(again.last("welcome")!.you.role).toBe("watcher");
  });

  it("refuses the second of two simultaneous claims: one token, one host-changed, gen up by one", async () => {
    const t = await table();
    await t.room.close(t.h);
    await Promise.all([t.claim(t.ann), t.claim(t.bea)]);
    const winners = [t.ann, t.bea].filter((s) => s.of("host-token").length > 0);
    const losers = [t.ann, t.bea].filter((s) => s.of("host-token").length === 0);
    expect(winners).toHaveLength(1);
    expect(losers[0]!.refusals).toEqual(["claimed"]);
    expect(winners[0]!.refusals).toEqual([]);
    expect(t.ann.of("host-changed")).toHaveLength(1);
    expect((await t.lobbyRow())!.hosting!.t1!.gen).toBe(1);
    // The loser may claim again only against the new generation, and a host is then present.
    await t.claim(losers[0]!, { gen: 1 });
    expect(losers[0]!.refusals).toEqual(["claimed", "claimed"]);
    expect(losers[0]!.of("host-token")).toEqual([]);
    // Once the new host is connected the slot has a host.
    const token = winners[0]!.last("host-token")!.token;
    await t.join("Win", { token, seatTokens: winners[0]!.of("seat-token").map((m) => m.token) });
    await t.claim(losers[0]!, { gen: 1 });
    expect(losers[0]!.refusals.at(-1)).toBe("host-present");
  });

  it("refuses while the host is connected and no offer is open", async () => {
    const t = await table();
    await t.claim(t.ann);
    expect(t.ann.refusals).toEqual(["host-present"]);
    expect((await t.lobbyRow())!.hosting).toBeUndefined();
  });

  it("refuses a watcher, the host itself, a missing table and a stale or foreign log", async () => {
    const t = await table();
    await t.room.close(t.h);
    const w = await t.join("Cy");
    await t.claim(w);
    expect(w.refusals).toEqual(["not-eligible"]);
    await t.claim(t.ann, { slot: "t2" });
    await t.claim(t.ann, { stamp: { gid: "other", epoch: 0, count: 3, sum: "s3" } });
    await t.claim(t.ann, { stamp: { gid: GID, epoch: 0, count: 2, sum: "s2" } });
    await t.claim(t.ann, { stamp: { gid: GID, epoch: 0, count: 3, sum: "bad" } });
    expect(t.ann.refusals).toEqual(["no-such-table", "stale-log", "stale-log", "stale-log"]);
    await t.claim(t.ann, { mods: [] });
    expect(t.ann.refusals.at(-1)).toBe("mods-mismatch");
    expect(t.ann.of("host-token")).toEqual([]);
    expect((await t.lobbyRow())!.hosting).toBeUndefined();
  });

  it("refuses a claimant on another build", async () => {
    const t = await table();
    // The host rebuilt on another version while the table played: the lobby says so, and Ann is still on the old one.
    (t.room as unknown as { lobby: { settings: { appVersion: string } } }).lobby.settings.appVersion = "2.0.0";
    await t.room.close(t.h);
    const cy = t.ann;
    await t.claim(cy);
    expect(cy.refusals).toEqual(["build-mismatch"]);
    expect(cy.of("host-token")).toEqual([]);
  });

  it("accepts a longer log that proves the room's checkpoint (the room woke and lost its tail)", async () => {
    const t = await table({ count: 10 });
    await t.room.close(t.h);
    await t.claim(t.ann, { stamp: { gid: GID, epoch: 0, count: 14, sum: "s10" } });
    // Its own checkpoint (10) is the room's: s10 agrees, the tail past it is the claimant's.
    expect(t.ann.of("host-token")).toHaveLength(1);
    expect(t.bea.last("rewind")).toMatchObject({ to: 10 });
  });

  for (const key of ["lobby", "t1:header"]) {
    it(`rolls back when the put of ${key} fails: not-saved, no token, old token valid, epoch unchanged, a retry commits`, async () => {
      const t = await table();
      await t.send(t.h, { ch: "room", kind: "host-order", slot: "t1", order: ["s2"] });
      await t.room.close(t.h);
      const epoch = (await t.header())!.e;
      const rowBefore = JSON.stringify(await t.lobbyRow());
      t.failPut(key);
      await t.claim(t.ann);
      expect(t.ann.refusals).toEqual(["not-saved"]);
      expect(t.ann.of("host-token")).toEqual([]);
      expect(t.bea.of("host-changed")).toEqual([]);
      expect(JSON.stringify(await t.lobbyRow())).toBe(rowBefore);
      expect((await t.header())!.e).toBe(epoch);
      // Memory went back too: the old token still hosts, and the epoch it serves is the old one.
      const back = await t.join("Hosty", { token: TOKEN });
      expect(back.last("welcome")!.you.role).toBe("host");
      await t.room.close(back);
      await t.claim(t.ann);
      expect(t.ann.of("host-token")).toHaveLength(1);
      expect((await t.header())!.e).toBe(epoch + 1);
      expect(t.bea.last("rewind")).toMatchObject({ epoch: epoch + 1 });
      expect((await t.lobbyRow())!.hosting!.t1!.gen).toBe(1);
    });
  }
});

describe("host-handoff and host-decline: the planned hand-over", () => {
  it("freezes proposals and the host's batches from the offer until it ends, and a decline thaws them", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    expect(t.h.refusals).toEqual([]);
    expect(t.ann.of("host-offer")).toEqual([
      expect.objectContaining({ slot: "t1", gen: 0, count: 3, gid: GID, epoch: (await t.header())!.e }),
    ]);
    expect(t.bea.of("host-offer")).toEqual([]);
    expect(t.bea.last("host-state")).toMatchObject({ state: "handing-over", gen: 0 });

    const proposals = t.h.of("proposal").length;
    await t.send(t.bea, { ch: "game", kind: "propose", table: "t1", command: { type: "pass" }, base: 3, pid: 5 });
    expect(t.bea.refusals).toEqual(["handing-over"]);
    expect(t.bea.last("refused")).toMatchObject({ pid: 5 });
    expect(t.h.of("proposal")).toHaveLength(proposals);
    await t.send(t.h, {
      ch: "game",
      kind: "commands",
      table: "t1",
      from: 3,
      commands: [{ n: 3 }],
      checksums: sums(3, 4),
    });
    expect(t.h.refusals).toEqual(["handing-over"]);
    expect(t.bea.of("commands").filter((m) => m.from === 3)).toEqual([]);
    expect(t.bea.closed).toBeNull();

    // A second hand-off while one is open, and a decline by someone who was not offered.
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s3" });
    expect(t.h.refusals).toEqual(["handing-over", "handing-over"]);
    await t.send(t.bea, { ch: "room", kind: "host-decline", slot: "t1", gen: 0 });
    expect(t.bea.refusals.at(-1)).toBe("not-eligible");

    await t.send(t.ann, { ch: "room", kind: "host-decline", slot: "t1", gen: 0, why: "no-pack" });
    expect(t.bea.last("host-state")).toMatchObject({ state: "present", gen: 0 });
    expect((await t.lobbyRow())!.hosting!.t1).toEqual({ gen: 0, hostSeat: "s1" });
    await t.send(t.h, {
      ch: "game",
      kind: "commands",
      table: "t1",
      from: 3,
      commands: [{ n: 3 }],
      checksums: sums(3, 4),
    });
    expect(t.bea.last("commands")).toMatchObject({ from: 3 });
    await t.send(t.bea, { ch: "game", kind: "propose", table: "t1", command: { type: "pass" }, base: 4 });
    expect(t.h.of("proposal")).toHaveLength(proposals + 1);
  });

  it("lets only the offered seat claim a planned offer, and a refused claim of it ends the freeze", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    await t.claim(t.bea);
    expect(t.bea.refusals).toEqual(["not-eligible"]);
    await t.claim(t.ann, { mods: [] });
    expect(t.ann.refusals).toEqual(["mods-mismatch"]);
    expect(t.bea.last("host-state")).toMatchObject({ state: "present" });
    // A planned hand-over that was turned down records no tried seat.
    expect((await t.lobbyRow())!.hosting!.t1!.tried).toBeUndefined();
    await t.send(t.h, {
      ch: "game",
      kind: "commands",
      table: "t1",
      from: 3,
      commands: [{ n: 3 }],
      checksums: sums(3, 4),
    });
    expect(t.h.refusals.filter((r) => r === "handing-over")).toEqual([]);
  });

  it("an offer past its deadline no longer freezes anything or admits a claim", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    t.clock.now += 20_001;
    await t.send(t.bea, { ch: "game", kind: "propose", table: "t1", command: { type: "pass" }, base: 3 });
    expect(t.bea.refusals).toEqual([]);
    await t.claim(t.ann);
    expect(t.ann.refusals).toEqual(["host-present"]);
  });

  it("refuses a hand-off by a guest, to the host's own seat, to a seat nobody holds, and without a game", async () => {
    const t = await table();
    await t.send(t.ann, { ch: "room", kind: "host-handoff", slot: "t1", to: "s3" });
    expect(t.ann.refusals).toEqual(["not-allowed"]);
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s1" });
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s9" });
    expect(t.h.refusals).toEqual(["not-eligible", "no-such-seat"]);
    await t.room.close(t.bea);
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s3" });
    expect(t.h.refusals.at(-1)).toBe("not-eligible");
  });

  it("rolls the offer back when its save fails: no offer sent, no freeze", async () => {
    const t = await table();
    t.failPut("lobby");
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    expect(t.h.refusals).toEqual(["not-saved"]);
    expect(t.ann.of("host-offer")).toEqual([]);
    await t.send(t.bea, { ch: "game", kind: "propose", table: "t1", command: { type: "pass" }, base: 3 });
    expect(t.bea.refusals).toEqual([]);
  });
});

describe("without hostMigration", () => {
  it("refuses every host-* message and changes nothing", async () => {
    const t = await table({ hostMigration: false });
    await t.room.close(t.h);
    await t.claim(t.ann);
    await t.send(t.ann, { ch: "room", kind: "host-decline", slot: "t1", gen: 0 });
    await t.send(t.ann, { ch: "room", kind: "host-handoff", slot: "t1", to: "s3" });
    expect(t.ann.refusals).toEqual(["not-allowed", "not-allowed", "not-allowed"]);
    expect(await t.lobbyRow()).not.toHaveProperty("hosting");
    expect(t.ann.of("host-token")).toEqual([]);
  });

  it("never freezes: a planned offer cannot exist, and proposals reach the host", async () => {
    const t = await table({ hostMigration: false });
    await t.send(t.bea, { ch: "game", kind: "propose", table: "t1", command: { type: "pass" }, base: 3 });
    expect(t.bea.refusals).toEqual([]);
    expect(t.h.of("proposal")).toHaveLength(1);
  });
});
