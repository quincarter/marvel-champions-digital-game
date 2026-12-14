import {
  type AddressTestDeps,
  type AddressTestInput,
  CERTIFICATE_WARN_MS,
  MAX_REPLY_BYTES,
  type NetworkProbe,
  PROBE_PATH,
  PROBE_QUERY,
  type ProbeArrival,
  STAY_MS,
  STEP_MS,
  TEST_MS,
  testAddress,
} from "./address-test.js";

const NOW = 1_800_000_000_000;
const HEALTH = JSON.stringify({ ok: true, server: "mc-room-server", name: "Game night", rooms: 0, sockets: 0 });

/** A network of the test's own: what each address answers, and what the WebSocket step finds. */
function network(over: Partial<AddressTestDeps> & { arrival?: ProbeArrival | null; stays?: boolean } = {}) {
  const asked: string[] = [];
  const probes: { value: string; closed: boolean }[] = [];
  let clock = NOW;
  const probe = (): NetworkProbe => {
    const entry = { value: "a".repeat(32), closed: false };
    probes.push(entry);
    return {
      value: entry.value,
      arrival: () => (over.arrival === undefined ? { forwarded: true } : over.arrival),
      close: () => void (entry.closed = true),
    };
  };
  const deps: AddressTestDeps = {
    now: () => clock,
    lookup: async (host) => {
      asked.push(`lookup ${host}`);
      return ["203.0.113.7"];
    },
    certificate: async (host, port) => {
      asked.push(`tls ${host}:${port}`);
      return { trusted: true, until: NOW + 90 * 24 * 60 * 60 * 1000 };
    },
    get: async (url) => {
      asked.push(`get ${url.href}`);
      // The players' port is not open on the internet address, unless a test says so.
      if (url.protocol === "http:" && url.hostname === "rooms.example.com") throw new Error("ECONNREFUSED");
      return { status: 200, body: HEALTH };
    },
    socket: async (url) => {
      asked.push(`socket ${url.href}`);
      return { opened: true, stayed: over.stays ?? true };
    },
    ...over,
  };
  return { deps, asked, probes, probe, tick: (ms: number) => void (clock += ms) };
}

const input = (probe: AddressTestInput["probe"], over: Partial<AddressTestInput> = {}): AddressTestInput => ({
  address: "https://rooms.example.com",
  reach: "internet",
  proxy: true,
  port: 8787,
  probe,
  ...over,
});

const results = (test: Awaited<ReturnType<typeof testAddress>>) => test.checks.map((c) => `${c.key}:${c.result}`);

describe("the address test (#1454)", () => {
  it("passes an address over the internet whose name, certificate and WebSocket all work, trying only fixed paths", async () => {
    const net = network();
    const test = await testAddress(input(net.probe), net.deps);
    expect(test).toEqual({
      address: "https://rooms.example.com",
      at: NOW,
      checks: [
        { key: "name", result: "ok", to: ["203.0.113.7"] },
        { key: "https", result: "ok", until: NOW + 90 * 24 * 60 * 60 * 1000 },
        { key: "server", result: "ok" },
        { key: "live", result: "ok" },
        { key: "proxy", result: "ok" },
      ],
    });
    expect(net.asked).toEqual([
      "lookup rooms.example.com",
      "tls rooms.example.com:443",
      "get https://rooms.example.com/health",
      `socket wss://rooms.example.com${PROBE_PATH}?${PROBE_QUERY}=${"a".repeat(32)}`,
      `get http://rooms.example.com:8787/health`,
    ]);
    expect(net.probes, "the value is good only for this test").toEqual([{ value: "a".repeat(32), closed: true }]);
  });

  it("keeps a path in front of every fixed path, and tests an address at home without a name or certificate", async () => {
    const prefixed = network();
    await testAddress(input(prefixed.probe, { address: "https://example.com/rooms" }), prefixed.deps);
    expect(prefixed.asked).toContain("get https://example.com/rooms/health");
    expect(prefixed.asked.find((line) => line.startsWith("socket"))).toBe(
      `socket wss://example.com/rooms${PROBE_PATH}?${PROBE_QUERY}=${"a".repeat(32)}`,
    );

    const home = network();
    const test = await testAddress(
      input(home.probe, { address: "http://192.168.1.20:8787", reach: "home" }),
      home.deps,
    );
    expect(results(test)).toEqual(["server:ok", "live:ok", "proxy:ok"]);
    expect(home.asked).toEqual([
      "get http://192.168.1.20:8787/health",
      `socket ws://192.168.1.20:8787${PROBE_PATH}?${PROBE_QUERY}=${"a".repeat(32)}`,
    ]);
  });

  it("lists at most three of the addresses a name has", async () => {
    const net = network({ lookup: async () => ["1.1.1.1", "2.2.2.2", "3.3.3.3", "4.4.4.4"] });
    expect((await testAddress(input(net.probe), net.deps)).checks[0]).toEqual({
      key: "name",
      result: "ok",
      to: ["1.1.1.1", "2.2.2.2", "3.3.3.3"],
    });
  });

  it("stops at a name that leads nowhere, and tries nothing else on it", async () => {
    for (const lookup of [async () => [], async () => Promise.reject(new Error("ENOTFOUND secret-resolver"))]) {
      const net = network({ lookup });
      const test = await testAddress(input(net.probe), net.deps);
      expect(results(test)).toEqual([
        "name:failed",
        "https:skipped",
        "server:skipped",
        "live:skipped",
        "proxy:skipped",
      ]);
      expect(net.asked).toEqual([]);
      expect(JSON.stringify(test)).not.toContain("secret-resolver");
    }
  });

  it("fails a certificate browsers would refuse, and warns a fortnight before one runs out", async () => {
    const refused = network({ certificate: async () => ({ trusted: false, until: NOW + 1000 }) });
    expect(results(await testAddress(input(refused.probe), refused.deps))).toEqual([
      "name:ok",
      "https:failed",
      "server:skipped",
      "live:skipped",
      "proxy:skipped",
    ]);
    const broken = network({ certificate: async () => Promise.reject(new Error("ECONNREFUSED")) });
    expect(results(await testAddress(input(broken.probe), broken.deps))[1]).toBe("https:failed");

    const until = NOW + CERTIFICATE_WARN_MS - 1;
    const soon = network({ certificate: async () => ({ trusted: true, until }) });
    expect((await testAddress(input(soon.probe), soon.deps)).checks[1]).toEqual({
      key: "https",
      result: "check",
      until,
    });
    const unknown = network({ certificate: async () => ({ trusted: true }) });
    expect((await testAddress(input(unknown.probe), unknown.deps)).checks[1]).toEqual({ key: "https", result: "ok" });
  });

  it("tells another server on the address, or nobody answering, apart, and never what answered", async () => {
    const other = network({
      get: async () => ({ status: 200, body: JSON.stringify({ server: "something-else", secret: "internal-token" }) }),
    });
    const wrong = await testAddress(input(other.probe), other.deps);
    expect(wrong.checks[2]).toEqual({ key: "server", result: "failed", other: true });
    expect(JSON.stringify(wrong)).not.toContain("internal-token");
    expect(results(wrong).slice(3)).toEqual(["live:skipped", "proxy:skipped"]);

    for (const reply of [
      { status: 301, body: "" },
      { status: 200, body: "<html>not json</html>" },
      { status: 404, body: HEALTH },
    ]) {
      const net = network({ get: async () => reply });
      expect((await testAddress(input(net.probe), net.deps)).checks[2]).toEqual({
        key: "server",
        result: "failed",
        other: true,
      });
    }
    const silent = network({ get: async () => Promise.reject(new Error("ETIMEDOUT 10.0.0.1")) });
    const none = await testAddress(input(silent.probe), silent.deps);
    expect(none.checks[2]).toEqual({ key: "server", result: "failed" });
    expect(JSON.stringify(none)).not.toContain("10.0.0.1");
  });

  it("counts a WebSocket as live only when it stayed open and this server saw its one-time value", async () => {
    // Another room server takes the connection and then turns it away for its password.
    for (const stays of [true, false]) {
      const elsewhere = network({ arrival: null, stays });
      const lost = await testAddress(input(elsewhere.probe), elsewhere.deps);
      expect(lost.checks[2]).toEqual({ key: "server", result: "failed", other: true });
      expect(results(lost).slice(3)).toEqual(["live:skipped", "proxy:skipped"]);
      expect(elsewhere.probes[0]?.closed).toBe(true);
    }

    const dropped = network({ stays: false });
    expect(results(await testAddress(input(dropped.probe), dropped.deps)).slice(3)).toEqual([
      "live:failed",
      "proxy:skipped",
    ]);
    const refused = network({ socket: async () => ({ opened: false, stayed: false }) });
    expect((await testAddress(input(refused.probe), refused.deps)).checks[3]).toEqual({
      key: "live",
      result: "failed",
    });
    const crashed = network({ socket: async () => Promise.reject(new Error("socket hang up")) });
    expect((await testAddress(input(crashed.probe), crashed.deps)).checks[3]).toEqual({
      key: "live",
      result: "failed",
    });
    expect(crashed.probes[0]?.closed, "closed whatever happened").toBe(true);
  });

  it("says which way to turn Behind a proxy from how the test's own connection came in", async () => {
    const proxied = network({ arrival: { forwarded: true } });
    expect((await testAddress(input(proxied.probe, { proxy: false }), proxied.deps)).checks[4]).toEqual({
      key: "proxy",
      result: "check",
      turn: "on",
    });
    expect((await testAddress(input(proxied.probe, { proxy: true }), proxied.deps)).checks[4]).toEqual({
      key: "proxy",
      result: "ok",
    });
    const direct = network({ arrival: { forwarded: false } });
    const home = { reach: "home", address: "http://192.168.1.20:8787" } as const;
    expect((await testAddress(input(direct.probe, { ...home, proxy: true }), direct.deps)).checks.at(-1)).toEqual({
      key: "proxy",
      result: "check",
      turn: "off",
    });
    expect((await testAddress(input(direct.probe, { ...home, proxy: false }), direct.deps)).checks.at(-1)).toEqual({
      key: "proxy",
      result: "ok",
    });
    // Over HTTPS there is always a proxy: one that says nothing about the player is what needs a change, not the switch.
    for (const proxy of [true, false])
      expect((await testAddress(input(direct.probe, { proxy }), direct.deps)).checks[4]).toEqual({
        key: "proxy",
        result: "check",
        turn: "header",
      });
  });

  it("adds the players' port only for an address over the internet, when a room server answers there", async () => {
    const open = network({ get: async (url) => (open.asked.push(`get ${url.href}`), { status: 200, body: HEALTH }) });
    const exposed = await testAddress(input(open.probe), open.deps);
    expect(open.asked.at(-1)).toBe("get http://rooms.example.com:8787/health");
    // The same reply for the address and for the port: a room server on both.
    expect(exposed.checks.at(-1)).toEqual({ key: "port", result: "check", port: 8787 });

    const closed = network({
      get: async (url) =>
        url.protocol === "http:" ? Promise.reject(new Error("ECONNREFUSED")) : { status: 200, body: HEALTH },
    });
    expect(results(await testAddress(input(closed.probe), closed.deps))).not.toContain("port:check");
    const another = network({
      get: async (url) => ({ status: 200, body: url.protocol === "http:" ? '{"server":"nginx"}' : HEALTH }),
    });
    expect(results(await testAddress(input(another.probe), another.deps))).not.toContain("port:check");

    const home = network();
    await testAddress(input(home.probe, { address: "http://192.168.1.20:8787", reach: "home" }), home.deps);
    expect(home.asked.filter((line) => line.startsWith("get"))).toEqual(["get http://192.168.1.20:8787/health"]);
    const same = network();
    await testAddress(input(same.probe, { address: "https://rooms.example.com:8787" }), same.deps);
    expect(
      same.asked.filter((line) => line.includes("http://")),
      "its own port is not another one",
    ).toEqual([]);
    const unnamed = network({ lookup: async () => [] });
    await testAddress(input(unnamed.probe), unnamed.deps);
    expect(unnamed.asked).toEqual([]);
  });

  it("gives each step and the whole test a time limit", async () => {
    const limits: number[] = [];
    const net = network();
    const slow: AddressTestDeps = {
      ...net.deps,
      lookup: async (_host, ms) => (limits.push(ms), ["203.0.113.7"]),
      certificate: async (_host, _port, ms) => (limits.push(ms), { trusted: true }),
      get: async (url, ms, max) => {
        limits.push(ms, max);
        // Every step takes all it is given.
        net.tick(ms);
        return { status: 200, body: HEALTH };
      },
      socket: async (_url, ms, stay) => (limits.push(ms, stay), { opened: true, stayed: true }),
    };
    const test = await testAddress(input(net.probe), slow);
    expect(limits[0]).toBe(STEP_MS);
    expect(limits).toContain(MAX_REPLY_BYTES);
    expect(limits).toContain(STAY_MS);
    // Name and certificate answer at once; /health and the port each use up the 5 s they are given, which fits in 15 s.
    expect(results(test)).toEqual(["name:ok", "https:ok", "server:ok", "live:ok", "proxy:ok", "port:check"]);

    // A test that has used its time tries no more steps.
    const late = network();
    const eaten: AddressTestDeps = {
      ...late.deps,
      lookup: async () => (late.tick(TEST_MS), ["203.0.113.7"]),
    };
    const out = await testAddress(input(late.probe), eaten);
    expect(results(out)).toEqual(["name:ok", "https:failed", "server:skipped", "live:skipped", "proxy:skipped"]);
    expect(late.asked).toEqual([]);
  });

  it("returns nothing but the fields it is agreed to", async () => {
    const net = network({
      get: async () => ({ status: 200, body: HEALTH }),
      certificate: async () => ({
        trusted: true,
        until: NOW + CERTIFICATE_WARN_MS * 10,
        ...({ subject: "CN=secret" } as object),
      }),
    });
    const test = await testAddress(input(net.probe), net.deps);
    expect(Object.keys(test).sort()).toEqual(["address", "at", "checks"]);
    expect(JSON.stringify(test)).not.toMatch(/secret|mc-room-server|Game night/);
  });
});
