// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../keys.js";
import { LobbyNav, type LobbyNavDeps } from "./lobby-nav.js";
import { LobbyActions, type LobbyActionDeps } from "./lobby-actions.js";

const room = vi.hoisted(() => ({ leaveRoom: vi.fn(), clearRoomTable: vi.fn() }));
const binding = vi.hoisted(() => ({ replaceCopyWithTable: vi.fn() }));

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../end-turn-confirm.js", () => ({ askToConfirm: vi.fn() }));
vi.mock("../title.js", () => ({ newGameDraft: vi.fn() }));
vi.mock("../replay-entry.js", () => ({ introReplay: vi.fn() }));
vi.mock("../../ui/campaign-chrome.js", () => ({ campaignFrameOf: vi.fn() }));
vi.mock("../../ui/report-export.js", () => ({ copyText: vi.fn() }));
vi.mock("../../platform/room.js", async (original) => ({
  ...(await original<object>()),
  leaveRoom: room.leaveRoom,
}));
vi.mock("../../view/room-table-setup.js", async (original) => ({
  ...(await original<object>()),
  clearRoomTable: room.clearRoomTable,
}));
vi.mock("./lobby-campaign-binding.js", () => ({ loadCampaignBinding: async () => binding }));

function setup() {
  const say = vi.fn();
  const redraw = vi.fn();
  const leave = vi.fn();
  const st = { preview: false, isHost: () => false, room: { settings: { campaign: { runId: "run-1" } } } };
  const deps = {
    st,
    say,
    redraw,
    alive: () => true,
    die: () => undefined,
    host: { leave },
    flows: () => ({}),
  } as unknown as LobbyNavDeps;
  const nav = new LobbyNav(deps);
  return { nav, say, redraw, leave, st };
}

beforeEach(() => vi.clearAllMocks());

describe("the conflict prompt's Replace", () => {
  it("replaces the copy with the table's and says nothing when it worked", async () => {
    binding.replaceCopyWithTable.mockResolvedValue(true);
    const { nav, say, redraw } = setup();
    const expected = { branch: "b", rev: 2, writeId: "w2", ancestry: [] };
    await nav.replaceCopy(expected);
    expect(binding.replaceCopyWithTable).toHaveBeenCalledWith("run-1", expected);
    expect(say).not.toHaveBeenCalled();
    expect(redraw).toHaveBeenCalled();
  });

  it("says the replace failed when it returns false or throws", async () => {
    const { nav, say } = setup();
    binding.replaceCopyWithTable.mockResolvedValueOnce(false);
    await nav.replaceCopy();
    binding.replaceCopyWithTable.mockRejectedValueOnce(new Error("boom"));
    await nav.replaceCopy();
    expect(say).toHaveBeenCalledTimes(2);
    expect(say).toHaveBeenCalledWith("Your copy could not be replaced. Try again.");
  });
});

describe("the conflict prompt's Keep mine", () => {
  it("leaves the room for the title and never replaces the copy", () => {
    const { nav, leave } = setup();
    nav.keepMine();
    expect(binding.replaceCopyWithTable).not.toHaveBeenCalled();
    expect(room.leaveRoom).toHaveBeenCalledWith({ closeRoom: false });
    expect(leave).toHaveBeenCalledWith(SCENES.title);
  });
});

describe("a server that wants its (new) password", () => {
  it("goes back to the same room by way of Play online, and closes it for nobody", () => {
    const { nav, leave, st } = setup();
    Object.assign(st.room, { code: "ABC234", problem: "password" });
    nav.enterPassword();
    expect(room.leaveRoom).toHaveBeenCalledExactlyOnceWith({ comingBack: true });
    expect(room.clearRoomTable).not.toHaveBeenCalled();
    expect(leave).toHaveBeenCalledExactlyOnceWith(SCENES.online, { rejoin: "ABC234" });
  });
});

describe("LobbyActions dispatch of the prompt's buttons", () => {
  it("routes replace and keep to the nav, and nothing else", () => {
    const nav = { replaceCopy: vi.fn(), keepMine: vi.fn(), stopCampaign: vi.fn() };
    const actions = new LobbyActions({ st: {}, nav } as unknown as LobbyActionDeps);
    const stamp = { branch: "b", rev: 2, writeId: "w2", ancestry: [] };
    actions.on({ type: "campaign", what: "replace", stamp });
    expect(nav.replaceCopy).toHaveBeenCalledTimes(1);
    expect(nav.replaceCopy).toHaveBeenCalledWith(stamp);
    actions.on({ type: "campaign", what: "keep" });
    expect(nav.keepMine).toHaveBeenCalledTimes(1);
    expect(nav.replaceCopy).toHaveBeenCalledTimes(1);
    expect(nav.stopCampaign).not.toHaveBeenCalled();
  });
});
