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
  const claim = async (s: FakeSocket, over: Record<string, unknown> = {}) =>
    send(s, {
      ch: "room",
      kind: "host-claim",
      slot: "t1",
      gen: 0,
      stamp: { gid: GID, epoch: (await header())!.e, count, sum: `s${Math.floor(count / 10) * 10}` },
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
  /** Holds the next put that touches `key` until `release()` (or `fail()`); `reached` resolves once it is held. */
  const gatePut = (key: string) => {
    const put = storage.put.bind(storage) as (...a: unknown[]) => Promise<unknown>;
    let armed = true;
    let resume!: (ok: boolean) => void;
    let reach!: () => void;
    const reached = new Promise<void>((r) => (reach = r));
    (storage as { put: unknown }).put = (...args: unknown[]) => {
      const keys = typeof args[0] === "string" ? [args[0]] : Object.keys(args[0] as object);
      if (armed && keys.includes(key)) {
        armed = false;
        reach();
        return new Promise((resolve, reject) => {
          resume = (ok) => (ok ? resolve(put(...args)) : reject(new Error("down")));
        });
      }
      return put(...args);
    };
    return { reached, release: () => resume(true), fail: () => resume(false) };
  };
  const puts: string[][] = [];
  const put = storage.put.bind(storage) as (...a: unknown[]) => Promise<unknown>;
  (storage as { put: unknown }).put = (...args: unknown[]) => {
    puts.push(typeof args[0] === "string" ? [args[0]] : Object.keys(args[0] as object));
    return put(...args);
  };
  /** The grace after a host drop (HOST_GRACE_MS), then the alarm: the successor offers start. */
  const pastGrace = async () => {
    clock.now += 60_000;
    await room.alarm(clock.now);
  };
  return {
    room,
    storage,
    clock,
    pastGrace,
    send,
    join,
    h,
    ann,
    bea,
    claim,
    lobbyRow,
    header,
    failPut,
    gatePut,
    puts,
    count,
  };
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

  it("judges a log stamp: same game and epoch, the room's length, checksum agrees; longer only for an unverified tail", () => {
    const room = { gid: "g", epoch: 2, unverified: false, count: 12, checksums: { "0": "a", "10": "b" } };
    const at = (over: object, proof?: { at: number; sum: string }, r: object = room) =>
      judgeStamp({ gid: "g", epoch: 2, count: 12, sum: "b", ...over }, proof, { ...room, ...r });
    expect(at({})).toBe(true);
    expect(at({ sum: "x" })).toBe(false);
    expect(at({ gid: "h" })).toBe(false);
    expect(at({ count: 11 })).toBe(false);
    expect(at({}, undefined, { gid: undefined })).toBe(false);
    // Scenario B: the same length from an older (or newer) epoch is another log.
    expect(at({ epoch: 1 })).toBe(false);
    expect(at({ epoch: 3 })).toBe(false);
    // Scenario A: a verified room's tail is the truth; a longer log is commands it cut back (undone) coming back.
    expect(at({ count: 25, sum: "z" }, { at: 10, sum: "b" })).toBe(false);
    // A woken room (unverified tail) may have lost commands: a longer log that proves the room's checkpoint 10 wins.
    const woken = { unverified: true };
    expect(at({ count: 25, sum: "z" }, undefined, woken)).toBe(false);
    expect(at({ count: 25, sum: "z" }, { at: 10, sum: "b" }, woken)).toBe(true);
    expect(at({ count: 25, sum: "z" }, { at: 10, sum: "nope" }, woken)).toBe(false);
    expect(at({ count: 25, sum: "z" }, { at: 0, sum: "a" }, woken)).toBe(false);
    expect(at({ count: 25, epoch: 1, sum: "z" }, { at: 10, sum: "b" }, woken)).toBe(false);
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
    await t.pastGrace();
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

  it("leaves the old host's seat an ordinary one for the server's admin, and the new host's the room's", async () => {
    const t = await table();
    await t.room.close(t.h);
    await t.pastGrace();
    await t.claim(t.ann);
    const token = t.ann.last("host-token")!.token;
    const seatTokens = [t.ann.last("seat-token")!.token];
    await t.room.close(t.ann);
    const ann = await t.join("Ann", { token, seatTokens });
    expect(ann.attachment?.role).toBe("host");
    await t.room.close(ann);
    const seats = (await t.room.adminView())!.seats;
    expect(seats.map(({ hosts }) => hosts)).toEqual([undefined, "room", undefined]);
    expect(await t.room.adminRemovePerson(t.h.id)).toEqual({ name: "Hosty", closed: false });
    expect(await t.room.adminRemovePerson(ann.id)).toEqual({ name: "Ann", closed: true });
  });

  it("refuses the second of two simultaneous claims: one token, one host-changed, gen up by one", async () => {
    const t = await table();
    await t.room.close(t.h);
    await t.pastGrace();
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
    await t.pastGrace();
    const w = await t.join("Cy");
    await t.claim(w);
    expect(w.refusals).toEqual(["not-eligible"]);
    await t.claim(t.ann, { slot: "t2" });
    const e = (await t.header())!.e;
    await t.claim(t.ann, { stamp: { gid: "other", epoch: e, count: 3, sum: "s3" } });
    await t.claim(t.ann, { stamp: { gid: GID, epoch: e, count: 2, sum: "s2" } });
    await t.claim(t.ann, { stamp: { gid: GID, epoch: e, count: 3, sum: "bad" } });
    expect(t.ann.refusals).toEqual(["no-such-table", "stale-log", "stale-log", "stale-log"]);
    await t.claim(t.ann, { mods: [] });
    expect(t.ann.refusals.at(-1)).toBe("mods-mismatch");
    expect(t.ann.of("host-token")).toEqual([]);
    expect((await t.lobbyRow())!.hosting!.t1).toMatchObject({ gen: 0 }); // only the vacancy, no hand-over
  });

  it("refuses a claimant on another build", async () => {
    const t = await table();
    // The host rebuilt on another version while the table played: the lobby says so, and Ann is still on the old one.
    (t.room as unknown as { lobby: { settings: { appVersion: string } } }).lobby.settings.appVersion = "2.0.0";
    await t.room.close(t.h);
    await t.pastGrace();
    const cy = t.ann;
    await t.claim(cy);
    expect(cy.refusals).toEqual(["build-mismatch"]);
    expect(cy.of("host-token")).toEqual([]);
  });

  it("accepts a longer log that proves the room's checkpoint (the room woke and lost its tail)", async () => {
    const t = await table({ count: 10 });
    await t.room.close(t.h);
    await t.pastGrace();
    // A woken room has not confirmed its tail in this lifetime (P7 sets this flag on wake).
    (t.room as unknown as { tables: Map<string, { unverified: boolean }> }).tables.get("t1")!.unverified = true;
    await t.claim(t.ann, { stamp: { gid: GID, epoch: (await t.header())!.e, count: 14, sum: "s10" } });
    // The room is unverified, so the offer is in collect mode: the claim is ranked when the window ends.
    t.clock.now += 3_000;
    await t.room.alarm(t.clock.now);
    // Its own checkpoint (10) is the room's: s10 agrees, the tail past it is the claimant's.
    expect(t.ann.of("host-token")).toHaveLength(1);
    // The carrier names the claimed count (14), not the room's 10: followers keep their longer copies until the winner
    // has published its log.
    expect(t.bea.last("rewind")).toMatchObject({ to: 14 });
  });

  it("refuses a claimant whose log the room has cut back (Scenario A: undone commands re-uploaded) or another epoch (B)", async () => {
    const t = await table({ count: 5 });
    await t.send(t.h, { ch: "game", kind: "rewind", table: "t1", to: 3 });
    const epoch = (await t.header())!.e;
    expect(epoch).toBeGreaterThan(0);
    await t.room.close(t.h);
    await t.pastGrace();
    // A: the claimant still has the five commands the host undid, at the room's own epoch: the room's tail is verified.
    await t.claim(t.ann, { stamp: { gid: GID, epoch, count: 5, sum: "s0" } });
    // B: the same length as the room's, from the epoch before the cut.
    await t.claim(t.ann, { stamp: { gid: GID, epoch: epoch - 1, count: 3, sum: "s0" } });
    expect(t.ann.refusals).toEqual(["stale-log", "stale-log"]);
    expect(t.ann.of("host-token")).toEqual([]);
    // The room's own log, at its epoch, is accepted.
    await t.claim(t.ann, { stamp: { gid: GID, epoch, count: 3, sum: "s0" } });
    expect(t.ann.of("host-token")).toHaveLength(1);
  });

  it("never serves the new epoch before the commit lands: a welcome during a failing put still says E", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-order", slot: "t1", order: ["s2"] });
    await t.room.close(t.h);
    await t.pastGrace();
    const epoch = (await t.header())!.e;
    const gate = t.gatePut("t1:header");
    const claim = t.claim(t.ann);
    await gate.reached;
    // The new epoch is built into the stored row only: what a welcome or an answer reads is still E.
    const mem = (t.room as unknown as { tables: Map<string, { epoch: number }> }).tables.get("t1")!;
    expect(mem.epoch).toBe(epoch);
    gate.fail();
    await claim;
    expect(t.ann.refusals).toEqual(["not-saved"]);
    expect((await t.header())!.e).toBe(epoch);
    expect(mem.epoch).toBe(epoch);
  });

  it("refuses the old host's batch that is in flight while the commit is pending and after it lands", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    const gate = t.gatePut("lobby");
    const claim = t.claim(t.ann);
    await gate.reached;
    // The offer is gone from memory and the put is pending: the old host is still connected and still the host.
    await t.send(t.h, {
      ch: "game",
      kind: "commands",
      table: "t1",
      from: 3,
      commands: [{ n: 3 }],
      checksums: sums(3, 4),
    });
    expect(t.h.refusals).toEqual(["handing-over"]);
    gate.release();
    await claim;
    expect(t.ann.of("host-token")).toHaveLength(1);
    expect(t.room.logLength()).toBe(3);
    expect(t.bea.of("commands").filter((m) => m.from === 3)).toEqual([]);
  });

  it("refuses a batch that passed its checks before the commit and resumes after it", async () => {
    const t = await table();
    t.clock.now += 3_700_000; // the next host message writes the host stamp: a put the batch waits on
    const stamp = t.gatePut("meta");
    const batch = t.send(t.h, {
      ch: "game",
      kind: "commands",
      table: "t1",
      from: 3,
      commands: [{ n: 3 }],
      checksums: sums(3, 4),
    });
    // The batch is past its door (host, no freeze) and waits on the host stamp's write; the hand-over commits meanwhile.
    await stamp.reached;
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    await t.claim(t.ann);
    expect(t.ann.of("host-token")).toHaveLength(1);
    stamp.release();
    await batch;
    expect(t.h.refusals).toEqual(["not-allowed"]);
    expect(t.room.logLength()).toBe(3);
    expect(t.bea.of("commands").filter((m) => m.from === 3)).toEqual([]);
  });

  it("lets a refusal through the freeze, holds an acceptance, and delivers it in order when a planned offer is declined", async () => {
    const t = await table();
    await t.send(t.bea, { ch: "game", kind: "propose", table: "t1", command: { type: "pass" }, base: 3, pid: 1 });
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    await t.send(t.h, { ch: "game", kind: "proposal-accepted", table: "t1", to: t.bea.id, base: 3, pid: 1 });
    await t.send(t.h, { ch: "game", kind: "proposal-accepted", table: "t1", to: t.bea.id, base: 3, pid: 2 });
    await t.send(t.h, {
      ch: "game",
      kind: "proposal-refused",
      table: "t1",
      to: t.bea.id,
      base: 3,
      pid: 3,
      reason: "stale",
    });
    expect(t.h.refusals).toEqual([]);
    // The refusal went through at once; the acceptances wait for the offer's end.
    expect(t.bea.of("proposal-refused")).toHaveLength(1);
    expect(t.bea.of("proposal-accepted")).toEqual([]);
    const asked = t.h.of("resend").length;
    await t.send(t.ann, { ch: "room", kind: "host-decline", slot: "t1", gen: 0 });
    expect(t.bea.of("proposal-accepted").map((m) => m.pid)).toEqual([1, 2]);
    expect(t.h.of("resend")).toHaveLength(asked + 1);
    expect(t.h.last("resend")).toMatchObject({ from: 3 });
    // A refused claim of the planned offer ends it too, and the host is asked again.
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    await t.send(t.h, { ch: "game", kind: "proposal-accepted", table: "t1", to: t.bea.id, base: 3, pid: 4 });
    expect(t.bea.of("proposal-accepted")).toHaveLength(2);
    await t.claim(t.ann, { mods: [] });
    expect(t.h.of("resend")).toHaveLength(asked + 2);
    expect(t.bea.of("proposal-accepted").map((m) => m.pid)).toEqual([1, 2, 4]);
  });

  it("drops the held acceptances when the hand-over commits: the seat hears only the epoch carrier", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    await t.send(t.h, { ch: "game", kind: "proposal-accepted", table: "t1", to: t.bea.id, base: 3, pid: 1 });
    await t.claim(t.ann);
    expect(t.ann.of("host-token")).toHaveLength(1);
    expect(t.bea.of("proposal-accepted")).toEqual([]);
    expect(t.bea.last("rewind")).toMatchObject({ to: 3 });
    // A later decline-style thaw has nothing left to deliver.
    const held = (t.room as unknown as { heldAcceptances: Map<string, unknown[]> }).heldAcceptances;
    expect(held.has("t1")).toBe(false);
  });

  it("a hand-over commit waits for a rewind parked on a storage delete: the rewind completes, the claim is stale, and a reload serves the same log", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-order", slot: "t1", order: ["s2"] });
    // Park the rewind on its tail delete.
    const del = t.storage.delete.bind(t.storage) as (...a: unknown[]) => Promise<unknown>;
    let resume!: () => void;
    let reach!: () => void;
    const reached = new Promise<void>((r) => (reach = r));
    let armed = true;
    (t.storage as { delete: unknown }).delete = (...args: unknown[]) => {
      const keys = Array.isArray(args[0]) ? (args[0] as string[]) : [args[0] as string];
      if (armed && keys.some((k) => k.endsWith("tail"))) {
        armed = false;
        reach();
        return new Promise((resolve) => (resume = () => resolve(del(...args))));
      }
      return del(...args);
    };
    const rewind = t.send(t.h, { ch: "game", kind: "rewind", table: "t1", to: 1 });
    await reached;
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    // The claim fences the table, then waits for the rewind in flight (it cannot be refused half way).
    const claiming = t.claim(t.ann);
    for (let n = 0; n < 20; n++) await Promise.resolve();
    expect(t.ann.of("host-token")).toEqual([]);
    resume();
    await rewind;
    await claiming;
    // The rewind ran to its end; the claim was judged on the log it moved, so it is stale and no token went out.
    expect(t.h.refusals).toEqual([]);
    expect(t.room.logLength()).toBe(1);
    expect(t.ann.of("host-token")).toEqual([]);
    expect(t.ann.refusals).toEqual(["stale-log"]);
    // Evicted and reloaded over the same storage: the room serves exactly the log memory held, not a truncated one.
    const fresh = new GameRoomLogic(
      t.storage,
      { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024, hostMigration: true },
      () => 1_000,
    );
    const watcher = new FakeSocket();
    await fresh.message(
      watcher,
      JSON.stringify({ v: 1, ch: "room", kind: "hello", caps: ["watch", "chat", "seats"], name: "W", build: BUILD }),
    );
    expect(fresh.logLength()).toBe(1);
  });

  it("a rewind that fails part way is repaired before a hand-over commits, so a reload serves the whole log", async () => {
    const t = await table({ count: 45 });
    await t.send(t.h, { ch: "room", kind: "host-order", slot: "t1", order: ["s2"] });
    // The rewind's chunk delete fails after removing the rows: memory keeps all 45 commands, storage lost its chunks.
    const del = t.storage.delete.bind(t.storage) as (...a: unknown[]) => Promise<unknown>;
    let armed = true;
    (t.storage as { delete: unknown }).delete = (...args: unknown[]) => {
      const keys = Array.isArray(args[0]) ? (args[0] as string[]) : [args[0] as string];
      if (armed && keys.some((k) => !k.endsWith("tail"))) {
        armed = false;
        return del(...args).then(() => Promise.reject(new Error("delete failed after removing the row")));
      }
      return del(...args);
    };
    await t.send(t.h, { ch: "game", kind: "rewind", table: "t1", to: 5 }).catch(() => undefined);
    expect(t.room.logLength()).toBe(45);
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    await t.claim(t.ann);
    // The commit rewrote the rows from memory first, then handed over.
    expect(t.ann.of("host-token")).toHaveLength(1);
    const fresh = new GameRoomLogic(
      t.storage,
      { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024, hostMigration: true },
      () => 1_000,
    );
    const watcher = new FakeSocket();
    await fresh.message(
      watcher,
      JSON.stringify({ v: 1, ch: "room", kind: "hello", caps: ["watch", "chat", "seats"], name: "W", build: BUILD }),
    );
    expect(fresh.logLength()).toBe(45);
  });

  it("refuses a hand-over while a replacement log is unsaved, so a reload never serves a staged log without its rows", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-order", slot: "t1", order: ["s2"] });
    // The same game's repair: five commands, whose header put fails (the staged rows are written, the switch is not).
    t.failPut("t1:header");
    await t
      .send(t.h, {
        ch: "game",
        kind: "log",
        table: "t1",
        header: { h: 1 },
        gid: GID,
        commands: Array.from({ length: 5 }, (_, i) => ({ n: i })),
        checksums: { "0": "s0", ...sums(0, 5) },
      })
      .catch(() => undefined);
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    await t.claim(t.ann);
    expect(t.ann.of("host-token")).toEqual([]);
    expect(t.bea.of("host-changed")).toEqual([]);
    // Evicted and reloaded: the stored game is still the committed one, whole.
    const fresh = new GameRoomLogic(
      t.storage,
      { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024, hostMigration: true },
      () => 1_000,
    );
    const watcher = new FakeSocket();
    await fresh.message(
      watcher,
      JSON.stringify({ v: 1, ch: "room", kind: "hello", caps: ["watch", "chat", "seats"], name: "W", build: BUILD }),
    );
    expect(fresh.logLength()).toBe(3);
  });

  for (const key of ["lobby", "t1:header"]) {
    it(`rolls back when the put of ${key} fails: not-saved, no token, old token valid, epoch unchanged, a retry commits`, async () => {
      const t = await table();
      await t.send(t.h, { ch: "room", kind: "host-order", slot: "t1", order: ["s2"] });
      await t.room.close(t.h);
      await t.pastGrace();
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
      await t.pastGrace();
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
    await t.pastGrace();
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
