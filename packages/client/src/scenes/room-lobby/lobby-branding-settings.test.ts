// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { roomLobbyFixture } from "../../view/room-lobby-fixture.js";
import type { LobbySettingsItem } from "../../components/room-lobby/room-lobby.types.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { settingsModel } from "./lobby-settings-model.js";

vi.mock("../../ui/campaign-chrome.js", () => ({ villainPicture: () => null }));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: false } }) }));

const item: LobbySettingsItem = {
  kind: "toggle",
  stop: "branding",
  title: "Server branding",
  detail: "x",
  on: true,
  onLabel: "On",
  offLabel: "Off",
  pressable: true,
  command: { type: "setting", key: "branding" },
};

function ctx(as: "host" | "guest") {
  const room = roomLobbyFixture(as);
  return {
    st: { room, isHost: () => as === "host" },
    ops: {},
    actions: new Map(),
    installed: [],
    api: {},
  } as unknown as ModelCtx;
}

describe("the settings panel's server branding switch", () => {
  it("is the player's own for a guest as well as the host, where the header has no room for the button", () => {
    for (const as of ["host", "guest"] as const) {
      const { own, groups } = settingsModel(ctx(as), true, true, item);
      expect(own).toEqual(item);
      expect(groups.flatMap(({ items }) => items)).not.toContainEqual(item);
    }
  });

  it("is not there when the header has the button", () => {
    expect(settingsModel(ctx("guest"), true, true).own).toBeNull();
  });
});
