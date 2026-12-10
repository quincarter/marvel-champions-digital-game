import { describe, expect, it } from "vitest";
import { backToRoomOffered, finishedGidOf, followsNextGame, lobbyOpensGame } from "./room-game-over.js";

const guest = { role: "guest", started: true, gameOver: false, gid: "g2" } as const;

describe("backToRoomOffered", () => {
  it("is offered to a seated guest in a live room only", () => {
    const room = { role: "guest", roomId: "r1", connection: "connected" } as const;
    expect(backToRoomOffered(room, true)).toBe(true);
    expect(backToRoomOffered(room, false)).toBe(false);
    expect(backToRoomOffered({ ...room, role: "host" }, true)).toBe(false);
    expect(backToRoomOffered({ ...room, roomId: null }, true)).toBe(false);
    expect(backToRoomOffered({ ...room, connection: "ended" }, true)).toBe(false);
  });
});

describe("finishedGidOf", () => {
  it("keeps the first known id", () => {
    expect(finishedGidOf(null, { gid: "g1" })).toBe("g1");
    expect(finishedGidOf("g1", { gid: "g2" })).toBe("g1");
    expect(finishedGidOf(null, { gid: null })).toBeNull();
  });
});

describe("followsNextGame", () => {
  it("follows a new, running game", () => {
    expect(followsNextGame("g1", guest)).toBe(true);
  });
  it("does not follow the same game, a finished one, or an unknown id", () => {
    expect(followsNextGame("g2", guest)).toBe(false);
    expect(followsNextGame("g1", { ...guest, gameOver: true })).toBe(false);
    expect(followsNextGame("g1", { ...guest, started: false })).toBe(false);
    expect(followsNextGame(null, guest)).toBe(false);
    expect(followsNextGame("g1", { ...guest, gid: null })).toBe(false);
    expect(followsNextGame("g1", { ...guest, role: "host" })).toBe(false);
  });
});

describe("lobbyOpensGame", () => {
  it("opens a running game, never a finished one", () => {
    expect(lobbyOpensGame({ role: "guest", started: true, gameOver: false })).toBe(true);
    expect(lobbyOpensGame({ role: "guest", started: true, gameOver: true })).toBe(false);
    expect(lobbyOpensGame({ role: "guest", started: false, gameOver: false })).toBe(false);
    expect(lobbyOpensGame({ role: "host", started: true, gameOver: false })).toBe(false);
  });
});
