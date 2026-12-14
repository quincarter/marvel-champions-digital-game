import { beforeEach, describe, expect, it, vi } from "vitest";

const posted: object[] = [];
const session = vi.hoisted(() => ({ settings: { serverBranding: true } }));

vi.mock("./live-watch.js", () => ({
  postRoomCommand: (message: object) => {
    posted.push(message);
    return true;
  },
  postToRunningRoomWorker: (message: object) => void posted.push(message),
  setRoomDecksListener: () => {},
  setChatPopoutListener: () => {},
  setChatSentListener: () => {},
  setRoomStateListener: () => {},
}));
vi.mock("../session.js", async (original) => ({
  ...(await original<object>()),
  appSession: () => session,
}));

const heard = vi.fn();

beforeEach(async () => {
  posted.length = 0;
  heard.mockClear();
  session.settings = { serverBranding: true };
  const { onRoomBranding } = await import("./room-branding.js");
  onRoomBranding(heard);
});

describe("asking for a room server's branding from the lobby", () => {
  it("asks as the lobby opens with the setting as it is, and withdraws when it closes", async () => {
    const { wantServerBranding } = await import("./room.js");
    wantServerBranding();
    session.settings = { serverBranding: false };
    wantServerBranding();
    wantServerBranding(false);
    expect(posted).toEqual([
      { kind: "room-branding", on: true },
      { kind: "room-branding", on: false },
      { kind: "room-branding", on: false },
    ]);
  });

  it("Show saves the setting, asks, and lets the lobby redraw at once, before anything is read", async () => {
    session.settings = { serverBranding: false };
    const { setServerBranding } = await import("./room.js");
    setServerBranding(true);
    expect(session.settings.serverBranding).toBe(true);
    expect(posted).toEqual([{ kind: "room-branding", on: true }]);
    expect(heard).toHaveBeenCalledOnce();
  });

  it("Hide saves the setting, drops what was read, withdraws and forgets, and redraws", async () => {
    const { receiveRoomBranding, roomBranding } = await import("./room-branding.js");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => undefined }));
    receiveRoomBranding({
      kind: "room-branding",
      server: "https://rooms.example.com",
      pictures: { name: "Own", logo: new Blob(["l"]), background: null },
    });
    heard.mockClear();
    const { setServerBranding } = await import("./room.js");
    setServerBranding(false);
    expect(session.settings.serverBranding).toBe(false);
    expect(roomBranding()).toBeNull();
    expect(posted).toEqual([{ kind: "room-branding", on: false, forget: true }]);
    expect(heard).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("turned off in Settings, it withdraws and forgets; turned on there, it asks nothing (a lobby asks when it opens)", async () => {
    const { serverBrandingChanged } = await import("./room.js");
    serverBrandingChanged(true);
    expect(posted).toEqual([]);
    serverBrandingChanged(false);
    expect(posted).toEqual([{ kind: "room-branding", on: false, forget: true }]);
  });
});
