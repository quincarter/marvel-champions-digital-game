// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { roomLobbyFixture } from "../../view/room-lobby-fixture.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { brandingModel } from "./lobby-branding-model.js";

const OWN = "https://rooms.example.com";
const state = vi.hoisted(() => ({
  settings: { serverBranding: true, reducedMotion: false },
  current: null as null | { server: string; name: string; logo: string | null; background: string | null },
}));

vi.mock("../../platform/room-server.js", () => ({ roomServiceUrl: () => "https://rooms.example.com" }));
vi.mock("../../save-data/transfer-config.js", () => ({ syncServiceUrl: () => "https://official.example.com" }));
vi.mock("../../platform/room-branding.js", () => ({ roomBranding: () => state.current }));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: state.settings }) }));

function ctx(server: string | null = OWN) {
  const setServerBranding = vi.fn();
  const actions = new Map<string, () => void>();
  const room = { ...roomLobbyFixture("guest"), server };
  return {
    ctx: { st: { room }, actions, api: { setServerBranding } } as unknown as ModelCtx,
    setServerBranding,
    actions,
  };
}

beforeEach(() => {
  state.settings = { serverBranding: true, reducedMotion: false };
  state.current = { server: OWN, name: "Own rooms", logo: "blob:l", background: "blob:b" };
});

describe("the lobby's server branding", () => {
  it("shows the server's logo, name and background, with a Hide button that hides them", () => {
    const { ctx: c, actions, setServerBranding } = ctx();
    const model = brandingModel(c);
    expect(model.background).toBe("blob:b");
    expect(model.header).toMatchObject({
      name: "Own rooms",
      logo: "blob:l",
      toggle: { stop: "branding", label: "Hide branding", kind: "onInk" },
    });
    actions.get("branding")!();
    expect(setServerBranding).toHaveBeenCalledWith(false);
  });

  it("offers Show server branding, with no picture, once it is turned off", () => {
    state.settings.serverBranding = false;
    const { ctx: c, actions, setServerBranding } = ctx();
    const model = brandingModel(c);
    expect(model.background).toBeNull();
    expect(model.header).toMatchObject({ name: "", logo: null, toggle: { label: "Show server branding" } });
    actions.get("branding")!();
    expect(setServerBranding).toHaveBeenCalledWith(true);
  });

  it("is exactly today's lobby with nothing read, on the official server, and for a room with no server", () => {
    state.current = null;
    expect(brandingModel(ctx().ctx)).toMatchObject({ header: null, background: null });
    state.current = { server: OWN, name: "x", logo: null, background: "blob:b" };
    expect(brandingModel(ctx("https://official.example.com").ctx).header).toBeNull();
    expect(brandingModel(ctx(null).ctx).header).toBeNull();
  });

  it("carries reduced motion", () => {
    state.settings.reducedMotion = true;
    expect(brandingModel(ctx().ctx).still).toBe(true);
  });
});
