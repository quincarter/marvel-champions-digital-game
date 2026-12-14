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

const TALL = { width: 1280, height: 800 };

describe("the lobby's server branding", () => {
  it("shows the server's logo, name and background, with a Hide button that hides them", () => {
    const { ctx: c, actions, setServerBranding } = ctx();
    const model = brandingModel(c, TALL);
    expect(model.background).toBe("blob:b");
    expect(model.settingsItem).toBeNull();
    expect(model.header).toMatchObject({
      name: "Own rooms",
      logo: "blob:l",
      short: false,
      toggle: { stop: "branding", label: "Hide branding", kind: "onInk" },
    });
    actions.get("branding")!();
    expect(setServerBranding).toHaveBeenCalledWith(false);
  });

  it("offers Show server branding, with no picture, once it is turned off, in the strip where it fits", () => {
    state.settings.serverBranding = false;
    const { ctx: c, actions, setServerBranding } = ctx();
    const model = brandingModel(c, TALL);
    expect(model.background).toBeNull();
    expect(model.header).toMatchObject({ name: "", logo: null, toggle: { label: "Show server branding" } });
    expect(model.settingsItem).toBeNull();
    actions.get("branding")!();
    expect(setServerBranding).toHaveBeenCalledWith(true);
  });

  it("puts the lone Show button in the settings panel where the strip has no room beside the code", () => {
    state.settings.serverBranding = false;
    for (const view of [
      { width: 375, height: 667 },
      { width: 768, height: 1024 },
      { width: 860, height: 360 },
    ]) {
      const { ctx: c, actions, setServerBranding } = ctx();
      const model = brandingModel(c, view);
      expect(model.header).toBeNull();
      expect(model.settingsItem).toMatchObject({ kind: "toggle", stop: "branding", on: false, pressable: true });
      actions.get("branding")!();
      expect(setServerBranding).toHaveBeenCalledWith(true);
    }
  });

  it("keeps the strip's one row on a short screen: a small mark with no button, and the switch in the settings panel", () => {
    for (const view of [
      { width: 667, height: 375 },
      { width: 740, height: 360 },
      { width: 860, height: 360 },
    ]) {
      const { ctx: c, actions, setServerBranding } = ctx();
      const model = brandingModel(c, view);
      expect(model.header).toMatchObject({ name: "Own rooms", logo: "blob:l", toggle: null, short: true });
      expect(model.background).toBe("blob:b");
      expect(model.settingsItem).toMatchObject({ kind: "toggle", stop: "branding", on: true, pressable: true });
      actions.get("branding")!();
      expect(setServerBranding).toHaveBeenCalledWith(false);
    }
  });

  it("has no header mark on a short screen when the picture is only a background", () => {
    state.current = { server: OWN, name: "", logo: null, background: "blob:b" };
    expect(brandingModel(ctx().ctx, { width: 667, height: 375 }).header).toBeNull();
  });

  it("is exactly today's lobby while nothing is read (or the server has none, or the read failed), with no button", () => {
    state.current = null;
    expect(brandingModel(ctx().ctx, TALL)).toMatchObject({ header: null, background: null, settingsItem: null });
  });

  it("is today's lobby on the official server and for a room with no server", () => {
    state.current = { server: OWN, name: "x", logo: null, background: "blob:b" };
    expect(brandingModel(ctx("https://official.example.com").ctx, TALL).header).toBeNull();
    expect(brandingModel(ctx(null).ctx, TALL).header).toBeNull();
  });

  it("carries reduced motion", () => {
    state.settings.reducedMotion = true;
    expect(brandingModel(ctx().ctx, TALL).still).toBe(true);
  });
});
