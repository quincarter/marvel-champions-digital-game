import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AdminSettingsChange } from "@mc/room-admin/api";
import { MAX_CHOSEN_MODS, MAX_WELCOME_LENGTH } from "@mc/sync-worker/room-content-protocol";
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
      liveList: true,
      proxy: false,
      findable: false,
      checkUpdates: true,
      roomsNeedPassword: false,
      welcome: "",
      modRule: "any",
      chosenMods: [],
      roomLimits: {
        maxRoomParticipants: { value: 25, default: 25, min: 2, max: 100 },
        roomsPerIpPerDay: { value: 20, default: 20, min: 1, max: 10_000 },
        roomLookupsPerIpPerHour: { value: 60, default: 60, min: 1, max: 100_000 },
      },
      origins: null,
      port: 8787,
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

  it("keep a welcome message, tidied, and which mods rooms may use, after a restart", () => {
    const settings = open();
    expect([settings.welcome, settings.roomMods]).toEqual(["", null]);
    expect(settings.change({ welcome: "  Hi!\u202e\n\n\n\nHave fun  " })).toEqual(["welcome"]);
    expect(open().welcome).toBe("Hi! Have fun");
    expect(settings.change({ modRule: "chosen", chosenMods: { add: ["pack-a", "pack-b", "pack-a"] } })).toEqual([
      "modRule",
      "chosenMods",
    ]);
    expect(open().roomMods).toEqual(["pack-a", "pack-b"]);
    // The list waits for the rule to come back.
    settings.change({ modRule: "none" });
    expect(open().roomMods).toEqual([]);
    settings.change({ modRule: "any" });
    expect(open().roomMods).toBeNull();
    settings.change({ modRule: "chosen" });
    expect(open().roomMods).toEqual(["pack-a", "pack-b"]);
    const same = { chosenMods: { add: ["pack-a"], remove: ["pack-z"] }, welcome: settings.welcome };
    expect(settings.change(same), "nothing new").toEqual([]);
    settings.change({ chosenMods: { add: ["pack-c"], remove: ["pack-a"] } });
    expect(open().roomMods, "the rest of the list stays").toEqual(["pack-b", "pack-c"]);
  });

  it("refuse a welcome over 280 characters, counted as a person would, and mods that are not ids or are too many", () => {
    const settings = open();
    expect(settings.change({ welcome: "\u{1F600}".repeat(MAX_WELCOME_LENGTH) })).toEqual(["welcome"]);
    expect(() => settings.change({ welcome: "x".repeat(MAX_WELCOME_LENGTH + 1) })).toThrow("welcome-long");
    expect(() => settings.change({ modRule: "chosen", chosenMods: { add: ["../up"] } })).toThrow("bad-mod");
    const many = Array.from({ length: MAX_CHOSEN_MODS + 1 }, (_, i) => `pack-${i}`);
    expect(() => settings.change({ modRule: "chosen", chosenMods: { add: many } })).toThrow("too-many-mods");
    expect(settings.roomMods, "nothing of a refused change is kept").toBeNull();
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

  it("keep Live now and Behind a proxy after a restart, and say which ones changed", () => {
    const settings = open();
    expect(settings.view()).toMatchObject({ liveList: true, proxy: false, locked: {} });
    expect([settings.liveList, settings.proxy]).toEqual([true, false]);
    expect(settings.change({ liveList: false })).toEqual(["liveList"]);
    expect(settings.change({ proxy: true, liveList: false }), "what is already so is no change").toEqual(["proxy"]);
    const after = open();
    expect(after.view()).toMatchObject({ liveList: false, proxy: true });
    expect(after.change({ liveList: true, proxy: false })).toEqual(["liveList", "proxy"]);
    expect(open().view()).toMatchObject({ liveList: true, proxy: false });
  });

  it("keep the rule that every new room needs a password after a restart, and say it changed", () => {
    const settings = open();
    expect([settings.roomsNeedPassword, settings.view().roomsNeedPassword]).toEqual([false, false]);
    expect(settings.change({ roomsNeedPassword: true })).toEqual(["roomsNeedPassword"]);
    expect(settings.change({ roomsNeedPassword: true }), "what is already so is no change").toEqual([]);
    expect(open().roomsNeedPassword).toBe(true);
    expect(open().change({ roomsNeedPassword: false })).toEqual(["roomsNeedPassword"]);
    expect(open().roomsNeedPassword).toBe(false);
  });

  it("keep the numbers for rooms after a restart, check their range, and say which changed", () => {
    const settings = open();
    expect(
      ["maxRoomParticipants", "roomsPerIpPerDay", "roomLookupsPerIpPerHour"].map((k) => settings.limit(k as never)),
    ).toEqual([25, 20, 60]);
    expect(settings.change({ maxRoomParticipants: 40, roomsPerIpPerDay: 200 })).toEqual([
      "maxRoomParticipants",
      "roomsPerIpPerDay",
    ]);
    expect(settings.change({ maxRoomParticipants: 40 }), "what is already so is no change").toEqual([]);
    expect(open().view().roomLimits).toMatchObject({
      maxRoomParticipants: { value: 40 },
      roomsPerIpPerDay: { value: 200 },
      roomLookupsPerIpPerHour: { value: 60 },
    });
    for (const [change, reason] of [
      [{ maxRoomParticipants: 1 }, "participants-range"],
      [{ maxRoomParticipants: 101 }, "participants-range"],
      [{ roomsPerIpPerDay: 0 }, "rooms-per-day-range"],
      [{ roomLookupsPerIpPerHour: 100_001 }, "lookups-per-hour-range"],
      [{ roomLookupsPerIpPerHour: 2.5 }, "lookups-per-hour-range"],
    ] as const) {
      expect(() => settings.change(change)).toThrow(expect.objectContaining({ reason }));
    }
    expect(open().limit("maxRoomParticipants"), "a refused change keeps nothing").toBe(40);
    // A saved number outside the range, from a hand-edited file, is dropped rather than trusted.
    writeFileSync(join(folder.dir, "settings.json"), JSON.stringify({ roomsPerIpPerDay: 99_999_999 }));
    expect(open().limit("roomsPerIpPerDay")).toBe(20);
  });

  it("let MAX_ROOM_PARTICIPANTS, ROOMS_PER_IP_PER_DAY and ROOM_LOOKUPS_PER_IP_PER_HOUR win, locked, over what was kept", () => {
    open().change({ maxRoomParticipants: 40, roomsPerIpPerDay: 200 });
    const env = { MAX_ROOM_PARTICIPANTS: "12", ROOMS_PER_IP_PER_DAY: "500", ROOM_LOOKUPS_PER_IP_PER_HOUR: "x" };
    const set = open(env);
    expect(set.view()).toMatchObject({
      locked: { maxRoomParticipants: "MAX_ROOM_PARTICIPANTS", roomsPerIpPerDay: "ROOMS_PER_IP_PER_DAY" },
      roomLimits: { maxRoomParticipants: { value: 12 }, roomsPerIpPerDay: { value: 500 } },
    });
    expect(set.limit("roomLookupsPerIpPerHour"), "not a number: left to the panel").toBe(60);
    expect(set.view().locked).not.toHaveProperty("roomLookupsPerIpPerHour");
    expect(() => set.change({ maxRoomParticipants: 13 })).toThrow(expect.objectContaining({ reason: "locked" }));
    expect(
      set.change({ maxRoomParticipants: 12, roomLookupsPerIpPerHour: 90 }),
      "saying what is set is no change",
    ).toEqual(["roomLookupsPerIpPerHour"]);
    expect(open().limit("maxRoomParticipants"), "back once the variable is taken out").toBe(40);
  });

  it("let TRUST_PROXY decide Behind a proxy, locked, whatever the panel kept", () => {
    open().change({ proxy: true });
    const off = open({ TRUST_PROXY: "false" });
    expect(off.view()).toMatchObject({ proxy: false, locked: { proxy: "TRUST_PROXY" } });
    expect(() => off.change({ proxy: true })).toThrow("locked");
    expect(off.change({ proxy: false, name: "Attic" }), "saying it again is no change").toEqual(["name"]);
    const on = open({ TRUST_PROXY: "true" });
    expect(on.view()).toMatchObject({ proxy: true, locked: { proxy: "TRUST_PROXY" } });
    expect(() => on.change({ proxy: false })).toThrow("locked");
    expect(on.proxy, "a refused change keeps nothing").toBe(true);
    // Unset, empty or anything else leaves it to the panel, which for TRUST_PROXY=true was off before this setting.
    for (const set of [undefined, "", "yes", "TRUE"]) {
      expect(open(set === undefined ? {} : { TRUST_PROXY: set }).view()).toMatchObject({ proxy: true, locked: {} });
    }
    folder.remove();
    folder = dataFolder();
    expect(open({ TRUST_PROXY: "yes" }).proxy, "off unless the panel says so").toBe(false);
  });

  it("let CHECK_FOR_UPDATES decide whether to look for a newer version, over what the panel kept", () => {
    expect(open().checkUpdates, "on until somebody says otherwise").toBe(true);
    expect(open().change({ checkUpdates: false })).toEqual(["checkUpdates"]);
    expect(open({ CHECK_FOR_UPDATES: " " }).view()).toMatchObject({ checkUpdates: false, locked: {} });
    const on = open({ CHECK_FOR_UPDATES: "True" });
    expect(on.view()).toMatchObject({ checkUpdates: true, locked: { checkUpdates: "CHECK_FOR_UPDATES" } });
    expect(() => on.change({ checkUpdates: false })).toThrow("locked");
    expect(on.change({ checkUpdates: true, name: "Attic" }), "saying it again is no change").toEqual(["name"]);
    expect(open().checkUpdates, "the panel's own counts again").toBe(false);
    open().change({ checkUpdates: true });
    // Whatever else it says was meant to keep the server from asking.
    for (const set of ["true", "on", "1", "Yes"]) expect(open({ CHECK_FOR_UPDATES: set }).checkUpdates).toBe(true);
    for (const set of ["false", "off", "0", "no"]) expect(open({ CHECK_FOR_UPDATES: set }).checkUpdates).toBe(false);
  });

  it("show the allowed websites only when ALLOWED_ORIGINS names them, and the port the server listens on", () => {
    expect(open().view()).toMatchObject({ origins: null, port: 8787 });
    expect(open({ ALLOWED_ORIGINS: "https://a.test,https://b.test" }).view().origins).toBe(
      "https://a.test,https://b.test",
    );
    expect(open({ ALLOWED_ORIGINS: "" }).view().origins).toBeNull();
    expect(new ServerSettings(folder.dir, {}, null, null, 9000).view().port, "in a container too").toBe(9000);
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

  it("let games on the network find a server for the home network, unless an owner turned that off", () => {
    const settings = open();
    expect(settings.findable, "not set up yet").toBe(false);
    expect(settings.change({ reach: "home" })).toEqual(["reach", "findable"]);
    expect([settings.findable, settings.view().findable]).toEqual([true, true]);
    expect(settings.change({ findable: false })).toEqual(["findable"]);
    expect(settings.change({ findable: false })).toEqual([]);
    expect(open().findable).toBe(false);
    settings.change({ findable: true });
    settings.change({ reach: "internet", address: "" });
    expect(settings.change({ findable: true }), "never for a server on the internet").toEqual([]);
    expect(open().findable).toBe(false);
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
    expect(settings.change({ reach: "internet", address: "" })).toEqual(["reach", "address", "findable"]);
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
