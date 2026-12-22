/** The newer version as the admin port tells it: to owners, while the settings let the server look. */
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createRoomServer } from "../server.js";
import { ACCESS, newSettings } from "../test-access.js";
import { UpdateCheck } from "../updates.js";
import { ensureFirstAdmin } from "./first-admin.js";
import { createAdminServer } from "./server.js";
import { AdminStore } from "./store.js";

const PASSWORD = "four random words here";
const NEWER = {
  version: "1.10.0",
  url: "https://github.com/quincarter/marvel-champions-digital-game/releases/tag/v1.10.0",
};

async function port(env: Parameters<typeof newSettings>[0] = {}, version = "1.9.0") {
  const store = new AdminStore(":memory:");
  const first = (await ensureFirstAdmin(store, Date.now()))!;
  const { settings, remove } = newSettings(env);
  const rooms = createRoomServer({ access: ACCESS, database: ":memory:", log: () => {} });
  const ask = vi.fn<typeof fetch>(async () => Response.json({ tag_name: "v1.10.0" }));
  const updates = new UpdateCheck({ version, fetch: ask });
  const admin = createAdminServer({ store, rooms, settings, updates, version, inContainer: true, log: () => {} });
  const base = `http://127.0.0.1:${await admin.listen(0)}`;
  onTestFinished(async () => {
    await admin.close();
    store.close();
    await rooms.close();
    remove();
  });
  /** Signs in with a one-time password and chooses the next one. */
  const signIn = async (name: string, password: string) => {
    let cookie = "";
    const call = async (method: string, path: string, body?: object): Promise<any> => {
      const res = await fetch(`${base}${path}`, {
        method,
        headers: { "Content-Type": "application/json", Cookie: cookie },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const set = res.headers.getSetCookie().find((one) => !one.includes("_device_"));
      if (set) cookie = set.split(";")[0]!;
      const text = await res.text();
      return text ? JSON.parse(text) : undefined;
    };
    await call("POST", "/api/sign-in", { name, password });
    await call("POST", "/api/password", { next: `${PASSWORD} ${name}` });
    return call;
  };
  return { ask, owner: await signIn("admin", first), signIn };
}

it("tells owners which newer version is out, and a moderator nothing of it", async () => {
  const { owner, signIn } = await port();
  await vi.waitFor(async () =>
    expect(await owner("GET", "/api/overview")).toMatchObject({
      version: "1.9.0",
      newer: { ...NEWER, inContainer: true, fromDownload: false },
    }),
  );
  const { password } = await owner("POST", "/api/users", { name: "mara", role: "moderator" });
  const moderator = await signIn("mara", password);
  const seen = await moderator("GET", "/api/overview");
  expect(seen.version).toBe("1.9.0");
  expect(seen).not.toHaveProperty("newer");
});

it("stops looking as soon as an owner turns it off, and logs it", async () => {
  const { ask, owner } = await port();
  await vi.waitFor(async () => expect(await owner("GET", "/api/overview")).toHaveProperty("newer"));
  expect(await owner("PATCH", "/api/settings", { checkUpdates: "no" })).toEqual({ reason: "bad-request" });
  expect(await owner("PATCH", "/api/settings", { checkUpdates: false })).toMatchObject({
    checkUpdates: false,
    version: "1.9.0",
    isRelease: true,
  });
  expect(await owner("GET", "/api/overview")).not.toHaveProperty("newer");
  await owner("PATCH", "/api/settings", { checkUpdates: true });
  expect(await owner("GET", "/api/overview")).toHaveProperty("newer");
  expect(ask).toHaveBeenCalledTimes(1);
  const { entries } = await owner("GET", "/api/log");
  expect(entries.slice(0, 2)).toMatchObject([
    { action: "change-update-check", target: "on" },
    { action: "change-update-check", target: "off" },
  ]);
});

it("asks only while the port is open", async () => {
  const store = new AdminStore(":memory:");
  const { settings, remove } = newSettings();
  const rooms = createRoomServer({ access: ACCESS, database: ":memory:", log: () => {} });
  const turn = vi.fn<UpdateCheck["turn"]>();
  const taken = createServer();
  const busy = await new Promise<number>((resolve) =>
    taken.listen(0, "127.0.0.1", () => resolve((taken.address() as AddressInfo).port)),
  );
  onTestFinished(async () => {
    taken.close();
    store.close();
    await rooms.close();
    remove();
  });
  const make = () => createAdminServer({ store, rooms, settings, updates: { newer: null, turn }, log: () => {} });
  await expect(make().listen(busy)).rejects.toThrow("EADDRINUSE");
  expect(turn).not.toHaveBeenCalled();
  const admin = make();
  await admin.listen(0);
  expect(turn.mock.calls).toEqual([[true]]);
  await admin.close();
  expect(turn.mock.calls).toEqual([[true], [false]]);
});

it("never asks when the environment says not to, or when it is not a release", async () => {
  const off = await port({ CHECK_FOR_UPDATES: "false" });
  expect(await off.owner("PATCH", "/api/settings", { checkUpdates: true })).toEqual({ reason: "locked" });
  const dev = await port({}, "dev");
  expect(await dev.owner("GET", "/api/settings")).toMatchObject({ version: "dev", isRelease: false });
  expect(off.ask).not.toHaveBeenCalled();
  expect(dev.ask).not.toHaveBeenCalled();
});
