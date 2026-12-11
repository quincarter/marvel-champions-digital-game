/** The fault harness's own sanity: a seat and a lobby room work through `FaultBus` (docs/host-migration.md P3). */
import { describe, expect, it } from "vitest";
import { FaultBus, cmds, liveGame } from "./fault-bus.js";

const lobbyWithSeat = async (start = true) => {
  const bus = await FaultBus.create({ lobby: true });
  const host = bus.host(liveGame());
  host.holdStart = true;
  const seat = bus.seat("Ann");
  host.connect();
  await bus.settle();
  host.setSeats(["s1", "s2"], { askToSit: true });
  seat.connect();
  await bus.settle();
  seat.requestSeat("s1");
  await bus.settle();
  host.assign("s1", seat);
  await bus.settle();
  if (start) {
    host.startGame();
    await bus.settle();
  }
  return { bus, host, seat };
};

describe("a lobby room through FaultBus", () => {
  it("says a name and the build, hosts, seats and stores the lobby row", async () => {
    const { bus, host, seat } = await lobbyWithSeat();
    expect(host.lastReceived("welcome")!.you.role).toBe("host");
    expect(seat.lastReceived("welcome")!.you).toMatchObject({ role: "watcher", name: "Ann" });
    expect(seat.seats).toEqual(["s1"]);
    expect(seat.seatTokens).toHaveLength(1);
    expect(bus.savedLobby<{ seats: { id: string; holder?: string }[] }>()!.seats[0]).toMatchObject({ holder: seat.id });
  });

  it("a seat mirrors the log, keeps its place across a reconnect and a restart of the room", async () => {
    const { bus, host, seat } = await lobbyWithSeat();
    for (const c of cmds(0, 4)) host.command(c);
    await bus.settle();
    expect(seat.applied.commands).toEqual(cmds(0, 4));
    expect(seat.stamp()).toMatchObject({ count: 4, sum: "s0" });

    await seat.disconnect();
    seat.connect();
    await bus.settle();
    expect(seat.lastReceived("lobby")!.seats[0]).toMatchObject({ id: "s1", holder: seat.id });
    await bus.restartRoom();
    await bus.settle();
    expect(seat.applied.commands).toEqual(cmds(0, 4));
  });

  it("dropHost loses the host's link and the host can come back; a claim is sent and judged by the room (stale-log: this game has no admission id)", async () => {
    const { bus, host, seat } = await lobbyWithSeat();
    for (const c of cmds(0, 3)) host.command(c);
    await bus.settle();

    expect(await bus.dropHost()).toEqual([host]);
    expect(host.connected).toBe(false);

    bus.advance(60_000); // the grace: inside it a claim is refused host-present
    seat.claim();
    await bus.settle();
    const claim = seat.up.sent.find((m) => m.ch === "room" && m.kind === "host-claim");
    expect(claim).toMatchObject({ slot: "t1", gen: 0, stamp: { count: 3, sum: "s0", gid: "g1" } });
    expect(seat.lastReceived("refused")).toMatchObject({ reason: "stale-log" });

    bus.advance(1_000);
    host.connect();
    await bus.settle();
    expect(host.lastReceived("welcome")!.you.role).toBe("host");
    expect(await bus.alarm()).toBe("rescheduled");
  });

  it("a failed lobby save is injectable by key", async () => {
    const { bus, host } = await lobbyWithSeat(false);
    bus.storage.failPut((k) => k === "lobby");
    host.setSeats(["s1", "s2", "s3"]);
    await bus.settle();
    expect(host.received("refused").some((m) => (m as { reason?: string }).reason === "not-saved")).toBe(true);
    expect(bus.savedLobby<{ seats: unknown[] }>()!.seats).toHaveLength(2);
    host.setSeats(["s1", "s2", "s3"]);
    await bus.settle();
    expect(bus.savedLobby<{ seats: unknown[] }>()!.seats).toHaveLength(3);
  });
});
