import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lanAnnouncement } from "@mc/sync-worker/lan-protocol";
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(async (_command: string): Promise<unknown> => undefined),
  room: null as null | ((state: { role: string; code: string | null }) => void),
  hosted: new Set<string>(),
}));
vi.mock("@tauri-apps/api/core", () => ({ invoke: mocks.invoke }));
vi.mock("./room.js", () => ({
  onRoomState: (fn: (state: { role: string; code: string | null }) => void) => {
    mocks.room = fn;
    fn({ role: "host", code: null });
    return () => {
      mocks.room = null;
    };
  },
}));
vi.mock("./recent-rooms.js", () => ({ isHostedRoom: (code: string) => mocks.hosted.has(code) }));
vi.mock("./live-rooms-socket.js", () => ({}));
vi.mock("./local-network.js", () => ({}));

import { followLanHost, LAN_STOP_DELAY_MS, startLanHost, watchLanRooms, type LanRoom } from "./lan.js";

const room = (code: string, updatedAt = 1): LiveRoomEntry => ({
  code,
  host: "Ann",
  mode: "strict",
  seatsTaken: 1,
  seatsTotal: 2,
  started: false,
  updatedAt,
});
const says = (id: string, port = 8790) => lanAnnouncement({ id, port, version: "1.8.0" });
const ANN = "ann-server-1";
const BEN = "ben-server-1";

function setup() {
  const sources = new Map<string, { rooms: (rooms: LiveRoomEntry[]) => void; stop: () => void; refresh: () => void }>();
  let answers: { address: string; text: string }[] = [];
  let next: (() => void) | null = null;
  let hidden = false;
  const probe = vi.fn(async () => answers);
  const seen: LanRoom[][] = [];
  const watch = watchLanRooms((rooms) => seen.push(rooms), {
    probe,
    watchRooms: (url, rooms) => {
      const source = { rooms, stop: vi.fn(() => void sources.delete(url)), refresh: vi.fn() };
      sources.set(url, source);
      return source;
    },
    hidden: () => hidden,
    setTimer: (run) => ((next = run), 1),
    clearTimer: () => (next = null),
  });
  const settle = () => new Promise((done) => setTimeout(done, 0));
  return {
    sources,
    seen,
    watch,
    probe,
    settle,
    hide: (on: boolean) => (hidden = on),
    /** The next round, with these answers. */
    async round(...said: { address: string; text: string }[]) {
      answers = said;
      const run = next;
      next = null;
      run?.();
      await settle();
    },
    last: () => seen.at(-1)?.map(({ code, url }) => `${code} ${url}`),
    waiting: () => next !== null,
  };
}

describe("watchLanRooms", () => {
  it("lists every server's rooms with where they are, newest first", async () => {
    const lan = setup();
    await lan.settle();
    await lan.round({ address: "192.168.1.5", text: says(ANN) }, { address: "192.168.1.6", text: says(BEN, 50_000) });
    lan.sources.get("http://192.168.1.5:8790")!.rooms([room("AAA222", 1)]);
    lan.sources.get("http://192.168.1.6:50000")!.rooms([room("BBB222", 2)]);
    expect(lan.last()).toEqual(["BBB222 http://192.168.1.6:50000", "AAA222 http://192.168.1.5:8790"]);
  });

  it("uses a server's address on the network, not this computer's own, and listens to it once", async () => {
    const lan = setup();
    await lan.settle();
    const both = [
      { address: "127.0.0.1", text: says(ANN) },
      { address: "192.168.1.5", text: says(ANN) },
    ];
    await lan.round(...both);
    await lan.round(...both);
    expect([...lan.sources.keys()]).toEqual(["http://192.168.1.5:8790"]);
  });

  it("keeps a server through lost answers, and drops it and its rooms once it stays silent", async () => {
    const lan = setup();
    await lan.settle();
    const answer = { address: "192.168.1.5", text: says(ANN) };
    await lan.round(answer);
    lan.sources.get("http://192.168.1.5:8790")!.rooms([room("AAA222")]);
    await lan.round();
    await lan.round();
    await lan.round(answer);
    await lan.round();
    await lan.round();
    expect(lan.last()).toHaveLength(1);
    await lan.round();
    expect(lan.last()).toEqual([]);
    expect(lan.sources.size).toBe(0);
  });

  it("ignores what is no announcement, another room protocol and an address that is not on the network", async () => {
    const lan = setup();
    await lan.settle();
    await lan.round(
      { address: "192.168.1.5", text: "hello" },
      { address: "192.168.1.6", text: JSON.stringify({ ...JSON.parse(says(BEN)), protocol: 99 }) },
      { address: "8.8.8.8", text: says(ANN) },
    );
    expect(lan.sources.size).toBe(0);
  });

  it("asks nothing while the page is hidden, again when it is back, and never after it is stopped", async () => {
    const lan = setup();
    await lan.settle();
    expect(lan.probe).toHaveBeenCalledTimes(1);
    lan.hide(true);
    await lan.round();
    expect(lan.waiting()).toBe(false);
    lan.hide(false);
    lan.watch.refresh();
    await lan.settle();
    expect(lan.probe).toHaveBeenCalledTimes(2);
    await lan.round({ address: "192.168.1.5", text: says(ANN) });
    lan.watch.stop();
    expect(lan.sources.size).toBe(0);
    expect(lan.waiting()).toBe(false);
  });
});

describe("hosting", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.hosted.clear();
    mocks.invoke.mockClear();
    mocks.invoke.mockImplementation(async (command) =>
      command === "lan_host_start"
        ? { port: 8790, addresses: ["http://192.168.1.5:8790"], discovery: true }
        : undefined,
    );
  });
  afterEach(() => vi.useRealTimers());
  const commands = () => mocks.invoke.mock.calls.map(([command]) => command);

  it("uses the address others can reach, or this computer's own with no network", async () => {
    expect(await startLanHost()).toBe("http://192.168.1.5:8790");
    mocks.invoke.mockResolvedValueOnce({ port: 50_000, addresses: [], discovery: true });
    expect(await startLanHost()).toBe("http://127.0.0.1:50000");
  });

  it("stops the server once the host has left, after the others were told", async () => {
    followLanHost("http://192.168.1.5:8790");
    mocks.room!({ role: "host", code: "AAA222" });
    mocks.room!({ role: "none", code: null });
    expect(commands()).toEqual([]);
    await vi.advanceTimersByTimeAsync(LAN_STOP_DELAY_MS);
    expect(commands()).toEqual(["lan_host_stop"]);
  });

  it("keeps it for a host who only stepped out, and for one who hosts again at once", async () => {
    followLanHost("http://192.168.1.5:8790");
    mocks.room!({ role: "host", code: "AAA222" });
    mocks.hosted.add("AAA222");
    mocks.room!({ role: "none", code: null });
    await vi.advanceTimersByTimeAsync(LAN_STOP_DELAY_MS);
    expect(commands()).toEqual([]);

    mocks.hosted.clear();
    mocks.room!({ role: "none", code: null });
    await startLanHost();
    followLanHost("http://192.168.1.5:8790");
    await vi.advanceTimersByTimeAsync(LAN_STOP_DELAY_MS);
    expect(commands()).toEqual(["lan_host_start"]);
  });
});
