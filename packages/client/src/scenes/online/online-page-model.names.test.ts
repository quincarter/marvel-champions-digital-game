// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

vi.mock("../../platform/lan-support.js", () => ({ canFindLan: () => false, canHostLan: () => false }));
vi.mock("../../platform/live-servers.js", () => ({ mixesLiveServers: () => false, canMixLiveServers: () => false }));
vi.mock("../../platform/recent-rooms.js", () => ({ recentRooms: () => [], recentRoomsOfBoth: () => [] }));
vi.mock("../../platform/room.js", () => ({ onlineName: () => "Gareth" }));
vi.mock("../../platform/room-server.js", () => ({ roomServerSetting: () => "" }));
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

const entry = (over = {}) => ({
  code: "ABC234",
  host: "Gareth",
  mode: "host" as const,
  seatsTaken: 1,
  seatsTotal: 2,
  started: false,
  updatedAt: 1,
  ...over,
});

describe("Live now rows of a named or locked room (#1454)", () => {
  it("titles a named room by its name and marks a locked one, and leaves other rooms as they were", () => {
    const m = buildOnlineModel(
      input({ live: [entry({ name: "Friday night", locked: true }), entry({ code: "XYZ789", scenario: "rhino" })] }),
    );
    const [named, plain] = m.live.rows;
    expect(named).toMatchObject({ title: "Friday night", lock: "Password" });
    expect(plain!.title).not.toBe("Friday night");
    expect(plain!.lock).toBeUndefined();
  });
});
