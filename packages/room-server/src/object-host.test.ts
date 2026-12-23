import {
  ALARM_RETRIES,
  HostedSocket,
  IDLE_EVICT_MS,
  ObjectNamespace,
  type HostedState,
  stubsFor,
} from "./object-host.js";
import { SqliteStore } from "./sqlite-store.js";

/** A stand-in object: `/set?at=` sets its alarm, `/slow` takes a while; it records what ran, in order. */
class Probe {
  static log: string[] = [];
  static failAlarms = 0;
  static hangAlarms = false;
  readonly id = Math.random();
  constructor(readonly state: HostedState) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/set") await this.state.storage.setAlarm(Number(url.searchParams.get("at")));
    if (url.pathname === "/slow") {
      Probe.log.push("slow:start");
      await new Promise((done) => setTimeout(done, 20));
      Probe.log.push("slow:end");
    }
    if (url.pathname === "/fast") Probe.log.push("fast");
    return new Response(String(this.id));
  }

  async webSocketMessage(_ws: unknown, message: string | ArrayBuffer): Promise<void> {
    Probe.log.push(`message:${String(message)}`);
  }

  async alarm(): Promise<void> {
    if (Probe.hangAlarms) {
      Probe.log.push("alarm:hung");
      await new Promise(() => {});
    }
    if (Probe.failAlarms > 0) {
      Probe.failAlarms -= 1;
      Probe.log.push("alarm:threw");
      throw new Error("alarm failed");
    }
    Probe.log.push(`alarm:${(await this.state.storage.getAlarm()) ?? "cleared"}`);
  }
}

let store: SqliteStore;
const clock = { now: 1_000 };
const errors: string[] = [];
const ns = () =>
  new ObjectNamespace(store, "PROBE", (state) => new Probe(state), {
    now: () => clock.now,
    onError: (error, where) => errors.push(`${where}: ${String(error)}`),
  });
const call = (namespace: ObjectNamespace<Probe>, name: string, path: string) =>
  namespace.get(namespace.idFromName(name)).fetch(new Request(`https://probe${path}`));

beforeEach(() => {
  store = new SqliteStore(":memory:");
  clock.now = 1_000;
  Probe.log = [];
  Probe.failAlarms = 0;
  Probe.hangAlarms = false;
});
afterEach(() => {
  vi.useRealTimers();
  store.close();
});

describe("the object host", () => {
  it("drops what a cut-off socket still has waiting in the queue", async () => {
    const probes = ns();
    const ws = new HostedSocket({ send: () => {}, close: () => {} });
    probes.adopt("a", ws);
    const first = probes.socketMessage("a", ws, "one");
    const second = probes.socketMessage("a", ws, "two");
    ws.cutOff = true;
    await Promise.all([first, second]);
    expect(Probe.log).toEqual([]);
  });

  it("runs one event at a time per object, in arrival order (the input gate)", async () => {
    const probes = ns();
    await Promise.all([call(probes, "a", "/slow"), call(probes, "a", "/fast")]);
    expect(Probe.log).toEqual(["slow:start", "slow:end", "fast"]);
  });

  it("fires an alarm at its time, clearing the row before the handler runs", async () => {
    vi.useFakeTimers();
    const probes = ns();
    await call(probes, "a", "/set?at=1500");
    expect(store.getAlarm("PROBE", "a")).toBe(1500);
    clock.now = 1_500;
    await vi.advanceTimersByTimeAsync(500);
    expect(Probe.log).toEqual(["alarm:cleared"]);
    expect(store.getAlarm("PROBE", "a")).toBeNull();
    expect(store.alarms(), "nothing left in flight").toEqual([]);
  });

  it("runs an alarm again after a restart when the process died inside its handler", async () => {
    vi.useFakeTimers();
    Probe.hangAlarms = true;
    const before = ns();
    await call(before, "a", "/set?at=1000");
    await vi.advanceTimersByTimeAsync(0);
    expect(Probe.log).toEqual(["alarm:hung"]);
    expect(store.getAlarm("PROBE", "a"), "the handler sees its alarm cleared").toBeNull();
    // The process dies here: the handler never settles.
    before.shutdown();
    Probe.hangAlarms = false;
    const after = ns();
    after.restoreAlarms();
    await vi.advanceTimersByTimeAsync(0);
    expect(Probe.log).toEqual(["alarm:hung", "alarm:cleared"]);
    expect(store.alarms()).toEqual([]);
  });

  it("retries a failing alarm with backoff and never lets the failure escape", async () => {
    vi.useFakeTimers();
    errors.length = 0;
    Probe.failAlarms = 2;
    const probes = ns();
    await call(probes, "a", "/set?at=1000");
    await vi.advanceTimersByTimeAsync(0);
    expect(Probe.log).toEqual(["alarm:threw"]);
    expect(store.getAlarm("PROBE", "a")).toBe(3_000);
    clock.now = 3_000;
    await vi.advanceTimersByTimeAsync(2_000);
    expect(store.getAlarm("PROBE", "a")).toBe(7_000);
    clock.now = 7_000;
    await vi.advanceTimersByTimeAsync(4_000);
    expect(Probe.log).toEqual(["alarm:threw", "alarm:threw", "alarm:cleared"]);
    expect(errors).toEqual(["alarm: Error: alarm failed", "alarm: Error: alarm failed"]);
    expect(ALARM_RETRIES).toBe(6);
  });

  it("arms the store's alarms again after a restart", async () => {
    vi.useFakeTimers();
    const before = ns();
    await call(before, "a", "/set?at=5000");
    before.shutdown();
    const after = ns();
    after.restoreAlarms();
    clock.now = 5_000;
    await vi.advanceTimersByTimeAsync(4_000);
    expect(Probe.log).toEqual(["alarm:cleared"]);
  });

  it("does not keep an object in memory for being looked at", async () => {
    const probes = ns();
    await call(probes, "a", "/fast");
    for (let minute = 1; minute < 5; minute += 1) {
      clock.now += 60_000;
      await probes.look("a", "look", () => "seen");
      expect(probes.sweep()).toBe(0);
    }
    clock.now += 60_000;
    await probes.look("a", "look", () => "seen");
    expect(probes.sweep()).toBe(1);
    // One made only to be looked at goes at once; one that was used meanwhile stays.
    await probes.look("b", "look", () => "seen");
    await vi.waitFor(() => expect(probes.liveCount).toBe(0));
    const looking = probes.look("c", "look", () => "seen");
    await call(probes, "c", "/fast");
    await looking;
    expect(probes.sweep()).toBe(0);
  });

  it("keeps an object in memory while used, and drops an idle one with no alarm on a sweep", async () => {
    const probes = ns();
    const first = await (await call(probes, "a", "/fast")).text();
    expect(probes.sweep(clock.now + IDLE_EVICT_MS - 1)).toBe(0);
    expect(await (await call(probes, "a", "/fast")).text()).toBe(first);
    expect(probes.sweep(clock.now + IDLE_EVICT_MS)).toBe(1);
    expect(await (await call(probes, "a", "/fast")).text()).not.toBe(first);

    await call(probes, "b", "/set?at=999999");
    expect(probes.sweep(clock.now + 10 * IDLE_EVICT_MS)).toBe(1); // only "a"; "b" waits for its alarm
  });
});

it("lets a replaced object reach no other object any more, from a timer it left running", async () => {
  const others = ns();
  const namespace = ns();
  const { object } = namespace.instance("room");
  const own = stubsFor(object.state, others);
  const ask = () => own.get(own.idFromName("list")).fetch(new Request("https://probe/fast"));
  await ask();
  expect(Probe.log).toEqual(["fast"]);
  namespace.startOver();
  await expect(ask()).rejects.toThrow("replaced");
  expect(Probe.log).toEqual(["fast"]);
});
