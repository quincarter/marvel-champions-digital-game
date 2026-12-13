// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { roomLobbyFixture } from "../../view/room-lobby-fixture.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { headerModel } from "./lobby-chrome-model.js";
import { settingsModel } from "./lobby-settings-model.js";

function ctx(as: "host" | "guest", server: string | null) {
  const room = { ...roomLobbyFixture(as), server };
  const ops = { openLanQr: vi.fn() };
  const actions = new Map<string, () => void>();
  const st = { room, linkCopied: false, isHost: () => as === "host" };
  return {
    ctx: { st, ops, actions, installed: [], api: {}, phone: false, gutter: 0 } as unknown as ModelCtx,
    ops,
    actions,
  };
}

vi.mock("../../platform/room-server.js", () => ({ roomServiceUrl: () => "https://rooms.example.com" }));
vi.mock("../../ui/campaign-chrome.js", () => ({ villainPicture: () => null }));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: false } }) }));

const keysOf = (model: ReturnType<typeof settingsModel>): string[] =>
  model.groups.flatMap((g) => g.items.map((item) => ("stop" in item ? String(item.stop) : "")));

describe("a LAN room's lobby (#956)", () => {
  it("has a QR code button beside Copy link and no Live now toggle in the header", () => {
    const c = ctx("host", "http://192.168.1.20:8787");
    const header = headerModel(c.ctx, null, true, false);
    expect(header.listed).toBeNull();
    expect(header.lanQr).toMatchObject({ stop: "lan-qr", label: "QR code" });
    c.actions.get("lan-qr")!();
    expect(c.ops.openLanQr).toHaveBeenCalledOnce();
  });

  it("leaves a room on another server as it was", () => {
    const c = ctx("host", "https://rooms.example.com");
    const header = headerModel(c.ctx, null, true, false);
    expect(header.lanQr).toBeNull();
    expect(header.listed).not.toBeNull();
  });

  it("drops the Live now setting for host and guest", () => {
    for (const as of ["host", "guest"] as const) {
      const lan = keysOf(settingsModel(ctx(as, "http://192.168.1.20:8787").ctx, true, false));
      const other = keysOf(settingsModel(ctx(as, "https://rooms.example.com").ctx, true, false));
      expect(lan).not.toContain("listed");
      expect(other).toContain("listed");
    }
  });
});
