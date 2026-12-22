import { request as httpRequest } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { WebSocket } from "ws";
import type { AdminLogEntry } from "@mc/room-admin/api";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import { createRoomServer, type RoomServer } from "../server.js";
import { ACCESS, ENTERED, newSettings, PROTOCOLS } from "../test-access.js";
import { ensureFirstAdmin, resetAdmin } from "./first-admin.js";
import { createAdminServer, ROOMS_FRESH_MS, type AdminServer } from "./server.js";
import type { ServerSettings } from "../settings.js";
import { SIGN_IN_TRIES, SIGN_IN_WINDOW_MS } from "../sign-in-limiter.js";
import { AdminStore, LOG_KEPT_MS, SESSION_IDLE_MS, SESSION_MAX_MS } from "./store.js";

const PASSWORD = "four random words here";
const GAME = "https://marvel.champions-digital-game.com";

let clock: number;
let store: AdminStore;
let rooms: RoomServer;
let admin: AdminServer;
let base: string;
let firstPassword: string;

let settings: ServerSettings;
let remove: () => void;

beforeEach(async () => {
  clock = 1_800_000_000_000;
  store = new AdminStore(":memory:");
  firstPassword = (await ensureFirstAdmin(store, clock))!;
  ({ settings, remove } = newSettings());
  rooms = createRoomServer({
    access: ACCESS,
    database: ":memory:",
    name: "Game night",
    log: () => {},
  });
  admin = createAdminServer({ store, rooms, settings, now: () => clock, log: () => {} });
  base = `http://127.0.0.1:${await admin.listen(0)}`;
});

afterEach(async () => {
  await admin.close();
  store.close();
  await rooms.close();
  remove();
});

interface Reply {
  readonly status: number;
  readonly headers: Headers;
  // Each test reads the shape of the one route it called.
  readonly body: any;
}

/** A browser with its two cookies: the session, and the one that says it was signed in before. */
class Browser {
  cookie = "";
  /** By user: each has a cookie of their own. */
  readonly devices = new Map<string, string>();

  async call(method: string, path: string, body?: object, headers: Record<string, string> = {}): Promise<Reply> {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(method === "GET" ? {} : { "Content-Type": "application/json" }),
        Cookie: [this.cookie, ...[...this.devices].map((device) => device.join("="))].filter(Boolean).join("; "),
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    for (const set of res.headers.getSetCookie()) {
      const cookie = set.split(";")[0]!;
      const [name = "", value = ""] = cookie.split("=");
      if (name.includes("_device_")) this.devices.set(name, value);
      else this.cookie = cookie;
    }
    const text = await res.text();
    return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : undefined };
  }

  signIn(name: string, password: string): Promise<Reply> {
    return this.call("POST", "/api/sign-in", { name, password });
  }
}

/** Signed in as the first owner, with their own password set. */
async function owner(): Promise<Browser> {
  const browser = new Browser();
  expect((await browser.signIn("admin", firstPassword)).status).toBe(200);
  expect((await browser.call("POST", "/api/password", { next: PASSWORD })).status).toBe(200);
  return browser;
}

/** Adds a user and signs them in with their own password. */
async function added(by: Browser, name: string, role: string): Promise<Browser> {
  const made = await by.call("POST", "/api/users", { name, role });
  expect(made.status).toBe(201);
  const browser = new Browser();
  expect((await browser.signIn(name, made.body.password)).status).toBe(200);
  expect((await browser.call("POST", "/api/password", { next: `${PASSWORD} ${name}` })).status).toBe(200);
  return browser;
}

describe("the first sign-in", () => {
  it("makes one admin, with a new one-time password at every start until they have chosen their own", async () => {
    expect(firstPassword).toMatch(/^([2-9A-HJKMNP-TV-Z]{5}-){3}[2-9A-HJKMNP-TV-Z]{5}$/);
    // Signed in, but gone before choosing one.
    expect((await new Browser().signIn("admin", firstPassword)).status).toBe(200);
    const missed = firstPassword;
    firstPassword = (await ensureFirstAdmin(store, clock))!;
    expect((await new Browser().signIn("admin", missed)).status).toBe(401);
    await owner();
    expect(await ensureFirstAdmin(store, clock)).toBeNull();
    expect((await new Browser().signIn("admin", PASSWORD)).status).toBe(200);
    expect(store.users()).toHaveLength(1);
  });

  it("is never made again for a server with other users", async () => {
    await added(await owner(), "mara", "owner");
    store.setPassword("admin", "another hash", true);
    expect(await ensureFirstAdmin(store, clock)).toBeNull();
  });

  it("leaves a password from reset-admin alone, whether or not anybody had come in before", async () => {
    const enters = async (password: string) => (await new Browser().signIn("admin", password)).status;
    const early = (await resetAdmin(store, clock))!.password;
    expect([await ensureFirstAdmin(store, clock), await enters(early)]).toEqual([null, 200]);
    firstPassword = early;
    await owner();
    const later = (await resetAdmin(store, clock))!.password;
    expect([await ensureFirstAdmin(store, clock), await enters(later)]).toEqual([null, 200]);
  });

  it("opens nothing until the one-time password is replaced", async () => {
    const browser = new Browser();
    const signedIn = await browser.signIn("Admin", firstPassword);
    expect(signedIn.body.user).toMatchObject({ name: "admin", role: "owner", mustChange: true });
    for (const path of ["/api/overview", "/api/rooms", "/api/users", "/api/log"]) {
      expect(await browser.call("GET", path)).toMatchObject({ status: 403, body: { reason: "change-password" } });
    }
    expect((await browser.call("GET", "/api/me")).status).toBe(200);

    expect((await browser.call("POST", "/api/password", { next: "short" })).body.reason).toBe("too-short");
    expect((await browser.call("POST", "/api/password", { next: firstPassword })).body.reason).toBe("same-password");
    const changed = await browser.call("POST", "/api/password", { next: PASSWORD });
    expect(changed.body.user.mustChange).toBe(false);
    expect((await browser.call("GET", "/api/overview")).status).toBe(200);
    expect((await new Browser().signIn("admin", firstPassword)).status).toBe(401);
  });
});

describe("the settings", () => {
  it("are an owner's to see and change, and work on the running server at once", async () => {
    const browser = await owner();
    const before = (await browser.call("GET", "/api/settings")).body;
    expect(before).toMatchObject({ name: "Room server", reach: null, locked: {}, homeAddresses: [] });
    const change = { name: "Attic", reach: "home", address: "192.168.1.20:8787", password: "friday night" };
    const changed = await browser.call("PATCH", "/api/settings", change);
    expect(changed).toMatchObject({ status: 200, body: { ...change, address: "http://192.168.1.20:8787" } });
    expect(rooms.health().name).toBe("Attic");
    const { port } = new URL(`http://x:${await rooms.listen(0, "127.0.0.1")}`);
    const enter = (password: string) =>
      fetch(`http://127.0.0.1:${port}/access`, { method: "POST", body: JSON.stringify({ password }) });
    expect([(await enter("friday night")).status, (await enter(before.password)).status]).toEqual([200, 401]);

    const { entries } = (await browser.call("GET", "/api/log")).body;
    expect(entries.slice(0, 3).map(({ action, target }: AdminLogEntry) => [action, target])).toEqual([
      ["change-join-password", undefined],
      ["change-network", undefined],
      ["rename-server", "Attic"],
    ]);
    expect(JSON.stringify(entries)).not.toContain("friday night");

    const mara = await added(browser, "mara", "moderator");
    for (const method of ["GET", "PATCH"]) {
      const body = method === "PATCH" ? { name: "Mine" } : undefined;
      expect((await mara.call(method, "/api/settings", body)).status, method).toBe(403);
    }
  });

  it("refuse a change with its reason, and one that makes no sense", async () => {
    const browser = await owner();
    const refused = await browser.call("PATCH", "/api/settings", { name: "Attic", password: "short" });
    expect(refused).toMatchObject({ status: 400, body: { reason: "password-short" } });
    expect(rooms.health().name, "nothing of it was taken").not.toBe("Attic");
    expect(await browser.call("PATCH", "/api/settings", { join: "code" }), "no official service").toMatchObject({
      status: 400,
      body: { reason: "no-service" },
    });
    for (const body of [{ name: 5 }, { reach: "moon" }, { join: "friends" }, { setUp: false }]) {
      expect(await browser.call("PATCH", "/api/settings", body)).toMatchObject({ body: { reason: "bad-request" } });
    }
  });

  it("are still to be set up until an owner says it is done, which only owners are told", async () => {
    const browser = await owner();
    const asked = async (who: Browser) => (await who.call("GET", "/api/me")).body.user.toSetUp;
    const mara = await added(browser, "mara", "moderator");
    expect([await asked(browser), await asked(mara)]).toEqual([true, false]);
    await browser.call("PATCH", "/api/settings", { setUp: true });
    expect(await asked(browser)).toBe(false);
  });
});

describe("Live now and Behind a proxy", () => {
  it("are an owner's to turn on and off, work on the running server at once, and are logged with the way they were turned", async () => {
    const browser = await owner();
    expect((await browser.call("GET", "/api/settings")).body).toMatchObject({
      liveList: true,
      proxy: false,
      origins: null,
      port: 8787,
      locked: {},
    });
    const port = await rooms.listen(0, "127.0.0.1");
    const limiters = () => [
      ...(rooms.env.RATE_LIMITER as unknown as { instances: Map<string, unknown> }).instances.keys(),
    ];
    // The server takes the panel's password as soon as the panel is first used, so a player signs in with that.
    const create = async () => {
      const entered = await fetch(`http://127.0.0.1:${port}/access`, {
        method: "POST",
        body: JSON.stringify({ password: settings.access.password }),
      });
      const { token } = (await entered.json()) as { token?: string };
      return fetch(`http://127.0.0.1:${port}/room`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, Origin: GAME, "X-Forwarded-For": "9.9.9.9" },
        body: "{}",
      });
    };
    await browser.call("PATCH", "/api/settings", { name: "Attic" });
    await create();
    expect(limiters()).toEqual(["ip:127.0.0.1"]);

    const changed = await browser.call("PATCH", "/api/settings", { liveList: false, proxy: true });
    expect(changed).toMatchObject({ status: 200, body: { liveList: false, proxy: true } });
    expect(rooms.env.LIVE_LIST).toBe("false");
    await create();
    expect(limiters()).toEqual(["ip:127.0.0.1", "ip:9.9.9.9"]);
    // Said again, or sent along with another change, it is neither a change nor a line in the log.
    await browser.call("PATCH", "/api/settings", { liveList: false, proxy: true, name: "Attic" });
    await browser.call("PATCH", "/api/settings", { liveList: true });
    expect(rooms.env.LIVE_LIST).toBe("true");
    await browser.call("PATCH", "/api/settings", { proxy: false });
    const { entries } = (await browser.call("GET", "/api/log")).body;
    expect(entries.slice(0, 5).map(({ action, target }: AdminLogEntry) => [action, target])).toEqual([
      ["change-proxy", "off"],
      ["change-live-list", "on"],
      ["change-proxy", "on"],
      ["change-live-list", "off"],
      ["rename-server", "Attic"],
    ]);
  });

  it("refuse what is not on or off, and what TRUST_PROXY has already decided", async () => {
    const browser = await owner();
    for (const body of [{ liveList: "no" }, { proxy: 1 }, { liveList: null }]) {
      expect(await browser.call("PATCH", "/api/settings", body)).toMatchObject({
        status: 400,
        body: { reason: "bad-request" },
      });
    }
    // The same sessions, on a server whose environment has decided.
    const set = newSettings({ TRUST_PROXY: "true", ALLOWED_ORIGINS: "https://a.test" });
    const locked = createAdminServer({ store, rooms, settings: set.settings, now: () => clock, log: () => {} });
    const first = base;
    base = `http://127.0.0.1:${await locked.listen(0)}`;
    try {
      expect((await browser.call("GET", "/api/settings")).body).toMatchObject({
        proxy: true,
        origins: "https://a.test",
        locked: { proxy: "TRUST_PROXY" },
      });
      expect(await browser.call("PATCH", "/api/settings", { proxy: false })).toMatchObject({
        status: 400,
        body: { reason: "locked" },
      });
      expect(await browser.call("PATCH", "/api/settings", { proxy: true, liveList: false })).toMatchObject({
        status: 200,
        body: { proxy: true, liveList: false },
      });
    } finally {
      base = first;
      await locked.close();
      set.remove();
    }
  });
});

describe("Find on home network", () => {
  it("is an owner's to turn off and on, tells the server at once, and is logged when it is what was changed", async () => {
    const heard: boolean[] = [];
    let taken = false;
    const first = base;
    const home = createAdminServer({
      store,
      rooms,
      settings,
      now: () => clock,
      log: () => {},
      canBeFound: true,
      findPortTaken: () => taken,
      settingsChanged: async () => {
        await new Promise((done) => setTimeout(done, 5));
        heard.push(settings.findable);
        taken = settings.findable;
      },
    });
    const browser = await owner();
    expect((await browser.call("GET", "/api/settings")).body).toMatchObject({ findable: false, canBeFound: false });
    base = `http://127.0.0.1:${await home.listen(0)}`;
    try {
      const save = async (body: object) => (await browser.call("PATCH", "/api/settings", body)).body;
      expect(await save({ reach: "home" })).toMatchObject({
        findable: true,
        canBeFound: true,
        findPortTaken: true,
      });
      expect(await save({ findable: false })).toMatchObject({ findable: false });
      expect(await save({ findable: true })).toMatchObject({ findable: true });
      expect(heard).toEqual([true, false, true]);
      expect(await browser.call("PATCH", "/api/settings", { findable: "yes" })).toMatchObject({ status: 400 });
      const { entries } = (await browser.call("GET", "/api/log")).body;
      expect(entries.slice(0, 3).map(({ action, target }: AdminLogEntry) => [action, target])).toEqual([
        ["change-findable", "on"],
        ["change-findable", "off"],
        ["change-network", undefined],
      ]);
    } finally {
      base = first;
      await home.close();
    }
  });
});

describe("the address test", () => {
  const RESULT = {
    address: "https://rooms.example.com",
    at: 1,
    checks: [{ key: "name", result: "ok", to: ["203.0.113.7"] }],
  } as const;
  let inputs: Parameters<NonNullable<Parameters<typeof createAdminServer>[0]["testAddress"]>>[0][];
  let finish: ((answer: () => typeof RESULT) => void)[];
  let tester: AdminServer;

  /** An admin port whose test waits to be let go, on the same store and settings. */
  beforeEach(async () => {
    inputs = [];
    finish = [];
    tester = createAdminServer({
      store,
      rooms,
      settings,
      now: () => clock,
      log: () => {},
      testAddress: (input) =>
        new Promise((resolve, reject) => {
          inputs.push(input);
          finish.push((answer) => {
            try {
              resolve(answer() as never);
            } catch (error) {
              reject(error);
            }
          });
        }),
    });
    base = `http://127.0.0.1:${await tester.listen(0)}`;
  });
  afterEach(() => tester.close());

  const save = (browser: Browser) =>
    browser.call("PATCH", "/api/settings", { reach: "internet", address: "rooms.example.com" });

  it("is refused while no address is saved, and tries the saved one, with what the server is set to, when there is", async () => {
    const browser = await owner();
    expect(await browser.call("POST", "/api/network/test")).toMatchObject({
      status: 409,
      body: { reason: "no-address" },
    });
    expect(inputs).toEqual([]);
    await save(browser);
    await browser.call("PATCH", "/api/settings", { proxy: true });
    const asking = browser.call("POST", "/api/network/test");
    await vi.waitFor(() => expect(inputs).toHaveLength(1));
    // Nothing the browser sends is tried: the address is the saved one.
    expect(inputs[0]).toMatchObject({
      address: "https://rooms.example.com",
      reach: "internet",
      proxy: true,
      port: 8787,
    });
    expect(inputs[0]!.probe).toBe(rooms.probe);
    finish[0]!(() => RESULT);
    expect(await asking).toMatchObject({ status: 200, body: RESULT });
  });

  it("runs one at a time, and again once it is over, even one that went wrong", async () => {
    const browser = await owner();
    await save(browser);
    const first = browser.call("POST", "/api/network/test");
    await vi.waitFor(() => expect(inputs).toHaveLength(1));
    expect(await browser.call("POST", "/api/network/test")).toMatchObject({
      status: 409,
      body: { reason: "test-running" },
    });
    expect(inputs, "the second one tried nothing").toHaveLength(1);
    finish[0]!(() => {
      throw new Error("something unexpected");
    });
    expect((await first).status).toBe(500);
    const again = browser.call("POST", "/api/network/test");
    await vi.waitFor(() => expect(inputs).toHaveLength(2));
    finish[1]!(() => RESULT);
    expect((await again).status).toBe(200);
  });

  it("is an owner's, from this panel's own pages, and tells nothing to a session that ended while it ran", async () => {
    const browser = await owner();
    await save(browser);
    const mara = await added(browser, "mara", "moderator");
    expect(await mara.call("POST", "/api/network/test")).toMatchObject({
      status: 403,
      body: { reason: "owners-only" },
    });
    expect(await new Browser().call("POST", "/api/network/test")).toMatchObject({ status: 401 });
    expect(
      await browser.call("POST", "/api/network/test", undefined, { Origin: "https://evil.example" }),
    ).toMatchObject({ status: 403, body: { reason: "other-site" } });
    expect(inputs).toEqual([]);

    const asking = browser.call("POST", "/api/network/test");
    await vi.waitFor(() => expect(inputs).toHaveLength(1));
    // The owner is made a moderator while the test runs.
    store.addUser("second", "owner", "hash", clock);
    expect(store.updateUser("admin", { role: "moderator" })).toBe(true);
    finish[0]!(() => RESULT);
    const answer = await asking;
    expect(answer.status).toBe(403);
    expect(JSON.stringify(answer.body)).not.toContain("rooms.example.com");
  });
});

describe("sessions", () => {
  it("answers 401 without one, and after signing out", async () => {
    expect((await new Browser().call("GET", "/api/rooms")).status).toBe(401);
    const browser = await owner();
    const { cookie } = browser;
    expect((await browser.call("POST", "/api/sign-out")).status).toBe(204);
    browser.cookie = cookie;
    expect((await browser.call("GET", "/api/me")).status).toBe(401);
  });

  it("ends the session a browser had when it signs in again", async () => {
    const browser = await owner();
    const old = new Browser();
    old.cookie = browser.cookie;
    expect((await browser.signIn("admin", PASSWORD)).status).toBe(200);
    expect((await old.call("GET", "/api/me")).status).toBe(401);
  });

  it("keeps the cookie from scripts and other sites, and marks it Secure behind HTTPS", async () => {
    const plain = await new Browser().signIn("admin", firstPassword);
    const [session, device] = plain.headers.getSetCookie();
    expect(session).toMatch(/; HttpOnly; SameSite=Strict$/);
    expect(device).toMatch(/; HttpOnly; SameSite=Strict; Max-Age=\d+$/);
    const secure = await new Browser().call(
      "POST",
      "/api/sign-in",
      { name: "admin", password: firstPassword },
      { "X-Forwarded-Proto": "https" },
    );
    for (const cookie of secure.headers.getSetCookie()) expect(cookie).toContain("; Secure");
  });

  it("is one server's alone: another on the same host neither replaces nor ends it", async () => {
    const otherStore = new AdminStore(":memory:");
    const otherPassword = (await ensureFirstAdmin(otherStore, clock))!;
    const other = createAdminServer({ store: otherStore, rooms, settings, now: () => clock, log: () => {} });
    try {
      const there = `http://127.0.0.1:${await other.listen(0)}`;
      // One browser: a cookie of the same name is replaced whichever port set it, and every cookie goes to both.
      const jar = new Map<string, string>();
      const call = async (at: string, path: string, body?: object): Promise<number> => {
        const res = await fetch(`${at}${path}`, {
          method: body ? "POST" : "GET",
          headers: {
            ...(body ? { "Content-Type": "application/json" } : {}),
            Cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; "),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        });
        for (const set of res.headers.getSetCookie()) {
          const [name, value] = set.split(";")[0]!.split("=");
          jar.set(name!, value ?? "");
        }
        return res.status;
      };
      expect(await call(base, "/api/sign-in", { name: "admin", password: firstPassword })).toBe(200);
      expect(await call(there, "/api/sign-in", { name: "admin", password: otherPassword })).toBe(200);
      expect([await call(base, "/api/me"), await call(there, "/api/me")]).toEqual([200, 200]);
      expect(await call(there, "/api/sign-out", {})).toBe(204);
      expect([await call(base, "/api/me"), await call(there, "/api/me")]).toEqual([200, 401]);
    } finally {
      await other.close();
      otherStore.close();
    }
  });

  it("ends after a day unused, and after a week whatever happens", async () => {
    const idle = await owner();
    clock += SESSION_IDLE_MS;
    expect((await idle.call("GET", "/api/me")).status).toBe(401);

    const busy = new Browser();
    await busy.signIn("admin", PASSWORD);
    const began = clock;
    while (clock + SESSION_IDLE_MS / 2 < began + SESSION_MAX_MS) {
      clock += SESSION_IDLE_MS / 2;
      expect((await busy.call("GET", "/api/me")).status).toBe(200);
    }
    clock = began + SESSION_MAX_MS;
    expect((await busy.call("GET", "/api/me")).status).toBe(401);
  });

  it("ends after a day on a panel nobody touched, though the page kept asking", async () => {
    const left = await owner();
    for (let hours = 0; hours < 23; hours += 1) {
      clock += 60 * 60_000;
      expect((await left.call("GET", "/api/me", undefined, { "X-Admin-Unattended": "1" })).status).toBe(200);
    }
    clock += 60 * 60_000;
    expect((await left.call("GET", "/api/me", undefined, { "X-Admin-Unattended": "1" })).status).toBe(401);
  });

  it("ends everywhere else when the password changes, which needs the current one", async () => {
    const here = await owner();
    const there = new Browser();
    await there.signIn("admin", PASSWORD);
    const next = "another few random words";
    const wrong = await here.call("POST", "/api/password", { next, current: "not the password" });
    expect(wrong).toMatchObject({ status: 403, body: { reason: "wrong-password" } });
    expect((await here.call("POST", "/api/password", { next })).status).toBe(400);
    expect((await here.call("POST", "/api/password", { next, current: PASSWORD })).status).toBe(200);
    expect((await here.call("GET", "/api/me")).status).toBe(200);
    expect((await there.call("GET", "/api/me")).status).toBe(401);
  });
});

describe("guessing passwords", () => {
  it("makes an address wait after too many wrong ones, even for the right one", async () => {
    for (let i = 0; i < SIGN_IN_TRIES; i += 1) {
      // An unknown user and a wrong password give the same answer.
      const tried = await new Browser().signIn(i % 2 ? "admin" : "nobody", "wrong password");
      expect(tried).toMatchObject({ status: 401, body: { reason: "wrong-password" } });
    }
    const waiting = await new Browser().signIn("admin", firstPassword);
    expect(waiting.status).toBe(429);
    expect(Number(waiting.headers.get("retry-after"))).toBe(SIGN_IN_WINDOW_MS / 1000);
    clock += SIGN_IN_WINDOW_MS;
    expect((await new Browser().signIn("admin", firstPassword)).status).toBe(200);
  });

  it("does not lock out a browser that has signed in before when others use up the shared address", async () => {
    const known = await owner();
    const devices = [...known.devices];
    const [name, device] = devices[0]!;
    for (let i = 0; i < SIGN_IN_TRIES; i += 1) await new Browser().signIn("admin", "wrong password");
    expect((await new Browser().signIn("admin", PASSWORD)).status, "a new browser waits").toBe(429);
    expect((await known.signIn("admin", PASSWORD)).status).toBe(200);
    expect([...known.devices], "one device, however often it signs in").toEqual(devices);

    // It is for its own user only, and has ten tries like an address.
    const borrowed = new Browser();
    borrowed.devices.set(name, device);
    expect((await borrowed.signIn("nobody", "wrong password")).status).toBe(429);
    borrowed.devices.set(name, `${device.startsWith("A") ? "B" : "A"}${device.slice(1)}`);
    expect((await borrowed.signIn("admin", PASSWORD)).status, "a made-up one").toBe(429);
    borrowed.devices.set(name, device);
    for (let i = 0; i < SIGN_IN_TRIES; i += 1) {
      expect((await borrowed.signIn("admin", "wrong password")).status).toBe(401);
    }
    expect((await borrowed.signIn("admin", PASSWORD)).status).toBe(429);
  });

  it("knows each user of a browser two people sign in with, and forgets a device with its password", async () => {
    const shared = await owner();
    const mara = await added(shared, "mara", "moderator");
    for (const [cookie, value] of mara.devices) shared.devices.set(cookie, value);
    expect(shared.devices.size).toBe(2);
    for (let i = 0; i < SIGN_IN_TRIES; i += 1) await new Browser().signIn("admin", "wrong password");
    expect((await shared.signIn("mara", `${PASSWORD} mara`)).status).toBe(200);
    expect((await shared.signIn("admin", PASSWORD)).status).toBe(200);
    store.setPassword("admin", "another hash", false);
    expect((await shared.signIn("admin", "wrong password")).status, "counts with the address again").toBe(429);
  });

  it("counts by the address a proxy passes on only when told to trust it", async () => {
    const from = (at: string, address: string): Promise<number> =>
      fetch(`${at}/api/sign-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": `203.0.113.99, ${address}` },
        body: JSON.stringify({ name: "admin", password: "wrong password" }),
      }).then((res) => res.status);
    const trusting = createAdminServer({ store, rooms, settings, now: () => clock, log: () => {}, trustProxy: true });
    try {
      const behind = `http://127.0.0.1:${await trusting.listen(0)}`;
      for (const at of [behind, base]) {
        for (let i = 0; i < SIGN_IN_TRIES; i += 1) expect(await from(at, "198.51.100.1")).toBe(401);
        expect(await from(at, "198.51.100.1")).toBe(429);
      }
      expect(await from(behind, "198.51.100.2")).toBe(401);
      expect(await from(base, "198.51.100.2"), "made up, for all it knows").toBe(429);
    } finally {
      await trusting.close();
    }
  });

  it("counts tries sent together before checking any of them", async () => {
    const statuses: number[] = [];
    // Four at a time, so none is turned away for being too many at once.
    for (let wave = 0; wave < 4; wave += 1) {
      const tries = Array.from({ length: 4 }, () => new Browser().signIn("admin", "wrong password"));
      statuses.push(...(await Promise.all(tries)).map((reply) => reply.status));
    }
    expect(statuses.filter((status) => status === 401)).toHaveLength(SIGN_IN_TRIES);
    expect(statuses.filter((status) => status === 429)).toHaveLength(16 - SIGN_IN_TRIES);
  });

  it("is not started over by signing in to another account", async () => {
    const mara = await added(await owner(), "mara", "moderator");
    const statuses: number[] = [];
    for (let i = 0; i < SIGN_IN_TRIES + 2; i += 1) {
      statuses.push((await new Browser().signIn("admin", "wrong password")).status);
      if (i < SIGN_IN_TRIES - 1) expect((await mara.signIn("mara", `${PASSWORD} mara`)).status).toBe(200);
    }
    expect(statuses.filter((status) => status === 401)).toHaveLength(SIGN_IN_TRIES);
  });
});

describe("something changing while a password is being checked", () => {
  /** Runs `change` once, after the route has read the store for `name` and while its hash is still running. */
  const meanwhile = (method: "passwordHash" | "user", name: string, change: () => void): void => {
    const real = store[method].bind(store) as (asked: string) => never;
    const spy = vi.spyOn(store, method).mockImplementation((asked: string) => {
      const found = real(asked);
      if (asked === name) {
        spy.mockRestore();
        queueMicrotask(change);
      }
      return found;
    });
  };

  it("refuses the old password when it was reset", async () => {
    await owner();
    meanwhile("passwordHash", "admin", () => store.setPassword("admin", "another hash", true));
    expect((await new Browser().signIn("admin", PASSWORD)).status).toBe(401);
  });

  it("refuses a user who was turned off", async () => {
    const browser = await owner();
    await added(browser, "mara", "moderator");
    meanwhile("passwordHash", "mara", () => store.updateUser("mara", { disabled: true }));
    expect((await new Browser().signIn("mara", `${PASSWORD} mara`)).status).toBe(401);
  });

  it("keeps a reset over the password change it overtook", async () => {
    const browser = await owner();
    meanwhile("passwordHash", "admin", () => store.setPassword("admin", "another hash", true));
    const body = { current: PASSWORD, next: "another few random words" };
    expect((await browser.call("POST", "/api/password", body)).status).toBe(401);
    expect(store.passwordHash("admin")).toBe("another hash");
  });

  it("lets no other process (reset-admin) write between the last check and the new session", async () => {
    const folder = mkdtempSync(join(tmpdir(), "mc-admin-"));
    const file = join(folder, "admin.sqlite");
    const shared = new AdminStore(file);
    const password = (await ensureFirstAdmin(shared, clock))!;
    const there = createAdminServer({ store: shared, rooms, settings, now: () => clock, log: () => {} });
    const again = new AdminStore(file);
    expect(again.serverId, "the same after a restart").toBe(shared.serverId);
    again.close();
    const other = new DatabaseSync(file);
    other.exec("PRAGMA busy_timeout = 0");
    const write = (): void => void other.prepare("UPDATE users SET hash = 'another hash'").run();
    try {
      const url = `http://127.0.0.1:${await there.listen(0)}/api/sign-in`;
      const start = shared.startSession.bind(shared);
      let blocked: unknown = null;
      vi.spyOn(shared, "startSession").mockImplementation((...args) => {
        try {
          write();
        } catch (error) {
          blocked = error;
        }
        return start(...args);
      });
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "admin", password }),
      });
      expect(res.status).toBe(200);
      expect(String(blocked)).toContain("locked");
      // Once the sign-in is done, the other process gets its turn.
      expect(write).not.toThrow();
    } finally {
      other.close();
      await there.close();
      shared.close();
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("adds nobody, and resets nobody, for an owner who was demoted", async () => {
    const browser = await owner();
    const mara = await added(browser, "mara", "owner");
    meanwhile("user", "new", () => store.updateUser("mara", { role: "moderator" }));
    expect((await mara.call("POST", "/api/users", { name: "new", role: "owner" })).status).toBe(403);
    expect(store.user("new")).toBeNull();

    store.updateUser("mara", { role: "owner" });
    const before = store.passwordHash("admin");
    meanwhile("user", "admin", () => store.updateUser("mara", { role: "moderator" }));
    expect((await mara.call("POST", "/api/users/admin/password")).status).toBe(403);
    expect(store.passwordHash("admin")).toBe(before);
  });

  it("does not reset the password of somebody new under a removed user's name", async () => {
    const browser = await owner();
    await added(browser, "mara", "moderator");
    meanwhile("passwordHash", "mara", () => {
      store.removeUser("mara");
      store.addUser("mara", "moderator", "the new one's hash", clock);
    });
    expect(await browser.call("POST", "/api/users/mara/password")).toMatchObject({
      status: 409,
      body: { reason: "user-changed" },
    });
    expect(store.passwordHash("mara")).toBe("the new one's hash");
  });

  /** The ways an owner's session can be over while one of their requests is still hashing. */
  const ENDS: [string, (token: string) => void][] = [
    ["was signed out", (token) => store.endSession(token)],
    ["ran out", () => void (clock += SESSION_IDLE_MS)],
    ["ended with a password reset", () => store.setPassword("admin", "another hash", true)],
  ];
  const tokenIn = (browser: Browser): string => browser.cookie.split("=")[1]!;

  it.each(ENDS)("adds nobody, and resets nobody, for a session that %s", async (_how, end) => {
    const adding = await owner();
    await added(adding, "mara", "moderator");
    const resetting = new Browser();
    await resetting.signIn("admin", PASSWORD);
    const before = store.passwordHash("mara");

    meanwhile("user", "mara", () => end(tokenIn(resetting)));
    expect((await resetting.call("POST", "/api/users/mara/password")).status).toBe(401);
    expect(store.passwordHash("mara")).toBe(before);

    store.setPassword("admin", store.passwordHash("admin")!, false);
    adding.cookie = adding.cookie.replace(/=.*/, `=${store.startSession("admin", clock)}`);
    meanwhile("user", "new", () => end(tokenIn(adding)));
    expect((await adding.call("POST", "/api/users", { name: "new", role: "owner" })).status).toBe(401);
    expect(store.user("new")).toBeNull();
  });

  it.each(ENDS.slice(0, 2))("changes no password and starts no session for one that %s", async (_how, end) => {
    // The first sign-in, where the current password is not asked for, and one later on.
    const first = new Browser();
    await first.signIn("admin", firstPassword);
    for (const current of [undefined, PASSWORD]) {
      const before = store.passwordHash("admin");
      const cookie = first.cookie;
      meanwhile("passwordHash", "admin", () => end(tokenIn(first)));
      const reply = await first.call("POST", "/api/password", { current, next: "another few random words" });
      expect(reply.status).toBe(401);
      expect(store.passwordHash("admin")).toBe(before);
      expect(first.cookie, "no new session").toBe(cookie);
      if (current === undefined) {
        await first.signIn("admin", firstPassword);
        expect((await first.call("POST", "/api/password", { next: PASSWORD })).status).toBe(200);
      }
    }
  });
});

describe("other web pages in the same browser", () => {
  it("cannot change anything: another origin, or a form post", async () => {
    const browser = await owner();
    const body = { name: "mallory", role: "owner" };
    const crossed = await browser.call("POST", "/api/users", body, { Origin: "https://evil.example" });
    expect(crossed).toMatchObject({ status: 403, body: { reason: "other-site" } });
    const form = await browser.call("POST", "/api/users", body, { "Content-Type": "text/plain" });
    expect(form.status).toBe(415);
    expect(crossed.headers.get("access-control-allow-origin")).toBeNull();
    expect((await browser.call("POST", "/api/users", body, { Origin: base })).status).toBe(201);
  });

  it("are told from the panel behind a proxy by the host and port the browser asked for", async () => {
    // `fetch` does not let a caller set Host, as a proxy does.
    const signIn = (host: string, origin: string) =>
      new Promise<number | undefined>((resolve, reject) => {
        const headers = { Host: host, Origin: origin, "Content-Type": "application/json" };
        httpRequest(`${base}/api/sign-in`, { method: "POST", headers }, (res) => {
          res.resume();
          resolve(res.statusCode);
        })
          .on("error", reject)
          .end(JSON.stringify({ name: "admin", password: firstPassword }));
      });
    expect(await signIn("rooms.example:8443", "https://rooms.example:8443")).toBe(200);
    expect(await signIn("rooms.example", "https://rooms.example")).toBe(200);
    expect(await signIn("rooms.example", "https://rooms.example:8443"), "the proxy dropped the port").toBe(403);
  });
});

describe("users", () => {
  it("lets a moderator see rooms but not users or the log", async () => {
    const mara = await added(await owner(), "mara", "moderator");
    expect((await mara.call("GET", "/api/rooms")).status).toBe(200);
    for (const [method, path] of [
      ["GET", "/api/users"],
      ["GET", "/api/log"],
      ["POST", "/api/users"],
      ["PATCH", "/api/users/mara"],
      ["DELETE", "/api/users/admin"],
      ["POST", "/api/users/admin/password"],
      ["GET", "/api/settings"],
      ["PATCH", "/api/settings"],
      ["POST", "/api/network/test"],
    ] as const) {
      const body = method === "GET" ? undefined : { role: "owner" };
      expect(await mara.call(method, path, body)).toMatchObject({ status: 403, body: { reason: "owners-only" } });
    }
  });

  it("refuses bad names, bad roles and taken names", async () => {
    const browser = await owner();
    const add = (name: unknown, role: unknown) => browser.call("POST", "/api/users", { name, role });
    expect((await add("a b", "owner")).body.reason).toBe("bad-name");
    expect((await add("mara", "king")).body.reason).toBe("bad-role");
    expect((await add(5, "owner")).status).toBe(400);
    expect((await add("ADMIN", "owner")).body.reason).toBe("name-taken");
  });

  it("signs someone out when they are turned off, and lets them back when turned on", async () => {
    const browser = await owner();
    const mara = await added(browser, "mara", "moderator");
    const off = await browser.call("PATCH", "/api/users/mara", { disabled: true });
    expect(off.body.user.disabled).toBe(true);
    expect((await mara.call("GET", "/api/me")).status).toBe(401);
    expect((await mara.signIn("mara", `${PASSWORD} mara`)).status).toBe(401);
    await browser.call("PATCH", "/api/users/mara", { disabled: false });
    expect((await mara.signIn("mara", `${PASSWORD} mara`)).status).toBe(200);
  });

  it("applies a role change to a session already open", async () => {
    const browser = await owner();
    const mara = await added(browser, "mara", "moderator");
    await browser.call("PATCH", "/api/users/mara", { role: "owner" });
    expect((await mara.call("GET", "/api/users")).status).toBe(200);
    expect((await mara.call("DELETE", "/api/users/admin")).status).toBe(204);
    expect((await browser.call("GET", "/api/me")).status).toBe(401);
  });

  it("never loses its last owner", async () => {
    const browser = await owner();
    await added(browser, "mara", "moderator");
    for (const reply of [
      await browser.call("PATCH", "/api/users/admin", { role: "moderator" }),
      await browser.call("PATCH", "/api/users/admin", { disabled: true }),
      await browser.call("DELETE", "/api/users/admin"),
    ]) {
      expect(reply).toMatchObject({ status: 409, body: { reason: "last-owner" } });
    }
    expect(store.user("admin")).toMatchObject({ role: "owner", disabled: false });
  });

  it("gives a user a new one-time password", async () => {
    const browser = await owner();
    const mara = await added(browser, "mara", "moderator");
    const reset = await browser.call("POST", "/api/users/mara/password");
    expect(reset.body.user.mustChange).toBe(true);
    expect((await mara.call("GET", "/api/me")).status).toBe(401);
    expect((await mara.signIn("mara", reset.body.password)).body.user.mustChange).toBe(true);
    expect((await browser.call("POST", "/api/users/admin/password")).body.reason).toBe("own-password");
    expect((await browser.call("POST", "/api/users/nobody/password")).status).toBe(404);
  });

  it("resets a lost owner password from the command line", async () => {
    const browser = await owner();
    await added(browser, "mara", "moderator");
    expect(await resetAdmin(store, clock, "mara")).toBeNull();
    const reset = await resetAdmin(store, clock);
    expect(reset?.name).toBe("admin");
    expect((await browser.call("GET", "/api/me")).status).toBe(401);
    expect((await browser.signIn("admin", reset!.password)).body.user.mustChange).toBe(true);
  });

  it("resets an owner who can sign in before one who was turned off", async () => {
    const browser = await owner();
    await added(browser, "mara", "owner");
    store.updateUser("admin", { disabled: true });
    expect((await resetAdmin(store, clock))?.name).toBe("mara");
    expect((await resetAdmin(store, clock, "Admin"))?.name).toBe("admin");
    expect(store.user("admin")?.disabled).toBe(false);
  });

  it("logs who did what, newest first, for 90 days, and never a password", async () => {
    const browser = await owner();
    await added(browser, "mara", "moderator");
    const { entries } = (await browser.call("GET", "/api/log")).body;
    expect(
      entries.map((e: { actor: string; action: string; target?: string }) => [e.actor, e.action, e.target]),
    ).toEqual([
      ["mara", "change-password", undefined],
      ["mara", "sign-in", undefined],
      ["admin", "add-user", "mara"],
      ["admin", "change-password", undefined],
      ["admin", "sign-in", undefined],
    ]);
    const older = await browser.call("GET", `/api/log?before=${entries[3].id}`);
    expect(older.body.entries).toHaveLength(1);
    expect(JSON.stringify(entries)).not.toContain(PASSWORD);
    expect(store.logPage(clock + LOG_KEPT_MS)).toEqual([]);
  });
});

describe("what is going on", () => {
  it("lists rooms with their people, seats and addresses, and no chat or token", async () => {
    const port = await rooms.listen(0, "127.0.0.1");
    const made = await fetch(`http://127.0.0.1:${port}/room`, {
      method: "POST",
      headers: { ...ENTERED, Origin: GAME, "Content-Type": "application/json" },
      body: JSON.stringify({ lobby: true }),
    });
    const room = (await made.json()) as RoomCreated;
    const ws = new WebSocket(`ws://127.0.0.1:${port}/room/${room.roomId}/ws`, PROTOCOLS, { headers: { Origin: GAME } });
    const kinds: string[] = [];
    ws.on("message", (data) => void kinds.push(JSON.parse(data.toString()).kind));
    const send = (message: object) => ws.send(JSON.stringify({ v: 1, ...message }));
    await new Promise((open) => ws.once("open", open));
    send({
      ch: "room",
      kind: "hello",
      token: room.hostToken,
      name: "Mara",
      build: { appVersion: "1.7.0", contentVersion: "c1" },
      device: { platform: "windows", form: "desktop" },
      caps: ["watch", "chat", "seats"],
    });
    send({ ch: "chat", kind: "say", text: "a secret chat line" });
    await vi.waitFor(() => expect(kinds).toContain("said"));

    const browser = await owner();
    const listed = await browser.call("GET", "/api/rooms");
    expect(listed.body.rooms).toHaveLength(1);
    expect(listed.body.rooms[0]).toMatchObject({
      id: room.roomId,
      code: room.code,
      mode: "standard",
      listed: false,
      state: "lobby",
      people: [
        {
          name: "Mara",
          role: "host",
          address: "127.0.0.1",
          device: { platform: "windows", form: "desktop" },
          build: { appVersion: "1.7.0" },
        },
      ],
    });
    const sent = JSON.stringify(listed.body);
    for (const secret of ["a secret chat line", room.hostToken, "Hash"]) expect(sent).not.toContain(secret);

    const overview = await browser.call("GET", "/api/overview");
    expect(overview.body).toMatchObject({ name: "Game night", startedAt: 1_800_000_000_000, rooms: 1, people: 1 });

    const closed = new Promise((done) => ws.once("close", done));
    ws.close();
    await closed;
    await vi.waitFor(async () => {
      clock += ROOMS_FRESH_MS;
      expect((await browser.call("GET", "/api/rooms")).body.rooms[0].people).toEqual([]);
    });
  });

  it("looks at the rooms once for everybody who asks at about the same time", async () => {
    const browser = await owner();
    const look = vi.spyOn(rooms.admin, "rooms");
    const ask = (path: string) => browser.call("GET", path);
    await Promise.all([ask("/api/rooms"), ask("/api/overview"), ask("/api/rooms"), ask("/api/overview")]);
    await ask("/api/rooms");
    expect(look).toHaveBeenCalledOnce();
    clock += ROOMS_FRESH_MS;
    look.mockRejectedValueOnce(new Error("no"));
    expect((await ask("/api/rooms")).status).toBe(500);
    expect((await ask("/api/rooms")).status).toBe(200);
    expect(look).toHaveBeenCalledTimes(3);
  });

  it("tells nothing to a session that ended while the rooms were being looked at", async () => {
    await owner();
    for (const path of ["/api/rooms", "/api/overview"]) {
      const browser = new Browser();
      await browser.signIn("admin", PASSWORD);
      const look = vi.spyOn(rooms.admin, "rooms").mockImplementationOnce(async () => {
        store.setPassword("admin", store.passwordHash("admin")!, false);
        return [];
      });
      clock += ROOMS_FRESH_MS;
      expect(await browser.call("GET", path)).toMatchObject({ status: 401, body: { reason: "signed-out" } });
      look.mockRestore();
    }
  });

  it("answers unknown paths, wrong methods and huge bodies plainly", async () => {
    const browser = await owner();
    expect((await browser.call("GET", "/api/nothing")).status).toBe(404);
    expect((await browser.call("GET", "//")).status).toBe(400);
    expect((await browser.call("PATCH", "/api/log", {})).status).toBe(405);
    expect((await browser.call("POST", "/api/users", { name: "x".repeat(9000) })).status).toBe(413);
  });
});
