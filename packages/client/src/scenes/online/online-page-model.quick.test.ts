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

describe("Play online's Quick match block (#1599)", () => {
  it("is a closed button by default, and the open form carries the picks", () => {
    expect(buildOnlineModel(input()).quick.form).toBeNull();
    const open = buildOnlineModel(
      input({ quickOpen: true, quick: { scenario: null, difficulty: "expert", kind: null }, quickQuery: "" }),
    );
    expect(open.quick.form!.summary).toBe("Looking for: Any scenario · Expert · Any mode");
    expect(open.busy).toBe(false);
  });

  it("while looking, dims everything else, shows Looking for a seat and leaves the Connecting line out", () => {
    const m = buildOnlineModel(input({ busy: "quick", quickOpen: true }));
    expect(m.busy).toBe(true);
    expect(m.message).toBeNull();
    expect(m.quick.looking?.label).toBe("Looking for a seat…");
    expect(m.quick.form).toBeNull();
    expect(buildOnlineModel(input({ busy: "join" })).message).toBe("Connecting…");
  });
});
