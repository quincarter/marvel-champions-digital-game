import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import { beforeEach, describe, expect, it, vi } from "vitest";

const OFFICIAL = "https://official.example";
const MINE = "https://rooms.example";

interface Watch {
  /** Where a connect would go now; null: it waits. */
  readonly url: string | null;
  readonly rooms: (rooms: LiveRoomEntry[]) => void;
  readonly ping: (ms: number | null) => void;
  readonly stop: ReturnType<typeof vi.fn>;
  readonly refresh: ReturnType<typeof vi.fn>;
}
const mocks = vi.hoisted(() => ({
  session: { settings: { roomServer: "", liveBothServers: false } },
  official: "https://official.example" as string | null,
  watches: [] as unknown[],
  fetched: {} as Record<string, unknown[]>,
  allow: async (_url: string): Promise<boolean> => true,
}));
vi.mock("./local-network.js", () => ({ allowLocalNetwork: (url: string) => mocks.allow(url) }));
const watches = mocks.watches as Watch[];
vi.mock("../session.js", () => ({ appSession: () => mocks.session }));
vi.mock("../save-data/transfer-config.js", () => ({ syncServiceUrl: () => mocks.official }));
vi.mock("./live-watch.js", () => ({}));
vi.mock("./live-rooms.js", () => ({ fetchLiveRooms: async (url: string) => mocks.fetched[url] ?? [] }));
vi.mock("./live-rooms-socket.js", () => ({
  liveRoomsSocketDeps: (baseUrl: () => string | null) => ({ baseUrl }),
  watchLiveRooms: (rooms: unknown, deps: { baseUrl: () => string | null }, ping: unknown) => {
    const watch = {
      get url() {
        return deps.baseUrl();
      },
      rooms,
      ping,
      stop: vi.fn(),
      refresh: vi.fn(),
    };
    mocks.watches.push(watch);
    return watch;
  },
}));

import {
  canMixLiveServers,
  fetchListedRooms,
  liveServerUrl,
  mixesLiveServers,
  setMixLiveServers,
  watchListedRooms,
} from "./live-servers.js";

const entry = (code: string, updatedAt: number): LiveRoomEntry => ({
  code,
  host: "Ann",
  mode: "strict",
  seatsTaken: 1,
  seatsTotal: 2,
  started: false,
  updatedAt,
});

beforeEach(() => {
  mocks.session.settings = { roomServer: "", liveBothServers: false };
  mocks.official = OFFICIAL;
  mocks.fetched = {};
  mocks.allow = async () => true;
  watches.length = 0;
});

describe("which servers Live now lists (#1456)", () => {
  it("mixes only with a self-hosted server in use, another official one, and the switch on", () => {
    setMixLiveServers(true);
    expect(canMixLiveServers()).toBe(false);
    expect(mixesLiveServers()).toBe(false);
    mocks.session.settings = { roomServer: MINE, liveBothServers: false };
    expect(canMixLiveServers()).toBe(true);
    expect(mixesLiveServers()).toBe(false);
    setMixLiveServers(true);
    expect(mixesLiveServers()).toBe(true);
    mocks.official = null;
    expect(mixesLiveServers()).toBe(false);
    mocks.official = MINE;
    expect(canMixLiveServers()).toBe(false);
  });

  it("knows each row's server, and a row that names none is on the one in use", () => {
    mocks.session.settings = { roomServer: MINE, liveBothServers: true };
    expect(
      ["official", "custom", undefined].map((of) => liveServerUrl(of as "official" | "custom" | undefined)),
    ).toEqual([OFFICIAL, MINE, MINE]);
  });

  it.each([true, false])("connects to a server at home once the player has answered (%s)", async (allowed) => {
    mocks.session.settings = { roomServer: MINE, liveBothServers: true };
    let answer = (_allowed: boolean) => {};
    mocks.allow = () => new Promise((done) => (answer = done));
    watchListedRooms(vi.fn(), vi.fn());
    const [official, mine] = watches;
    expect([official!.url, mine!.url]).toEqual([OFFICIAL, null]);
    expect(mine!.refresh).not.toHaveBeenCalled();
    answer(allowed);
    // Refused or not: a VPN may still lead there.
    await vi.waitFor(() => expect(mine!.refresh).toHaveBeenCalledOnce());
    expect(mine!.url).toBe(MINE);
    expect(official!.refresh).not.toHaveBeenCalled();
  });

  it("watches one server without naming it when they are not mixed", async () => {
    mocks.session.settings.roomServer = MINE;
    const rooms = vi.fn();
    const pings = vi.fn();
    watchListedRooms(rooms, pings);
    await vi.waitFor(() => expect(watches.map((w) => w.url)).toEqual([MINE]));
    watches[0]!.rooms([entry("MINE22", 1)]);
    expect(rooms).toHaveBeenCalledExactlyOnceWith([entry("MINE22", 1)]);
    watches[0]!.ping(9);
    expect(pings).toHaveBeenLastCalledWith([{ server: undefined, ms: 9 }]);
  });

  it("mixes both lists newest first, keeps one when the other fails, and stops and refreshes both", async () => {
    mocks.session.settings = { roomServer: MINE, liveBothServers: true };
    const rooms = vi.fn();
    const pings = vi.fn();
    const source = watchListedRooms(rooms, pings);
    const [official, mine] = watches;
    await vi.waitFor(() => expect([official!.url, mine!.url]).toEqual([OFFICIAL, MINE]));
    mine!.refresh.mockClear();
    official!.rooms([entry("OFF333", 30), entry("OFF111", 10)]);
    mine!.rooms([entry("MINE22", 20)]);
    const codes = () => (rooms.mock.lastCall![0] as { code: string; server: string }[]).map((r) => [r.code, r.server]);
    expect(codes()).toEqual([
      ["OFF333", "official"],
      ["MINE22", "custom"],
      ["OFF111", "official"],
    ]);
    official!.ping(35);
    mine!.ping(3);
    expect(pings).toHaveBeenLastCalledWith([
      { server: "official", ms: 35 },
      { server: "custom", ms: 3 },
    ]);
    // The official server goes: its rooms and ping go, the other's stay.
    official!.rooms([]);
    official!.ping(null);
    expect(codes()).toEqual([["MINE22", "custom"]]);
    expect(pings).toHaveBeenLastCalledWith([{ server: "custom", ms: 3 }]);
    source.refresh();
    source.stop();
    for (const watch of watches) {
      expect(watch.refresh).toHaveBeenCalledOnce();
      expect(watch.stop).toHaveBeenCalledOnce();
    }
  });

  it("counts both servers' rooms for the title screen", async () => {
    mocks.fetched = { [OFFICIAL]: [entry("OFF111", 10)], [MINE]: [entry("MINE22", 20)] };
    const counts = vi.fn();
    fetchListedRooms((rooms) => counts(rooms.length));
    await vi.waitFor(() => expect(counts.mock.calls).toEqual([[1]]));
    counts.mockClear();
    mocks.session.settings = { roomServer: MINE, liveBothServers: true };
    fetchListedRooms((rooms) => counts(rooms.length));
    // Each answer counts as it comes: a slow server holds nothing up.
    await vi.waitFor(() => expect(counts.mock.calls).toEqual([[1], [2]]));
  });
});
