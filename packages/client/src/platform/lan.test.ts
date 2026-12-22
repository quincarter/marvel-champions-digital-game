import { beforeEach, describe, expect, it, vi } from "vitest";
import { homeServerAnnouncement, lanAnnouncement } from "@mc/sync-worker/lan-protocol";
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";

interface RoomNow {
  readonly role: string;
  readonly connection?: string;
  readonly server?: string | null;
}

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(async (_command: string, _args?: object): Promise<unknown> => undefined),
  room: null as null | ((state: RoomNow) => void),
  hosted: new Set<string>(),
  now: { role: "host" } as RoomNow,
}));
vi.mock("@tauri-apps/api/core", () => ({ invoke: mocks.invoke }));
vi.mock("./room.js", () => ({
  onRoomState: (fn: (state: RoomNow) => void) => {
    mocks.room = fn;
    fn(mocks.now);
    return () => {
      mocks.room = null;
    };
  },
}));
vi.mock("./recent-rooms.js", () => ({ hostsRoomOn: (url: string) => mocks.hosted.has(url) }));
vi.mock("./live-rooms-socket.js", () => ({}));
vi.mock("./local-network.js", () => ({}));

import { followLanHost, LAN_STOP_DELAY_MS, startLanHost, watchLanRooms, type HomeServer, type LanRoom } from "./lan.js";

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
  const homes: HomeServer[][] = [];
  const deps = {
    probe,
    watchRooms: (url: string, rooms: (rooms: LiveRoomEntry[]) => void) => {
      const source = { rooms, stop: vi.fn(() => void sources.delete(url)), refresh: vi.fn() };
      sources.set(url, source);
      return source;
    },
    hidden: () => hidden,
    setTimer: (run: () => void) => ((next = run), 1),
    clearTimer: () => (next = null),
  };
  const watch = watchLanRooms(
    (rooms) => seen.push(rooms),
    (servers) => homes.push(servers),
    deps,
  );
  const settle = () => new Promise((done) => setTimeout(done, 0));
  return {
    sources,
    seen,
    /** Without `urls`, which has a test of its own. */
    get homes() {
      return homes.map((servers) => servers.map(({ name, url }) => ({ name, url })));
    },
    urls: () => homes.at(-1)!.map(({ urls }) => urls),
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
  it("lists a self-hosted server by its name, apart from the LAN games, and opens nothing to it", async () => {
    const home = (name: string) =>
      homeServerAnnouncement({ id: BEN, port: 8787, version: "1.11.0", name, addresses: [] });
    const lan = setup();
    await lan.settle();
    const answers = [
      { address: "192.168.1.5", text: says(ANN) },
      { address: "192.168.1.6", text: home("Basement") },
    ];
    await lan.round(...answers);
    await lan.round(...answers);
    expect(lan.homes).toEqual([[{ name: "Basement", url: "http://192.168.1.6:8787" }]]);
    expect([...lan.sources.keys()]).toEqual(["http://192.168.1.5:8790"]);
    await lan.round(answers[0]!, { address: "192.168.1.6", text: home("Attic") });
    expect(lan.homes.at(-1)).toEqual([{ name: "Attic", url: "http://192.168.1.6:8787" }]);
    await lan.round();
    await lan.round();
    expect(lan.homes, "two lost answers").toHaveLength(2);
    await lan.round();
    expect(lan.homes.at(-1)).toEqual([]);
  });

  it("takes no self-hosted server from outside the home network, and only two from one computer", async () => {
    const at = (address: string, id: string, port: number) => ({
      address,
      text: homeServerAnnouncement({ id, port, version: "1", name: id, addresses: [] }),
    });
    const lan = setup();
    await lan.settle();
    await lan.round(at("203.0.113.5", "far-server-1", 8787));
    expect(lan.homes).toEqual([]);
    await lan.round(at("192.168.1.7", "web-server-1", 80));
    expect(lan.homes.at(-1), "as the room server setting keeps it").toEqual([
      { name: "web-server-1", url: "http://192.168.1.7" },
    ]);
    await lan.round(...[1, 2, 3].map((n) => at("192.168.1.6", `home-server-${n}`, 8780 + n)));
    expect(lan.homes.at(-1)!.map(({ name }) => name)).toEqual(["home-server-1", "home-server-2", "web-server-1"]);
  });

  it("takes the address the others at home can use, whichever answer comes first", async () => {
    const text = homeServerAnnouncement({
      id: BEN,
      port: 8787,
      version: "1.11.0",
      name: "Basement",
      addresses: ["192.168.1.6"],
    });
    const lan = setup();
    await lan.settle();
    await lan.round(...["127.0.0.1", "172.28.80.1", "192.168.1.6"].map((address) => ({ address, text })));
    expect(lan.homes.at(-1)).toEqual([{ name: "Basement", url: "http://192.168.1.6:8787" }]);
    expect([...lan.urls()[0]!].sort()).toEqual([
      "http://127.0.0.1:8787",
      "http://172.28.80.1:8787",
      "http://192.168.1.6:8787",
    ]);
  });

  it("changes to that address when it answers only later, and passes over one that is no URL", async () => {
    const text = homeServerAnnouncement({
      id: BEN,
      port: 8787,
      version: "1.11.0",
      name: "Basement",
      addresses: ["192.168.1.6"],
    });
    const lan = setup();
    await lan.settle();
    await lan.round({ address: "fe80:0:0:0:1:2:3:4%wlan0", text }, { address: "172.28.80.1", text });
    expect(lan.homes.at(-1)).toEqual([{ name: "Basement", url: "http://172.28.80.1:8787" }]);
    await lan.round({ address: "172.28.80.1", text }, { address: "192.168.1.6", text });
    expect(lan.homes.at(-1)).toEqual([{ name: "Basement", url: "http://192.168.1.6:8787" }]);
    expect(lan.urls()[0], "known by the address it has now").toContain("http://192.168.1.6:8787");
    const other = {
      address: "192.168.1.66",
      text: text.replace("192.168.1.6", "192.168.1.66").replace("Basement", "Attic"),
    };
    await lan.round(other, { address: "192.168.1.6", text });
    expect(lan.homes.at(-1), "not taken over by a machine that repeats its id").toEqual([
      { name: "Basement", url: "http://192.168.1.6:8787" },
    ]);
  });

  it("lists one server an address, the one that answers now", async () => {
    const says = (id: string, name: string) => ({
      address: "192.168.1.6",
      text: homeServerAnnouncement({ id, port: 8787, version: "1.11.0", name, addresses: ["192.168.1.6"] }),
    });
    const lan = setup();
    await lan.settle();
    await lan.round(says(BEN, "Basement"));
    await lan.round(says(ANN, "Attic"));
    expect(lan.homes.at(-1)).toEqual([{ name: "Attic", url: "http://192.168.1.6:8787" }]);
    const told = lan.homes.length;
    for (let n = 0; n < 3; n += 1) await lan.round(says(ANN, "Attic"), says(BEN, "Basement"));
    expect(lan.homes.slice(told).flat().length, "one at a time").toBe(lan.homes.length - told);
  });

  it("leaves a server that names no address where it is, whoever else has its id", async () => {
    const says = (name: string, addresses: string[]) =>
      homeServerAnnouncement({ id: BEN, port: 8787, version: "1.11.0", name, addresses });
    const lan = setup();
    await lan.settle();
    await lan.round({ address: "192.168.1.6", text: says("Basement", []) });
    await lan.round(
      { address: "192.168.1.66", text: says("Attic", ["192.168.1.66"]) },
      { address: "192.168.1.6", text: says("Basement", []) },
    );
    expect(lan.homes.at(-1)).toEqual([{ name: "Basement", url: "http://192.168.1.6:8787" }]);
  });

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

  it("takes two servers at most from one address, so a machine that claims to be many hides nobody", async () => {
    const lan = setup();
    await lan.settle();
    const many = Array.from({ length: 9 }, (_, i) => ({
      address: "192.168.1.9",
      text: says(`many-servers-${i}`, 9000 + i),
    }));
    await lan.round(...many, { address: "192.168.1.5", text: says(ANN) });
    expect([...lan.sources.keys()]).toEqual([
      "http://192.168.1.9:9000",
      "http://192.168.1.9:9001",
      "http://192.168.1.5:8790",
    ]);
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
  const URL = "http://192.168.1.5:8790";
  beforeEach(() => {
    mocks.hosted.clear();
    mocks.now = { role: "host" };
    mocks.invoke.mockReset();
    mocks.invoke.mockImplementation(async (command) =>
      command === "lan_host_start" ? { port: 8790, addresses: [URL], discovery: true } : undefined,
    );
  });
  const settle = () => new Promise((done) => setTimeout(done, 0));
  const commands = async () => {
    await settle();
    return mocks.invoke.mock.calls.map(([command]) => command);
  };

  it("uses the address others can reach, or this computer's own with no network", async () => {
    expect((await startLanHost()).url).toBe(URL);
    mocks.invoke.mockResolvedValueOnce({ port: 50_000, addresses: [], discovery: true });
    expect((await startLanHost()).url).toBe("http://127.0.0.1:50000");
  });

  it("lets the server go once the host has left, with time for the others to hear it", async () => {
    followLanHost(URL);
    mocks.room!({ role: "host", server: URL });
    expect(await commands()).toEqual([]);
    mocks.room!({ role: "none", server: null });
    await settle();
    expect(mocks.invoke.mock.calls).toEqual([["lan_host_stop", { afterMs: LAN_STOP_DELAY_MS }]]);
  });

  it("keeps it for a host on the way back in after a reload, who is a guest with no room at first", async () => {
    mocks.now = { role: "guest", connection: "connecting", server: null };
    followLanHost(URL);
    mocks.room!({ role: "guest", connection: "connecting", server: URL });
    mocks.room!({ role: "host", connection: "connected", server: URL });
    expect(await commands()).toEqual([]);
    mocks.room!({ role: "none" });
    expect(await commands()).toEqual(["lan_host_stop"]);
  });

  it("stops listening when the room is already gone as it starts to follow", async () => {
    mocks.now = { role: "none" };
    followLanHost(URL);
    expect(mocks.room).toBeNull();
    expect(await commands()).toEqual(["lan_host_stop"]);
  });

  it("keeps it for a host who only stepped out, whatever room they go to next", async () => {
    const { release } = await startLanHost();
    mocks.invoke.mockClear();
    followLanHost(URL);
    mocks.room!({ role: "host", server: URL });
    mocks.hosted.add(URL);
    mocks.room!({ role: "none" });
    mocks.room!({ role: "host", server: "https://official.example" });
    mocks.room!({ role: "none" });
    release();
    expect(await commands()).toEqual([]);
  });

  it("keeps the server of a newer start, whoever gives up the one before it", async () => {
    const first = await startLanHost();
    followLanHost(URL);
    const second = startLanHost();
    first.release();
    mocks.room!({ role: "none" });
    expect(await commands()).toEqual(["lan_host_start", "lan_host_start"]);
    (await second).release();
    expect((await commands()).at(-1)).toBe("lan_host_stop");
  });

  it("tells the app one thing at a time, so a stop never overtakes the start after it", async () => {
    const { release } = await startLanHost();
    mocks.invoke.mockClear();
    let stopped = (): void => {};
    mocks.invoke.mockImplementationOnce(() => new Promise<undefined>((done) => (stopped = () => done(undefined))));
    release();
    const starting = startLanHost();
    expect(await commands()).toEqual(["lan_host_stop"]);
    stopped();
    expect((await starting).url).toBe(URL);
    expect(await commands()).toEqual(["lan_host_stop", "lan_host_start"]);
  });
});
