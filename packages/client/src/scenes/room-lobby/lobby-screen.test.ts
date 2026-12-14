// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteVisit } from "../../router/route-visit.js";
import { RoomLobbyStore } from "../../shared/stores/room-lobby.store.js";
import { SCENES } from "../keys.js";
import { LobbyScreen } from "./lobby-screen.js";
import { lobbyStateFor } from "./lobby-state.js";
import { NOTE_MS } from "./lobby-state.js";

// The Phaser-backed neighbours (a canvas context the test DOM has not got) are not what is under test.
vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../end-turn-confirm.js", () => ({ askToConfirm: vi.fn() }));
vi.mock("../title.js", () => ({ newGameDraft: vi.fn() }));
vi.mock("../replay-entry.js", () => ({ introReplay: vi.fn() }));
vi.mock("../../ui/campaign-chrome.js", () => ({ campaignFrameOf: vi.fn() }));
vi.mock("../../ui/report-export.js", () => ({ copyText: vi.fn() }));
const branding = vi.hoisted(() => ({ want: vi.fn() }));
vi.mock("../../platform/room.js", async (original) => ({
  ...(await original<object>()),
  wantServerBranding: branding.want,
}));

function setup(alive = { up: true }, store = new RoomLobbyStore()) {
  // `alive` is the scene behind the page; the visit is the page's own.
  const host = {
    isActive: () => false,
    stopOwn: vi.fn(),
    onceGame: vi.fn(() => () => undefined),
    leave: vi.fn(),
    launch: vi.fn(),
    key: "RoomLobby",
    alive: () => alive.up,
  };
  const visit = new RouteVisit();
  const screen = new LobbyScreen({
    host: host as never,
    store,
    visit,
    page: () => null,
    focusKey: () => undefined,
    focused: () => null,
  });
  return { screen, store, host, alive, visit };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("LobbyScreen", () => {
  it("a note leaves the footer after its time, and the page draws again", () => {
    const { screen, store } = setup();
    screen.say("Nope");
    expect(store.st.note?.text).toBe("Nope");
    const before = store.revision;
    vi.advanceTimersByTime(NOTE_MS + 100);
    expect(store.st.note).toBeNull();
    expect(store.revision).toBeGreaterThan(before);
  });

  it("the visit's end cancels every delayed call", () => {
    const { screen, store, visit } = setup();
    screen.say("Nope");
    visit.end();
    const before = store.revision;
    vi.advanceTimersByTime(NOTE_MS + 100);
    expect(store.st.note).not.toBeNull();
    expect(store.revision).toBe(before);
  });

  it("the visit's end stops only the mode picker this screen's host owns", () => {
    const { host, visit } = setup();
    visit.end();
    expect(host.stopOwn).toHaveBeenCalledWith(SCENES.roomModePicker);
  });

  it("a room update after the visit ended is ignored", () => {
    const { screen, store, visit } = setup();
    visit.end();
    const room = store.st.room;
    screen.onState({ ...room, role: "guest", connection: "connected" } as never);
    expect(store.st.room).toBe(room);
  });

  it("a failed bind is remembered until a run is bound, then forgotten", () => {
    const { screen, store } = setup();
    store.st.bindFailed = "mods";
    const room = store.st.room;
    screen.onState({ ...room, role: "none", settings: null } as never);
    expect(store.st.bindFailed).toBe("mods");
    screen.onState({ ...room, role: "none", settings: { campaign: { runId: "run" } } } as never);
    expect(store.st.bindFailed).toBeNull();
  });

  it("a room update while the scene is down is ignored", () => {
    const { screen, store, alive } = setup();
    alive.up = false;
    const room = store.st.room;
    screen.onState({ ...room, role: "host", connection: "ended" } as never);
    expect(store.st.room).toBe(room);
  });
});

describe("a vacant host slot's countdown", () => {
  const vacant = (claimsFrom: number) =>
    ({
      code: "AAA111",
      role: "guest",
      connection: "connected",
      succession: true,
      seats: [],
      chat: [],
      settings: null,
      hostSlots: { t1: { state: "vacant", gen: 2, tried: [], order: [], claimsFrom } },
    }) as never;

  it("draws again when claims open, and not after the visit ended", () => {
    const { screen, store, visit } = setup();
    screen.onState(vacant(Date.now() + 5000));
    const before = store.revision;
    vi.advanceTimersByTime(4000);
    expect(store.revision).toBe(before);
    vi.advanceTimersByTime(1100);
    expect(store.revision).toBeGreaterThan(before);
    visit.end();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("is cancelled with the visit when it ends before claims open", () => {
    const { screen, store, visit } = setup();
    screen.onState(vacant(Date.now() + 5000));
    const before = store.revision;
    visit.end();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(6000);
    expect(store.revision).toBe(before);
  });
});

describe("a delayed call from a stale screen", () => {
  it("does nothing after the visit ended and the lobby was entered again", () => {
    const first = setup();
    // Any delayed call the screen made (the note's expiry here; an Epic retry or the guest's back-off go the same way).
    first.screen.say("a note");
    first.visit.end();
    // The first visit's timer is gone, not merely skipped.
    expect(vi.getTimerCount()).toBe(0);
    // Entering the lobby again builds a new screen over the same room's state (lobbyStateFor keeps it per room).
    const second = setup({ up: true }, first.store);
    second.screen.say("another note");
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(NOTE_MS + 100);
    // The second visit's own expiry ran on the shared state.
    expect(second.store.st.note).toBeNull();
  });
});

describe("a delayed call for another room", () => {
  it("does nothing once the room it was set for has changed", () => {
    const { screen, store } = setup();
    store.st.room = { ...store.st.room, code: "AAA111" } as never;
    screen.say("a note");
    store.st.room = { ...store.st.room, code: "BBB222" } as never;
    vi.advanceTimersByTime(NOTE_MS + 100);
    expect(store.st.note).not.toBeNull();
  });
});

describe("lobbyStateFor", () => {
  it("keeps what the screen remembers for the same room, and starts clean for another", () => {
    const first = lobbyStateFor({ code: "AAA111" } as never);
    first.hostPick = "t1" as never;
    expect(lobbyStateFor({ code: "AAA111" } as never)).toBe(first);
    expect(lobbyStateFor({ code: "AAA111" } as never).hostPick).toBe("t1");
    const other = lobbyStateFor({ code: "BBB222" } as never);
    expect(other).not.toBe(first);
    expect(other.hostPick).toBeNull();
  });

  it("asks for the server's branding while the lobby is open and withdraws the request when it closes", () => {
    branding.want.mockClear();
    const { screen } = setup();
    const undo = screen.attach();
    expect(branding.want).toHaveBeenCalledOnce();
    expect(branding.want).toHaveBeenLastCalledWith();
    for (const end of undo) end();
    expect(branding.want).toHaveBeenLastCalledWith(false);
  });

  it("redraws when the branding changes", async () => {
    const { screen, store } = setup();
    const undo = screen.attach();
    const { notifyRoomBranding } = await import("../../platform/room-branding.js");
    const before = store.revision;
    notifyRoomBranding();
    expect(store.revision).toBeGreaterThan(before);
    for (const end of undo) end();
  });
});
