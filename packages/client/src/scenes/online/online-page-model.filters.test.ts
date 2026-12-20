// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_LIVE_FILTERS } from "../../view/live-filters.js";
import type { OnlineEventDetail } from "../../components/online/shared/online-events.types.js";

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

const build = { appVersion: "1.9.0", contentVersion: "p1" };
const input = (over: Partial<Parameters<typeof buildOnlineModel>[0]> = {}) => ({
  size: { width: 1000, height: 700 },
  glyphs: { glyph: () => null } as never,
  busy: null,
  code: "",
  message: null,
  live: [],
  build,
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
  build,
  ...over,
});
const targets = (m: ReturnType<typeof buildOnlineModel>) => m.live.rows.map((r) => r.target);

describe("Live now search, filters and row menus (#1598)", () => {
  it("leaves out rooms on another build and says how many the filters keep out", () => {
    const m = buildOnlineModel(
      input({ live: [entry(), entry({ code: "OLD234", build: { ...build, appVersion: "1.8.0" } })] }),
    );
    expect(targets(m)).toEqual(["ABC234"]);
    expect(m.live.filters?.note).toMatch(/1/);
    expect(m.live.filters?.clear).toBeNull();
  });

  it("applies the chosen filters and offers to clear them", () => {
    const m = buildOnlineModel(
      input({
        live: [entry({ difficulty: "expert" }), entry({ code: "STD234", difficulty: "standard" })],
        filters: { ...DEFAULT_LIVE_FILTERS, difficulty: "expert" },
        filtersOpen: true,
      }),
    );
    expect(targets(m)).toEqual(["ABC234"]);
    expect(m.live.filters?.clear?.action).toEqual({ type: "live-clear" });
    const difficulty = m.live.filters?.groups.find((g) => g.id === "difficulty");
    expect(difficulty?.chips.find((c) => c.selected)?.key).toBe("live-filter:difficulty:expert");
    // "Any" puts it back.
    expect(difficulty?.chips[0]?.action).toEqual({ type: "live-filter", patch: { difficulty: null } });
  });

  it("shows the chips only while the filters are open", () => {
    expect(buildOnlineModel(input({ live: [entry()] })).live.filters?.groups).toEqual([]);
    expect(buildOnlineModel(input({ live: [entry()], filtersOpen: true })).live.filters?.groups.length).toBeGreaterThan(
      0,
    );
  });

  it("says the difficulty, mode and language on the row", () => {
    const [row] = buildOnlineModel(input({ live: [entry({ difficulty: "expert", kind: "epic", lang: "es" })] })).live
      .rows;
    expect(row!.detail).toContain("Expert");
    expect(row!.detail).toContain("Epic");
    expect(row!.detail).toContain("Español");
  });

  it("offers Hide host only for a listing with an account id, and Report on every public row", () => {
    const m = buildOnlineModel(input({ live: [entry({ hostId: "h".repeat(20) }), entry({ code: "XYZ789" })] }));
    const [withId, without] = m.live.rows;
    expect(withId!.menu?.map((i) => i.id)).toEqual(["hide-room", "hide-host", "report"]);
    expect(without!.menu?.map((i) => i.id)).toEqual(["hide-room", "report"]);
    expect(withId!.menu?.[1]?.action).toMatchObject({
      type: "live-menu",
      action: "hide-host",
      target: "ABC234",
      hostId: "h".repeat(20),
    } satisfies Partial<OnlineEventDetail>);
  });

  it("offers no host items for a self-hosted server's listing, whatever hostId it names", () => {
    const hidden = { rooms: new Set<string>(), hosts: new Map(), serverHost: "rooms.example.com" };
    const [row] = buildOnlineModel(input({ live: [entry({ server: "custom", hostId: "h".repeat(20) })], hidden })).live
      .rows;
    expect(row!.menu?.map((i) => i.id)).toEqual(["hide-room"]);
  });

  it("says rooms are hidden, and offers Show hidden, when hiding left no public room", () => {
    const hidden = { rooms: new Set(["official:ABC234"]), hosts: new Map(), serverHost: "" };
    const m = buildOnlineModel(input({ live: [entry()], hidden }));
    expect(m.live.rows).toEqual([]);
    expect(m.live.emptyTitle).toBe("Every public room is hidden");
    expect(m.live.emptyAction).toEqual({
      label: "Show hidden (1)",
      action: { type: "live-filter", patch: { showHidden: true } },
    });
    // Nobody live at all, or "Show hidden" already on: the plain empty note.
    expect(buildOnlineModel(input()).live.emptyAction).toBeUndefined();
    expect(buildOnlineModel(input()).live.emptyTitle).not.toBe("Every public room is hidden");
  });

  it("marks the row whose menu is open", () => {
    const rows = buildOnlineModel(input({ live: [entry(), entry({ code: "XYZ789" })], menu: "live:XYZ789:join" })).live
      .rows;
    expect(rows.map((r) => r.open)).toEqual([undefined, true]);
  });

  it("keeps hidden rooms and hosts out, and shows them dimmed with Show again when asked", () => {
    const hidden = {
      rooms: new Set(["official:ABC234"]),
      serverHost: "",
      hosts: new Map([["k".repeat(20), { hostId: "k".repeat(20), name: "K", at: 1 }]]),
    };
    const live = [entry(), entry({ code: "KKK234", hostId: "k".repeat(20) }), entry({ code: "SEE234" })];
    expect(targets(buildOnlineModel(input({ live, hidden })))).toEqual(["SEE234"]);
    const shown = buildOnlineModel(input({ live, hidden, filters: { ...DEFAULT_LIVE_FILTERS, showHidden: true } }));
    expect(targets(shown)).toEqual(["ABC234", "KKK234", "SEE234"]);
    expect(shown.live.rows[0]!.hidden).toBe(true);
    expect(shown.live.rows[0]!.menu?.map((i) => i.id)).toEqual(["show-room"]);
    // Hidden only by its host: Show this room again would do nothing, so it isn't offered.
    expect(shown.live.rows[1]!.menu?.map((i) => i.id)).toEqual(["show-host"]);
    expect(shown.live.rows[2]!.hidden).toBeUndefined();
  });

  it("offers Show this room again, not the host's, for a room hidden by itself", () => {
    const hidden = { rooms: new Set(["official:ABC234"]), serverHost: "", hosts: new Map() };
    const live = [entry({ hostId: "h".repeat(20) })];
    const shown = buildOnlineModel(input({ live, hidden, filters: { ...DEFAULT_LIVE_FILTERS, showHidden: true } }));
    expect(shown.live.rows[0]!.menu?.map((i) => i.id)).toEqual(["show-room"]);
  });

  it("has no Report on a self-hosted server's rooms, and keeps the hide key by its real server", () => {
    const hidden = { rooms: new Set<string>(), hosts: new Map(), serverHost: "rooms.example.com" };
    const rows = buildOnlineModel(
      input({ live: [entry({ server: "custom" }), entry({ code: "OFF234", server: "official" })], hidden }),
    ).live.rows;
    const [custom, official] = rows;
    expect(custom!.menu?.map((i) => i.id)).toEqual(["hide-room"]);
    expect(custom!.menu?.[0]?.action).toMatchObject({ place: "rooms.example.com:ABC234" });
    expect(official!.menu?.map((i) => i.id)).toEqual(["hide-room", "report"]);
    expect(official!.menu?.[0]?.action).toMatchObject({ place: "official:OFF234" });
    // A row naming no server is on the one in use: self-hosted here.
    const [unnamed] = buildOnlineModel(input({ live: [entry()], hidden })).live.rows;
    expect(unnamed!.menu?.map((i) => i.id)).toEqual(["hide-room"]);
  });

  it("has no filters while the server wants its password", () => {
    expect(buildOnlineModel(input({ locked: true })).live.filters).toBeNull();
  });
});
