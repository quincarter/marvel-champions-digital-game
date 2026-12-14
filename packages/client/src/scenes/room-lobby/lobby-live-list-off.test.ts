// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { roomLobbyFixture } from "../../view/room-lobby-fixture.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { headerModel } from "./lobby-chrome-model.js";
import { settingsModel } from "./lobby-settings-model.js";

vi.mock("../../platform/room-server.js", () => ({ roomServiceUrl: () => "https://rooms.example.com" }));
vi.mock("../../ui/campaign-chrome.js", () => ({ villainPicture: () => null }));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: false } }) }));

function ctx(as: "host" | "guest", liveListOff: boolean, listed: boolean) {
  const base = roomLobbyFixture(as);
  const room = {
    ...base,
    server: "https://rooms.example.com",
    liveListOff,
    settings: base.settings && { ...base.settings, listed },
  };
  const setLobby = vi.fn();
  const actions = new Map<string, () => void>();
  const st = { room, linkCopied: false, isHost: () => as === "host" };
  return {
    ctx: { st, ops: {}, actions, installed: [], api: { setLobby }, phone: false, gutter: 0 } as unknown as ModelCtx,
    setLobby,
    actions,
  };
}

const listedItem = (model: ReturnType<typeof settingsModel>) =>
  model.groups.flatMap((g) => g.items).find((item) => "stop" in item && item.stop === "listed");

describe("a room on a server that does not list rooms (the no-live-list capability, #1454)", () => {
  it("shows the host's header switch off and fixed, with the reason, even for a room whose host had listed it", () => {
    const { ctx: c, setLobby } = ctx("host", true, true);
    const { listed } = headerModel(c, null, true, false);
    expect(listed).toMatchObject({ stop: "listed", label: "Show in Live now", enabled: false });
    expect(listed?.selected).toBeUndefined();
    expect(listed?.reason).toBe("This server does not list rooms.");
    expect(setLobby).not.toHaveBeenCalled();
  });

  it("shows the settings row off, not pressable, and says why instead of what listing does", () => {
    for (const as of ["host", "guest"] as const) {
      const item = listedItem(settingsModel(ctx(as, true, true).ctx, true, false));
      expect(item).toMatchObject({ kind: "toggle", on: false, pressable: false });
      expect(item && "detail" in item ? item.detail : "").toMatch(/turned its Live now list off/);
    }
  });

  it("leaves a server that lists rooms as it was: the switch is the host's to press", () => {
    const { ctx: c, actions, setLobby } = ctx("host", false, true);
    const { listed } = headerModel(c, null, true, false);
    expect(listed).toMatchObject({ label: "Shown in Live now", selected: true });
    expect(listed?.enabled).toBeUndefined();
    actions.get("listed")!();
    expect(setLobby).toHaveBeenCalledWith({ settings: { listed: false } });
    expect(listedItem(settingsModel(ctx("host", false, false).ctx, true, false))).toMatchObject({
      on: false,
      pressable: true,
    });
  });
});
