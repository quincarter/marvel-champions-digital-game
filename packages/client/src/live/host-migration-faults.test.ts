/**
 * Host migration scenarios (#884, docs/host-migration.md P5) through the fault harness: the real room, publishers and
 * feeds over a wire that drops, and a storage that can fail. Each asserts what was SENT, what was durably SAVED and what
 * every watcher APPLIED. The room's own arbiter cases are in `sync-worker/src/game-room-arbiter.test.ts`.
 */
import { describe, expect, it } from "vitest";
import type { ClientMessage } from "@mc/sync-worker/room-protocol";
import { FaultBus, HOST_TOKEN, cmds, liveGame, type HostSide, type SeatSide } from "./test-support/fault-bus.js";

const GID = "g1";
const isCommands = (m: ClientMessage) => m.ch === "game" && m.kind === "commands";
const fromsOf = (side: HostSide) => side.up.sent.filter(isCommands).map((m) => (m as { from: number }).from);

/** A lobby room with a host holding no seat, Ann (s1, the co-host) and Bea (s2) seated, and a plain watcher; game started. */
async function table() {
  const bus = await FaultBus.create({ lobby: true });
  const host = bus.host(liveGame());
  host.publisher.adoptGid(GID);
  host.holdStart = true;
  const ann = bus.seat("Ann");
  const bea = bus.seat("Bea");
  const watcher = bus.watcher();
  for (const s of [ann, bea]) s.gid = GID;
  host.connect();
  await bus.settle();
  host.setSeats(["s1", "s2"], { askToSit: true });
  ann.connect();
  bea.connect();
  await bus.settle();
  ann.requestSeat("s1");
  bea.requestSeat("s2");
  await bus.settle();
  host.assign("s1", ann);
  host.assign("s2", bea);
  await bus.settle();
  host.setOrder(["s1"]);
  await bus.settle();
  host.startGame();
  watcher.connect();
  await bus.settle();
  return { bus, host, ann, bea, watcher };
}

/** The saved lobby row's hosting slot, and the epoch in the stored table header. */
const slotRow = (bus: FaultBus) =>
  bus.savedLobby<{ hosting?: Record<string, { gen: number; tokenHash?: string; hostSeat?: string }> }>()?.hosting?.t1;
const storedEpoch = (bus: FaultBus) => (bus.storage.map.get("t1:header") as { e: number }).e;
const holders = (bus: FaultBus) =>
  Object.fromEntries(
    bus.savedLobby<{ seats: { id: string; holder?: string }[] }>()!.seats.map((s) => [s.id, s.holder]),
  );

/** What the co-host's device does after its `host-token`: swap the guest session for a host one over its own mirror. */
async function swapToHost(ann: SeatSide, bus: FaultBus): Promise<HostSide> {
  const next = ann.becomeHost();
  next.reportGid = true;
  next.publisher.adoptGid(GID);
  next.publisher.requireAdmittedRoom();
  // The host session presents its seat tokens too, so the seat follows it.
  (next as unknown as { helloExtras: () => Record<string, unknown> }).helloExtras = () => ({
    seatTokens: [...ann.seatTokens],
  });
  await ann.disconnect();
  next.connect();
  await bus.settle();
  return next;
}

describe("the host drops with a co-host set", () => {
  it("the co-host claims and carries on from the same log: nothing lost, nothing replayed, every seat and watcher keeps its place", async () => {
    const { bus, host, ann, bea, watcher } = await table();
    for (const c of cmds(0, 6)) host.command(c);
    await bus.settle();
    expect(ann.applied.commands).toEqual(cmds(0, 6));
    const seatsBefore = holders(bus);

    // Two more commands are in flight when the link dies (mid-villain-phase): they never reached the room.
    host.command(cmds(6, 7)[0]!);
    host.command(cmds(7, 8)[0]!);
    expect(await bus.dropHost()).toEqual([host]);
    await bus.settle();

    ann.claim();
    await bus.settle();
    expect(ann.received("refused")).toEqual([]);
    expect(ann.received("host-token")).toHaveLength(1);
    expect(slotRow(bus)).toMatchObject({ gen: 1, hostSeat: "s1" });
    expect(bea.lastReceived("host-changed")).toMatchObject({ slot: "t1", gen: 1, host: ann.id });

    const next = await swapToHost(ann, bus);
    expect(next.lastReceived("welcome")!.you).toMatchObject({ role: "host", table: "t1" });
    for (const c of cmds(6, 10)) next.command(c);
    await bus.settle();

    // SENT: the new host resumed at the room's count: no command was sent twice, none skipped (the old host's two
    // unacked commands died with its link; they were never part of the committed log).
    const froms = fromsOf(next);
    expect(froms).toEqual([6, 7, 8, 9]);
    expect(next.sentKinds().filter((k) => k === "start")).toEqual([]);
    // SAVED: the room holds the committed log plus the new host's commands, as one prefix.
    expect(bus.roomLog()).toBe(10);
    expect(bus.storage.savedLog("t1", true)).toEqual(cmds(0, 10).slice(0, bus.storage.savedLog("t1").length));
    // APPLIED: every follower holds the log once, in order.
    for (const side of [bea, watcher]) expect(side.applied.commands).toEqual(cmds(0, 10));
    // Seats and watchers kept their place: Bea holds s2 as before, Ann's seat followed her to her host session.
    const after = holders(bus);
    expect(after.s2).toBe(seatsBefore.s2);
    expect(after.s1).toBe(next.id);
    expect(watcher.connected).toBe(true);
    expect(bea.lastReceived("host-state")).toMatchObject({ gen: 1, state: "present", hostSeat: "s1" });
  });
});

describe("two claims at once", () => {
  it("exactly one becomes host: one token, one host-changed, the other claim refused claimed", async () => {
    const { bus, host, ann, bea, watcher } = await table();
    for (const c of cmds(0, 4)) host.command(c);
    await bus.settle();
    await bus.dropHost();
    await bus.settle();
    const gen = ann.lastReceived("host-state")?.gen ?? 0;

    ann.claim({ gen });
    bea.claim({ gen });
    await bus.settle();

    const tokens = [ann, bea].filter((s) => s.received("host-token").length > 0);
    expect(tokens).toHaveLength(1);
    const loser = tokens[0] === ann ? bea : ann;
    expect(loser.received("refused")).toEqual([expect.objectContaining({ reason: "claimed" })]);
    for (const side of [ann, bea, watcher]) {
      expect(side.received("host-changed")).toHaveLength(1);
      expect(side.lastReceived("host-changed")).toMatchObject({ gen: gen + 1, host: tokens[0]!.id });
    }
    expect(slotRow(bus)!.gen).toBe(gen + 1);
    // The loser's retry on the new generation is refused too: its slot is held by a host that is about to connect.
    loser.claim({ gen: gen + 1 });
    await bus.settle();
    expect(loser.received("refused").map((m) => m.reason)).toEqual(["claimed", "claimed"]);
    expect(loser.received("host-token")).toEqual([]);
  });
});

describe("a hand-over while a multi-part catch-up is in flight", () => {
  // The candidate waiting out a multi-part `log` before it claims, and the offer deadline extended once, is the offer
  // flow of P7 (vacancy, grace, offers) with the client's readiness check of P6: nothing in P5 sends an offer to a
  // vacancy or extends one, so there is no behavior to assert here yet.
  it.todo("the candidate waits for the catch-up to finish, then claims once (needs P7)");
});

describe("a failed lobby save during the hand-over", () => {
  for (const key of ["lobby", "t1:header"]) {
    it(`a failed put of ${key}: the claimant hears not-saved and no token, the old token still hosts, the epoch is unchanged, a retry commits`, async () => {
      const { bus, host, ann, bea } = await table();
      for (const c of cmds(0, 5)) host.command(c);
      await bus.settle();
      const epoch = storedEpoch(bus);
      const rowBefore = JSON.stringify(bus.savedLobby());
      await bus.dropHost();
      await bus.settle();

      bus.storage.failPut((k) => k === key);
      ann.claim();
      await bus.settle();
      expect(ann.received("refused").map((m) => m.reason)).toEqual(["not-saved"]);
      expect(ann.received("host-token")).toEqual([]);
      expect(bea.received("host-changed")).toEqual([]);
      // SAVED: nothing of the hand-over reached storage, the atomic put took both rows or neither.
      expect(JSON.stringify(bus.savedLobby())).toBe(rowBefore);
      expect(storedEpoch(bus)).toBe(epoch);

      // The old token is still the host's: it reconnects as host and carries on (no gap, no repeat).
      host.connect();
      await bus.settle();
      expect(host.lastReceived("welcome")!.you.role).toBe("host");
      host.command(cmds(5, 6)[0]!);
      await bus.settle();
      expect(bus.roomLog()).toBe(6);

      // Memory went back too: a retry against the same generation commits once.
      await bus.dropHost();
      await bus.settle();
      ann.claim({ gen: 0 });
      await bus.settle();
      expect(ann.received("host-token")).toHaveLength(1);
      expect(slotRow(bus)!.gen).toBe(1);
      expect(storedEpoch(bus)).toBe(epoch + 1);
    });
  }
});

describe("a planned hand-off with the old host connected", () => {
  it("a batch in flight across the commit is refused: the room's log is the log the new host builds on", async () => {
    const { bus, host, ann, bea, watcher } = await table();
    for (const c of cmds(0, 5)) host.command(c);
    await bus.settle();
    host.handOver("s1");
    await bus.settle();
    expect(ann.received("host-offer")).toHaveLength(1);

    // The commit's put is pending: the offer is gone from memory, the old host is still connected and still sends.
    bus.storage.deferPut((k) => k === "lobby");
    ann.claim();
    const committing = bus.settle(); // waits on the parked put until it is released
    await bus.storage.whenParked();
    host.command(cmds(5, 6)[0]!);
    await host.pump(); // the old host's own pipe is its own: the batch reaches the room mid-commit
    bus.storage.releaseDeferred();
    await committing;
    await bus.settle();
    expect(ann.received("host-token")).toHaveLength(1);
    expect(host.received("refused").map((m) => m.reason)).toContain("handing-over");
    // The old host is a guest now; its extra command was never part of the log.
    expect(host.demoted).toBe(true);
    expect(bus.roomLog()).toBe(5);

    const next = await swapToHost(ann, bus);
    for (const c of cmds(5, 8)) next.command(c);
    await bus.settle();
    // SENT: the new host resumed at the room's count. SAVED: the room's log is its engine's. APPLIED: followers agree.
    expect(fromsOf(next)).toEqual([5, 6, 7]);
    expect(bus.roomLog()).toBe(next.publisher.commandCount);
    for (const side of [bea, watcher]) expect(side.applied.commands).toEqual(cmds(0, 8));
  });
});

describe("a claimant on another epoch", () => {
  it("is refused stale-log: no token, the slot as it was; the claimant that holds the room's epoch commits", async () => {
    const { bus, host, ann, bea } = await table();
    for (const c of cmds(0, 5)) host.command(c);
    await bus.settle();
    await bus.dropHost();
    await bus.settle();
    const epoch = storedEpoch(bus);
    const rowBefore = JSON.stringify(bus.savedLobby());

    ann.epoch = epoch - 1;
    ann.claim();
    await bus.settle();
    expect(ann.received("refused").map((m) => m.reason)).toEqual(["stale-log"]);
    expect(ann.received("host-token")).toEqual([]);
    expect(bea.received("host-changed")).toEqual([]);
    expect(JSON.stringify(bus.savedLobby())).toBe(rowBefore);
    expect(storedEpoch(bus)).toBe(epoch);

    ann.epoch = undefined;
    ann.claim();
    await bus.settle();
    expect(ann.received("host-token")).toHaveLength(1);
    expect(storedEpoch(bus)).toBe(epoch + 1);
  });
});

describe("proposals across a hand-over", () => {
  it("a pending proposal is voided once by the epoch change, and a later proposal on the new epoch is judged", async () => {
    const { bus, host, ann, bea } = await table();
    for (const c of cmds(0, 5)) host.command(c);
    await bus.settle();
    const epoch = storedEpoch(bus);
    // Bea's proposal reaches the old host, which dies before it answers.
    bea.send({ ch: "game", kind: "propose", table: "t1", command: { type: "pass" }, base: 5, pid: 1 });
    await bus.settle();
    expect(host.received("proposal")).toHaveLength(1);
    await bus.dropHost();
    await bus.settle();
    ann.claim();
    await bus.settle();
    const next = await swapToHost(ann, bus);

    // Every seat hears the new epoch once (the carrier a seat fails its pending proposals on), and no answer for pid 1.
    expect(bea.received("rewind").filter((m) => m.epoch === epoch + 1)).toHaveLength(1);
    expect(bea.received("proposal-accepted")).toEqual([]);
    expect(bea.received("proposal-refused")).toEqual([]);

    // A proposal on the new epoch reaches the new host, and its acceptance carries that epoch.
    bea.send({ ch: "game", kind: "propose", table: "t1", command: { type: "pass" }, base: 5, pid: 2 });
    await bus.settle();
    expect(next.lastReceived("proposal")).toMatchObject({ pid: 2, base: 5 });
    next.send({ ch: "game", kind: "proposal-accepted", table: "t1", to: bea.id, base: 5, pid: 2 });
    await bus.settle();
    expect(bea.received("proposal-accepted")).toEqual([expect.objectContaining({ pid: 2, epoch: epoch + 1 })]);
  });
});

describe("the old host reconnecting afterwards", () => {
  it("joins as a guest: its token is revoked, it publishes nothing, and the new host's log is untouched", async () => {
    const { bus, host, ann, bea, watcher } = await table();
    for (const c of cmds(0, 5)) host.command(c);
    await bus.settle();
    await bus.dropHost();
    await bus.settle();
    ann.claim();
    await bus.settle();
    const next = await swapToHost(ann, bus);
    for (const c of cmds(5, 7)) next.command(c);
    await bus.settle();
    const sentBefore = host.up.sent.length;

    host.connect();
    await bus.settle();
    expect(host.lastReceived("welcome")!.you).toMatchObject({ role: "watcher" });
    expect(host.lastReceived("welcome")!.you.table).toBeUndefined();
    expect(host.demoted).toBe(true);
    // It sends nothing about the game (only its hello), even when its engine goes on.
    host.command(cmds(7, 8)[0]!);
    await bus.settle();
    expect(host.up.sent.slice(sentBefore).filter((m) => m.ch === "game")).toEqual([]);
    // The new host stays host, and everyone's log is the new host's.
    expect(next.connected).toBe(true);
    expect(bus.roomLog()).toBe(7);
    for (const side of [bea, watcher]) expect(side.applied.commands).toEqual(cmds(0, 7));
    // Nobody's old token opens the host again: the original is revoked for good.
    expect(HOST_TOKEN).toBe(host.hostToken);
    await host.disconnect();
    host.connect();
    await bus.settle();
    expect(host.lastReceived("welcome")!.you.role).toBe("watcher");
  });
});
