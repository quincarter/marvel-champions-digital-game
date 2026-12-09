import { describe, expect, test } from "vitest";
import { leavesToRoomLobby } from "./campaign-aftermath-model.js";

describe("leavesToRoomLobby", () => {
  test("a room bound to the run takes the host back to its lobby after each issue", () => {
    expect(leavesToRoomLobby("run-1", "run-1", "active")).toBe(true);
  });
  test("no room, or a room bound to another run, goes on to the next issue", () => {
    expect(leavesToRoomLobby(null, "run-1", "active")).toBe(false);
    expect(leavesToRoomLobby("run-2", "run-1", "active")).toBe(false);
  });
  test("the campaign's Finale is still the campaign's end", () => {
    expect(leavesToRoomLobby("run-1", "run-1", "won")).toBe(false);
  });
});
