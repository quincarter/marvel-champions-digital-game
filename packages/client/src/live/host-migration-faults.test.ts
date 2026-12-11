/**
 * Host migration scenarios (#884, docs/host-migration.md P5) through the fault harness: the real room, publishers and
 * feeds over a wire that drops, and a storage that can fail. Each asserts what was SENT, what was durably SAVED and what
 * every watcher APPLIED. The room's own arbiter cases are in `sync-worker/src/game-room-arbiter.test.ts`.
 */
import { describe, expect, it } from "vitest";
import type { ClientMessage } from "@mc/sync-worker/room-protocol";
import { FaultBus, HOST_TOKEN, cmds, liveGame, type HostSide, type SeatSide } from "./test-support/fault-bus.js";

const GID = "g1";
const GRACE = 60_000;
const OFFER = 20_000;
const COLLECT = 3_000;
/** The clock moves `ms` and the room's alarm fires, as the Durable Object runtime would (the grace, an offer's end). */
async function after(bus: FaultBus, ms: number): Promise<void> {
  bus.advance(ms);
  await bus.alarm();
  await bus.settle();
}
const pastGrace = (bus: FaultBus) => after(bus, GRACE);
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

    await pastGrace(bus);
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
    // The co-host's offer is made at the grace and lapses; then the take-over is open to every seat, first claim wins.
    await pastGrace(bus);
    await after(bus, OFFER);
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
  it("the candidate waits for the catch-up to finish, then claims once, inside the offer", async () => {
    const { bus, host, ann, bea } = await table();
    for (const c of cmds(0, 4)) host.command(c);
    await bus.settle();
    // The rest of the log is still on its way to Ann (a multi-part catch-up: her link is slow) when the host dies.
    ann.down.held = true;
    for (const c of cmds(4, 10)) host.command(c);
    await bus.settle();
    expect(bea.applied.commands).toEqual(cmds(0, 10));
    expect(ann.applied.commands).toEqual(cmds(0, 4));
    await bus.dropHost();
    await bus.settle();
    bus.advance(GRACE);
    await bus.alarm();
    // The offer reaches Ann ahead of the catch-up still queued behind it.
    const queued = ann.down.queue;
    const offer = queued.find((m) => m.kind === "host-offer")!;
    ann.down.queue = [offer];
    ann.down.held = false;
    await ann.pump();
    ann.down.queue = queued.filter((m) => m !== offer);
    ann.down.held = true;
    expect(ann.lastReceived("host-offer")).toMatchObject({ count: 10 });

    // Behind the offer's count, she does not claim: her log would be refused, and a refusal would end the offer.
    expect(ann.applied.commands.length).toBeLessThan(ann.lastReceived("host-offer")!.count);
    await bus.settle();
    expect(ann.up.sent.filter((m) => m.kind === "host-claim")).toEqual([]);
    expect(slotRow(bus)).toMatchObject({ gen: 0, offer: { seat: "s1" } });

    // The catch-up completes, still inside the offer's 20 s: now she claims, once, and it commits.
    bus.advance(OFFER / 2);
    ann.down.held = false;
    await bus.settle();
    expect(ann.applied.commands).toEqual(cmds(0, 10));
    ann.claim();
    await bus.settle();
    expect(ann.received("refused")).toEqual([]);
    expect(ann.received("host-token")).toHaveLength(1);
    expect(ann.up.sent.filter((m) => m.kind === "host-claim")).toHaveLength(1);
    expect(slotRow(bus)).toMatchObject({ gen: 1, hostSeat: "s1" });
  });
});

describe("a vacancy with the host gone", () => {
  it("the co-host is offered after 60 s, not before, and takes over from the same log", async () => {
    const { bus, host, ann, bea, watcher } = await table();
    for (const c of cmds(0, 6)) host.command(c);
    await bus.settle();
    await bus.dropHost();
    await bus.settle();
    await after(bus, GRACE - 1);
    expect(ann.received("host-offer")).toEqual([]);
    ann.claim();
    await bus.settle();
    expect(ann.received("refused").map((m) => m.reason)).toEqual(["host-present"]);

    await after(bus, 1);
    expect(ann.received("host-offer")).toEqual([expect.objectContaining({ slot: "t1", gen: 0, count: 6 })]);
    expect(bea.received("host-offer")).toEqual([]);
    expect(bea.lastReceived("host-state")).toMatchObject({ state: "offered" });
    ann.claim();
    await bus.settle();
    expect(ann.received("host-token")).toHaveLength(1);
    const next = await swapToHost(ann, bus);
    for (const c of cmds(6, 9)) next.command(c);
    await bus.settle();
    expect(fromsOf(next)).toEqual([6, 7, 8]);
    for (const side of [bea, watcher]) expect(side.applied.commands).toEqual(cmds(0, 9));
    expect(bea.lastReceived("host-state")).toMatchObject({ gen: 1, state: "present" });
  });

  it("with no co-host the take-over opens after the grace and the first claim wins", async () => {
    const { bus, host, ann, bea } = await table();
    host.setOrder([]);
    for (const c of cmds(0, 5)) host.command(c);
    await bus.settle();
    await bus.dropHost();
    await bus.settle();
    await pastGrace(bus);
    expect(ann.received("host-offer")).toEqual([]);
    expect(bea.lastReceived("host-state")).toMatchObject({ state: "vacant" });
    // Ann's message reaches the room first (her pipe is pumped first): the first committed claim wins.
    ann.claim();
    bea.claim();
    await bus.settle();
    expect(ann.received("host-token")).toHaveLength(1);
    expect(bea.received("host-token")).toEqual([]);
    expect(bea.received("refused").map((m) => m.reason)).toEqual(["claimed"]);
    expect(slotRow(bus)).toMatchObject({ gen: 1, hostSeat: "s1" });
  });

  it("everyone declining leaves the slot vacant: no host, the log kept, nothing more happens", async () => {
    const { bus, host, ann, bea, watcher } = await table();
    host.setOrder(["s1", "s2"]);
    for (const c of cmds(0, 5)) host.command(c);
    await bus.settle();
    await bus.dropHost();
    await bus.settle();
    await pastGrace(bus);
    ann.decline("no-pack");
    await bus.settle();
    expect(bea.received("host-offer")).toHaveLength(1);
    bea.decline("wrong-build");
    await bus.settle();
    const row = bus.savedLobby<{ hosting: { t1: { gen: number; tried: unknown[]; offer?: unknown } } }>()!.hosting.t1;
    expect(row).toMatchObject({
      gen: 0,
      tried: [
        { seat: "s1", why: "no-pack" },
        { seat: "s2", why: "wrong-build" },
      ],
    });
    expect(row.offer).toBeUndefined();
    expect(watcher.lastReceived("host-state")).toMatchObject({ state: "vacant" });
    await after(bus, OFFER * 3);
    expect(slotRow(bus)!.gen).toBe(0);
    expect([ann, bea, watcher].flatMap((s) => s.received("host-token"))).toEqual([]);
    expect(bus.roomLog()).toBe(5);
    // The seats stay where they were; the game is still theirs to keep as a local save.
    for (const side of [ann, bea, watcher]) expect(side.applied.commands).toEqual(cmds(0, 5));
  });

  it("the old host returning within the grace simply resumes: no offer, no change of host", async () => {
    const { bus, host, ann, bea } = await table();
    for (const c of cmds(0, 5)) host.command(c);
    await bus.settle();
    await bus.dropHost();
    await bus.settle();
    await after(bus, GRACE - 1_000);
    host.connect();
    await bus.settle();
    expect(host.lastReceived("welcome")!.you.role).toBe("host");
    expect(bea.lastReceived("host-state")).toMatchObject({ gen: 0, state: "present" });
    await after(bus, 2_000);
    expect(ann.received("host-offer")).toEqual([]);
    host.command(cmds(5, 6)[0]!);
    await bus.settle();
    expect(bus.roomLog()).toBe(6);
    expect(slotRow(bus)).toMatchObject({ gen: 0 });
    ann.claim();
    await bus.settle();
    expect(ann.received("refused").map((m) => m.reason)).toEqual(["host-present"]);
  });
});

describe("a room that woke with an unverified tail: collect mode", () => {
  it("every seat is offered in collect mode and the longest proven log wins over the successor order", async () => {
    const { bus, host, ann, bea } = await table();
    // The order favours Bea (s2), but Bea's mirror is behind: the longest proven log must win, not the order.
    host.setOrder(["s2"]);
    for (const c of cmds(0, 4)) host.command(c);
    await bus.settle();
    bea.down.held = true;
    for (const c of cmds(4, 10)) host.command(c);
    await bus.settle();
    await bus.dropHost();
    await bus.settle();
    // The room is evicted and wakes: its tail is not confirmed in this lifetime.
    await bus.restartRoom();
    bus.advance(GRACE);
    await bus.alarm();
    await bus.settle();
    const offer = ann.lastReceived("host-offer")!;
    expect(offer).toMatchObject({ collect: true, count: 10 });
    expect(offer.room).toMatchObject({ count: 10 });
    expect(bea.down.queue.some((m) => m.kind === "host-offer")).toBe(true);

    bea.claim();
    ann.claim();
    await bus.settle();
    // Claims are gathered, not committed, until the collect window ends.
    expect(ann.received("host-token")).toEqual([]);
    expect(bea.received("host-token")).toEqual([]);
    await after(bus, COLLECT);
    bea.down.held = false;
    await bus.settle();
    expect(ann.received("host-token")).toHaveLength(1);
    expect(bea.received("host-token")).toEqual([]);
    expect(slotRow(bus)).toMatchObject({ gen: 1, hostSeat: "s1" });
    expect(bea.lastReceived("host-changed")).toMatchObject({ gen: 1, host: ann.id });
  });
});

describe("a failed lobby save during the hand-over", () => {
  for (const key of ["lobby", "t1:header"]) {
    it(`a failed put of ${key}: the claimant hears not-saved and no token, the old token still hosts, the epoch is unchanged, a retry commits`, async () => {
      const { bus, host, ann, bea } = await table();
      for (const c of cmds(0, 5)) host.command(c);
      await bus.settle();
      const epoch = storedEpoch(bus);
      await bus.dropHost();
      await bus.settle();
      // The grace ends and the co-host is offered the slot; the failing put is the commit's, not the offer's.
      await pastGrace(bus);
      const rowBefore = JSON.stringify(bus.savedLobby());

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
      await pastGrace(bus);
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
    await pastGrace(bus);
    const epoch = storedEpoch(bus);

    ann.epoch = epoch - 1;
    ann.claim();
    await bus.settle();
    expect(ann.received("refused").map((m) => m.reason)).toEqual(["stale-log"]);
    expect(ann.received("host-token")).toEqual([]);
    expect(bea.received("host-changed")).toEqual([]);
    // The slot as it was: no hand-over (its offer ended and its seat is marked), and the epoch is unchanged.
    expect(slotRow(bus)).toMatchObject({ gen: 0 });
    expect(slotRow(bus)).not.toHaveProperty("tokenHash");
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
    await pastGrace(bus);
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
    await pastGrace(bus);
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
