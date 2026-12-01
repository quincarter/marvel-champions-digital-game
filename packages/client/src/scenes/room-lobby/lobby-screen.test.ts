// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RoomLobbyStore } from "../../shared/stores/room-lobby.store.js";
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

function setup(alive = { up: true }) {
  const store = new RoomLobbyStore();
  const host = { isActive: () => false, stop: vi.fn(), leave: vi.fn(), launch: vi.fn(), key: "RoomLobby" };
  const screen = new LobbyScreen({
    host: host as never,
    store,
    alive: () => alive.up,
    page: () => null,
    focusKey: () => undefined,
    focused: () => null,
  });
  return { screen, store, host, alive };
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

  it("dispose() cancels every delayed call", () => {
    const { screen, store } = setup();
    screen.say("Nope");
    screen.dispose();
    const before = store.revision;
    vi.advanceTimersByTime(NOTE_MS + 100);
    expect(store.st.note).not.toBeNull();
    expect(store.revision).toBe(before);
  });

  it("a room update after dispose() is ignored", () => {
    const { screen, store } = setup();
    screen.dispose();
    const room = store.st.room;
    screen.onState({ ...room, role: "guest", connection: "connected" } as never);
    expect(store.st.room).toBe(room);
  });

  it("a room update while the page is gone is ignored", () => {
    const { screen, store, alive } = setup();
    alive.up = false;
    const room = store.st.room;
    screen.onState({ ...room, role: "host", connection: "ended" } as never);
    expect(store.st.room).toBe(room);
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
});
