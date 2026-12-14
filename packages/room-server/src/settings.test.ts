import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AdminSettingsChange } from "@mc/room-admin/api";
import { ServerSettings } from "./settings.js";
import { dataFolder } from "./test-access.js";

let folder: ReturnType<typeof dataFolder>;
beforeEach(() => void (folder = dataFolder()));
afterEach(() => folder.remove());
const open = (env?: ConstructorParameters<typeof ServerSettings>[1]) => new ServerSettings(folder.dir, env);
const OFFICIAL = "https://official.test";

describe("the server's settings", () => {
  it("start as the server made them, and keep what an owner sets after a restart", () => {
    const settings = open();
    expect(settings.view()).toMatchObject({ name: "Room server", reach: null, address: "", locked: {} });
    expect([settings.access.made, settings.setUp]).toEqual([true, false]);
    const change = { name: " Basement ", reach: "internet", address: "rooms.example.com", setUp: true } as const;
    expect(settings.change({ ...change, password: "friday night" })).toEqual(["name", "reach", "address", "password"]);
    const after = open();
    expect(after.view()).toEqual({
      name: "Basement",
      reach: "internet",
      address: "https://rooms.example.com",
      password: "friday night",
      join: "name",
      canConfirm: false,
      locked: {},
    });
    expect([after.access.made, after.setUp]).toEqual([false, true]);
    expect(after.change({ name: "Basement", password: "friday night" }), "nothing new").toEqual([]);
  });

  it("show what the environment sets, which can't be changed, and come back once it is taken out", () => {
    open().change({ name: "Basement", password: "friday night" });
    const set = open({ SERVER_NAME: "From Docker", SERVER_PASSWORD: "saturday night" });
    expect(set.view()).toMatchObject({
      name: "From Docker",
      password: "saturday night",
      locked: { name: "SERVER_NAME", password: "SERVER_PASSWORD" },
    });
    for (const change of [{ name: "Attic" }, { password: "sunday night" }]) {
      expect(() => set.change({ ...change, reach: "home" })).toThrow("locked");
    }
    expect(set.view().reach, "nothing of a refused change is kept").toBeNull();
    expect(open().view()).toMatchObject({ name: "Basement", password: "friday night" });
  });

  it("keep who can join, and the id the server made for itself, after a restart", () => {
    const at = (env?: { WHO_CAN_JOIN?: string }, service: string | null = OFFICIAL) =>
      new ServerSettings(folder.dir, env, 8787, service);
    const settings = at();
    expect(settings.id).toMatch(/^[0-9a-f]{32}$/);
    expect(settings.view()).toMatchObject({ join: "name", canConfirm: true });
    expect(settings.change({ join: "account" })).toEqual(["join"]);
    const after = at();
    expect([after.join, after.id]).toEqual(["account", settings.id]);

    const set = at({ WHO_CAN_JOIN: " Code " });
    expect(set.view()).toMatchObject({ join: "code", locked: { join: "WHO_CAN_JOIN" } });
    expect(() => set.change({ join: "name" })).toThrow("locked");
    expect(() => at({ WHO_CAN_JOIN: "friends" })).toThrow("WHO_CAN_JOIN must be one of");
    expect(() => at({ WHO_CAN_JOIN: "code" }, null)).toThrow("OFFICIAL_SERVICE_URL");
    const without = at(undefined, null);
    expect(without.join, "it does not let everyone in for want of the service").toBe("account");
    expect(without.change({ name: "Attic", join: "account" }), "kept along with another change").toEqual(["name"]);
    expect(() => without.change({ join: "code" })).toThrow("no-service");
  });

  it("ask for no more than a name where nobody could confirm it", () => {
    const settings = open();
    expect(() => settings.change({ join: "code" })).toThrow("no-service");
    expect(settings.change({ join: "name" })).toEqual([]);
  });

  it.each<[AdminSettingsChange, string]>([
    [{ name: "  " }, "name-empty"],
    [{ name: "x".repeat(41) }, "name-long"],
    [{ password: "short" }, "password-short"],
    [{ password: "x".repeat(129) }, "password-long"],
    [{ reach: "home", address: "not an address" }, "bad-address"],
    [{ reach: "internet", address: "http://rooms.example.com" }, "bad-address"],
    [{ reach: "internet", address: "192.168.1.20" }, "bad-address"],
    [{ reach: "internet", address: "https://basement.local" }, "bad-address"],
    [{ reach: "internet", address: "https://basement" }, "bad-address"],
    [{ reach: "internet", address: "https://[fd00::20]" }, "bad-address"],
    [{ reach: "internet", address: "https://0.0.0.0" }, "own-address"],
    [{ reach: "home", address: "localhost" }, "own-address"],
    [{ reach: "home", address: "127.0.0.1:8787" }, "own-address"],
    [{ reach: "home", address: "http://[::1]:8787" }, "own-address"],
    [{ address: "192.168.1.20" }, "no-reach"],
  ])("refuse %j", (change, reason) => {
    const settings = open();
    const before = settings.view();
    expect(() => settings.change(change)).toThrow(reason);
    expect(settings.view()).toEqual(before);
  });

  it.each([
    ["192.168.1.20", "http://192.168.1.20:9000"],
    [" basement.local/ ", "http://basement.local:9000"],
    ["192.168.1.20:8080", "http://192.168.1.20:8080"],
    ["192.168.1.20:80", "http://192.168.1.20"],
    ["http://192.168.1.20", "http://192.168.1.20"],
    ["basement.local/mc", "http://basement.local/mc"],
    ["192.168.1.20:8787/mc", "http://192.168.1.20:8787/mc"],
    ["[fd00::20]", "http://[fd00::20]:9000"],
  ])("take %j at home as %j, on a server that listens on port 9000", (address, taken) => {
    const settings = new ServerSettings(folder.dir, {}, 9000);
    settings.change({ reach: "home", address });
    expect(settings.view().address).toBe(taken);
  });

  it("ask for the port of a home address when the server can't know it, as in a container", () => {
    const settings = new ServerSettings(folder.dir, {}, null);
    expect(() => settings.change({ reach: "home", address: "192.168.1.20" })).toThrow("no-port");
    settings.change({ reach: "home", address: "192.168.1.20:9000" });
    expect(settings.view().address).toBe("http://192.168.1.20:9000");
    settings.change({ address: "http://basement.lan" });
    expect(settings.view().address, "a whole address says enough").toBe("http://basement.lan");
  });

  it("take a web address whose name starts like a home number", () => {
    const settings = open();
    settings.change({ reach: "internet", address: "10.example.com" });
    expect(settings.view().address).toBe("https://10.example.com");
  });

  it("take a home address as it is typed, but not for players on the internet", () => {
    const settings = open();
    settings.change({ reach: "home", address: "192.168.1.20:8787" });
    expect(settings.view().address).toBe("http://192.168.1.20:8787");
    expect(() => settings.change({ reach: "internet" })).toThrow("bad-address");
    expect(settings.change({ reach: "internet", address: "" })).toEqual(["reach", "address"]);
  });

  it("survive a damaged file, which costs only what was in it", () => {
    open().change({ name: "Basement", password: "friday night" });
    writeFileSync(join(folder.dir, "settings.json"), '{"name":"Base');
    const settings = open();
    expect(settings.view()).toMatchObject({ name: "Room server", password: "friday night" });
    settings.change({ name: "Attic" });
    expect(JSON.parse(readFileSync(join(folder.dir, "settings.json"), "utf8"))).toMatchObject({ name: "Attic" });
  });
});
