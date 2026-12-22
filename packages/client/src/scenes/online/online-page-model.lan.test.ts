// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

const world = vi.hoisted(() => ({ find: true, host: true, server: "" }));
vi.mock("../../platform/lan-support.js", () => ({ canFindLan: () => world.find, canHostLan: () => world.host }));
vi.mock("../../platform/live-servers.js", () => ({ mixesLiveServers: () => false, canMixLiveServers: () => false }));
vi.mock("../../platform/recent-rooms.js", () => ({ recentRooms: () => [], recentRoomsOfBoth: () => [] }));
vi.mock("../../platform/room.js", () => ({ onlineName: () => "Gareth" }));
vi.mock("../../platform/room-server.js", () => ({ roomServerSetting: () => world.server }));
vi.mock("../../view/settings-rows.js", () => ({ roomServerHostOf: () => "" }));
vi.mock("../../ui/art-backdrop.js", () => ({ backdropUrl: () => null }));
vi.mock("../../ui/campaign-chrome.js", () => ({
  campaignFrameOf: () => ({ width: 1000, height: 700, phone: false, formFactor: "desktop" }),
}));
vi.mock("./online-seat-offer.js", () => ({ seatOfferRoom: () => null }));
vi.mock("../../dom/hint-glyph.js", () => ({ hintGlyphOf: () => null }));

const { buildOnlineModel } = await import("./online-page-model.js");

const input = (over: Partial<Parameters<typeof buildOnlineModel>[0]> = {}) => ({
  size: { width: 1000, height: 700 },
  glyphs: { glyph: () => null } as never,
  busy: null,
  code: "",
  message: null,
  live: [],
  ...over,
});

const room = (over = {}) => ({
  code: "ABC234",
  host: "gareth",
  mode: "host" as const,
  seatsTaken: 1,
  seatsTotal: 2,
  started: false,
  updatedAt: 1,
  url: "http://192.168.1.5:8787",
  ...over,
});

beforeEach(() => {
  world.find = true;
  world.host = true;
  world.server = "";
});

describe("buildOnlineModel LAN", () => {
  it("adds nothing where the device can neither look nor host", () => {
    world.find = false;
    world.host = false;
    const m = buildOnlineModel(input({ lan: [room()] }));
    expect(m.lan).toBeNull();
    expect(m.host.lan).toBeNull();
  });

  it("words a LAN row like a public one, keyed by code, action and server", () => {
    const m = buildOnlineModel(input({ lan: [room(), room({ url: "http://10.0.0.2:8787", started: true })] }));
    expect(m.lan!.rows.map((row) => row.key)).toEqual([
      "lan:ABC234:join:http://192.168.1.5:8787",
      "lan:ABC234:watch:http://10.0.0.2:8787",
    ]);
    expect(m.lan!.rows[0]).toMatchObject({ badge: "G", target: "ABC234", url: "http://192.168.1.5:8787" });
    expect(m.lan!.look).toBeNull();
  });

  it("lists the self-hosted servers on the network after the rooms, but not the one in use", () => {
    const homeServers = [
      { name: "attic", url: "http://192.168.1.7:8787", urls: ["http://192.168.1.7:8787"] },
      {
        name: "Basement",
        url: "http://192.168.1.9:8787",
        // In use at its other address.
        urls: ["http://192.168.1.9:8787", "http://192.168.1.6:8787"],
      },
    ];
    world.server = "http://192.168.1.6:8787";
    const m = buildOnlineModel(input({ lan: [room()], homeServers, busy: "join" }));
    expect(m.lan!.rows.map((row) => row.key)).toEqual([
      "lan:ABC234:join:http://192.168.1.5:8787",
      "lan-server:http://192.168.1.7:8787",
    ]);
    expect(m.lan!.rows[1]).toMatchObject({
      badge: "A",
      title: "attic",
      actionLabel: "Use",
      action: { type: "lan-server", url: "http://192.168.1.7:8787" },
      disabled: true,
    });
    world.find = false;
    expect(buildOnlineModel(input({ homeServers })).lan).toBeNull();
  });

  it("offers to look instead of the rows when the player has not allowed the network", () => {
    const m = buildOnlineModel(input({ lan: [room()], lanAsk: true }));
    expect(m.lan!.rows).toEqual([]);
    expect(m.lan!.look).toMatchObject({ disabled: false });
  });

  it("says Connecting only on the LAN button while a LAN room opens", () => {
    const m = buildOnlineModel(input({ busy: "host-lan" }));
    expect(m.host.label).not.toBe(m.host.lan!.label);
    expect(m.host.lan!.label).toBe(buildOnlineModel(input({ busy: "host-lan" })).message);
    expect(buildOnlineModel(input({ busy: "host" })).host.lan!.label).not.toBe(m.host.lan!.label);
  });
});
