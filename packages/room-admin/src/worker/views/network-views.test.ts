import type { AdminAddressCheck, AdminSettings } from "../../api/admin-api.types.js";
import { textOf } from "../../i18n/index.js";
import { formatOf } from "../format.js";
import { EXAMPLE_HOST, hostOf, networkView } from "./network-views.js";

const NOW = Date.UTC(2027, 0, 20, 12);
const settings: AdminSettings = {
  name: "Basement",
  reach: "internet",
  address: "https://rooms.example.org:8443/play",
  password: "friday night",
  join: "name",
  canConfirm: true,
  locked: {},
  homeAddresses: [],
  inContainer: true,
  liveList: true,
  findable: false,
  canBeFound: false,
  findPortTaken: false,
  roomsNeedPassword: false,
  welcome: "",
  modRule: "any",
  chosenMods: [],
  roomLimits: {
    maxRoomParticipants: { value: 25, default: 25, min: 2, max: 100 },
    roomsPerIpPerDay: { value: 50, default: 50, min: 1, max: 10_000 },
    roomLookupsPerIpPerHour: { value: 60, default: 60, min: 1, max: 100_000 },
  },
  proxy: false,
  origins: null,
  port: 8787,
  checkUpdates: true,
  version: "1.9.0",
  isRelease: true,
};
const en = formatOf("en", textOf("en"));
const view = (over: Partial<AdminSettings> = {}, format = en) =>
  networkView({ ...settings, ...over }, null, format, NOW);
const done = (checks: AdminAddressCheck[]) => ({
  status: "done" as const,
  result: { address: settings.address, at: NOW, checks },
});

describe("the text to copy", () => {
  it("fills in the saved host name, or the example while there is none", () => {
    expect(hostOf(settings.address)).toBe("rooms.example.org");
    expect(hostOf("rooms.example.org")).toBe("rooms.example.org");
    expect(hostOf("")).toBe(EXAMPLE_HOST);
    expect(hostOf("http://192.168.1.20:8787"), "a number has no certificate").toBe(EXAMPLE_HOST);
    const [caddy] = view().ways;
    expect(caddy!.blocks[0]!.code).toBe("rooms.example.org {\n  reverse_proxy room-server:8787\n}");
    expect(view({ address: "" }).ways[0]!.blocks[0]!.code).toContain(`${EXAMPLE_HOST} {`);
    const home = view({ reach: "home", address: "http://gamebox.local:8787" }).ways[0]!;
    expect(home.blocks[0]!.code, "a home name gets no public certificate").toContain(`${EXAMPLE_HOST} {`);
    expect(home.intro).not.toContain("gamebox.local");
  });

  it("names the compose service inside a container and this machine outside one, with the real port", () => {
    expect(view({ port: 9000 }).ways[0]!.blocks[0]!.code).toContain("reverse_proxy room-server:9000");
    expect(view({ inContainer: false, port: 9000 }).ways[0]!.blocks[0]!.code).toContain("reverse_proxy localhost:9000");
    expect(view({ port: 9000 }).ways[0]!.blocks[0]!.help).toContain("localhost:9000");
    expect(view({ inContainer: false }).ways[0]!.blocks[0]!.help).toBe("");
    expect(view().ways[1]!.intro).toContain("http://room-server:8787");
    expect(view({ inContainer: false }).ways[1]!.intro).toContain("http://localhost:8787");
  });

  it("gives the tunnel a placeholder, never a token: a compose service in a container, a command outside", () => {
    const [service] = view().ways[1]!.blocks;
    expect(service!.code).toContain("image: cloudflare/cloudflared");
    expect(service!.code).toContain("command: tunnel --no-autoupdate run");
    expect(service!.code).toContain("TUNNEL_TOKEN: paste-your-token-here");
    const outside = view({ inContainer: false }).ways[1]!;
    expect(outside.blocks).toHaveLength(1);
    expect(outside.blocks[0]).toMatchObject({
      label: "Command",
      code: "cloudflared tunnel run --token paste-your-token-here",
    });
    expect(outside.intro).toContain("with this command");
    expect(view().ways[1]!.intro).toContain("with this service");
  });

  it("has the compose port line for the home network only in a container, and the home address as it is", () => {
    const home = (over: Partial<AdminSettings>) => view(over).ways[2]!.blocks;
    expect(home({}).map((block) => block.code)).toEqual(['ports:\n  - "8787:8787"']);
    expect(home({ inContainer: false })).toEqual([]);
    expect(home({ reach: "home", address: "http://192.168.1.20:8787" })[1]!.code).toBe("http://192.168.1.20:8787");
    // The server's own list holds whole addresses, port included.
    expect(home({ homeAddresses: ["http://192.168.1.30:8787"] })[1]!.code).toBe("http://192.168.1.30:8787");
    expect(home({ inContainer: false, homeAddresses: ["http://192.168.1.30:8787"] }).map((b) => b.code)).toEqual([
      "http://192.168.1.30:8787",
    ]);
    expect(view({ reach: "home" }).firstWay).toBe("home");
    expect(view().firstWay).toBe("caddy");
  });

  it.each(["en", "es"] as const)(
    "ends Caddy and the tunnel with turning on Behind a proxy, unless it is on (%s)",
    (lang) => {
      const format = formatOf(lang, textOf(lang));
      const ways = (proxy: boolean) => view({ proxy }, format).ways;
      const next = textOf(lang).network.access.proxyNext;
      expect(ways(false).map(({ key, outro }) => [key, outro])).toEqual([
        ["caddy", next],
        ["tunnel", next],
        ["home", ""],
      ]);
      expect(ways(true).map(({ outro }) => outro)).toEqual(["", "", ""]);
    },
  );
});

describe("the address test", () => {
  it("is off, with a reason, while there is no saved address", () => {
    expect(view({ address: "" }).test).toMatchObject({ canTest: false, reason: expect.stringMatching(/./) });
    expect(view().test).toMatchObject({ canTest: true, reason: "", button: "Test the address", checks: [] });
  });

  it("says it is running, to a screen reader too, and then offers to test again", () => {
    const running = networkView(settings, { status: "running" }, en, NOW).test;
    expect(running).toMatchObject({
      running: true,
      button: "Testing...",
      status: expect.stringContaining("15 seconds"),
    });
    const finished = networkView(settings, done([{ key: "live", result: "ok" }]), en, NOW).test;
    expect(finished).toMatchObject({ running: false, button: "Test again", status: "", note: "" });
  });

  it("puts every result into plain words, with a mark word that is not a colour", () => {
    const checks: AdminAddressCheck[] = [
      { key: "name", result: "ok", to: ["198.51.100.24"] },
      { key: "https", result: "ok", until: new Date(2027, 1, 4, 12).getTime() },
      { key: "server", result: "failed", other: true },
      { key: "live", result: "skipped" },
      { key: "proxy", result: "failed", turn: "on" },
      { key: "port", result: "check", port: 8787 },
    ];
    const lines = networkView(settings, done(checks), en, NOW).test.checks;
    expect(lines.map(({ mark, title }) => [mark, title])).toEqual([
      ["OK", "The name points to 198.51.100.24"],
      ["OK", "HTTPS works. The certificate is valid until 4 February"],
      ["Failed", "Something else answers at this address"],
      ["Not tried", "Live connections were not tried"],
      ["Failed", "Players' addresses are hidden by your proxy. Turn on Behind a proxy."],
      ["Check", "Port 8787 also answers here without HTTPS"],
    ]);
    const proxy = (turn: "off" | "header") =>
      networkView(settings, done([{ key: "proxy", result: "check", turn }]), en, NOW).test.checks[0];
    expect(proxy("header")!.detail).toContain("X-Forwarded-For");
    expect(proxy("off")!.title).toContain("Turn it off");
    expect(networkView(settings, done(checks), en, NOW).test.tested).toContain(settings.address);
  });

  it("adds the note about testing from inside only when something failed", () => {
    const failed = networkView(settings, done([{ key: "name", result: "failed", to: [] }]), en, NOW).test;
    expect(failed.note).toContain("mobile data");
    expect(networkView(settings, done([{ key: "name", result: "check", to: ["1.2.3.4"] }]), en, NOW).test.note).toBe(
      "",
    );
  });

  it.each(["en", "es"] as const)("says what a failure from inside proves only where that is true (%s)", (lang) => {
    const format = formatOf(lang, textOf(lang));
    const t = textOf(lang).network.test;
    const failed = (over: Partial<AdminSettings>) =>
      networkView({ ...settings, ...over }, done([{ key: "name", result: "failed", to: [] }]), format, NOW).test.note;
    expect(failed({ reach: "internet" })).toBe(t.failedNote);
    expect(failed({ reach: null })).toBe(t.failedNote);
    expect(failed({ reach: "home", inContainer: true })).toBe(t.failedNoteDocker);
    expect(failed({ reach: "home", inContainer: false }), "nothing to say about a home address").toBe("");
  });

  it("turns the proxy the way the server says, and warns of an expiring certificate", () => {
    const [on, off, expiring] = networkView(
      settings,
      done([
        { key: "proxy", result: "check", turn: "on" },
        { key: "proxy", result: "check", turn: "off" },
        { key: "https", result: "check", until: new Date(2027, 0, 25, 12).getTime() },
      ]),
      en,
      NOW,
    ).test.checks;
    expect(on!.title).toContain("Turn on Behind a proxy");
    expect(off!.title).toContain("Turn it off");
    expect(expiring).toMatchObject({ result: "check", title: "HTTPS works. The certificate runs out on 25 January" });
  });

  it("speaks Spanish with its own day names", () => {
    const es = formatOf("es", textOf("es"));
    const lines = networkView(
      settings,
      done([{ key: "https", result: "ok", until: new Date(2027, 1, 4, 12).getTime() }]),
      es,
      NOW,
    );
    expect(lines.test.checks[0]!.title).toBe("HTTPS funciona. El certificado es válido hasta el 4 de febrero");
  });
});

describe("the switches", () => {
  it("let a server be found at home only where it can be, and say why not", () => {
    const home = { reach: "home", inContainer: false, canBeFound: true, findable: true } as const;
    expect(view(home).findable).toMatchObject({
      on: true,
      locked: "",
      detail: expect.stringContaining("under LAN games"),
    });
    expect(view({ ...home, findable: false }).findable).toMatchObject({ on: false, locked: "" });
    expect(view(home).findable.note).toBe("");
    expect(view({ ...home, findPortTaken: true }).findable.note).toContain("47624");
    const refused = (over: Partial<AdminSettings>) => view({ ...home, ...over }).findable;
    expect(refused({ inContainer: true, canBeFound: false })).toMatchObject({
      on: false,
      locked: expect.stringContaining("without Docker"),
    });
    expect(refused({ canBeFound: false })).toMatchObject({ on: false, locked: expect.stringContaining("HOST") });
    expect(refused({ reach: "internet", findable: false })).toMatchObject({
      on: false,
      locked: expect.stringContaining("home network"),
    });
  });

  it("say what each state means, and lock the proxy with the variable that holds it", () => {
    expect(view().liveList).toMatchObject({ on: true, detail: expect.stringContaining("Hosts can list"), locked: "" });
    expect(view({ liveList: false }).liveList).toMatchObject({
      on: false,
      detail: "No room on this server is listed.",
    });
    const official = "Rooms here never appear on the official Live now list.";
    expect([view().liveList.note, view({ liveList: false }).liveList.note], "true either way").toEqual([
      official,
      official,
    ]);
    expect(view().proxy.detail).toContain("anyone who connects directly can claim any address");
    expect(view({ proxy: true, locked: { proxy: "TRUST_PROXY" } }).proxy).toMatchObject({
      on: true,
      locked: expect.stringContaining("TRUST_PROXY"),
    });
  });

  it("lists what can't be changed here", () => {
    expect(view().facts[0]).toEqual({ label: "Websites allowed to connect", value: "The game's sites and apps" });
    expect(view({ origins: "https://a.example" }).facts[0]!.value).toContain("ALLOWED_ORIGINS");
    expect(view().facts[1]!.value).toContain("VPN");
  });
});
