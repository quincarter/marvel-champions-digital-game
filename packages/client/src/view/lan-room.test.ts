import { describe, expect, it } from "vitest";
import { isLanRoom, lanRoomReachable } from "./lan-room.js";

describe("isLanRoom", () => {
  it("is a room on a server of the own network that is not the chosen one", () => {
    expect(isLanRoom({ server: "http://192.168.1.20:8787" }, "https://rooms.example.com")).toBe(true);
    expect(isLanRoom({ server: "http://192.168.1.20:8787" }, null)).toBe(true);
  });

  it("is not when the room has no server, a public one, or the chosen one", () => {
    expect(isLanRoom({}, null)).toBe(false);
    expect(isLanRoom({ server: null }, null)).toBe(false);
    expect(isLanRoom({ server: "https://rooms.example.com" }, null)).toBe(false);
    expect(isLanRoom({ server: "http://192.168.1.20:8787" }, "http://192.168.1.20:8787/")).toBe(false);
  });
});

it("has no link for others while the host's computer is on no network", () => {
  expect(lanRoomReachable({ server: "http://192.168.1.20:8787" })).toBe(true);
  expect(lanRoomReachable({ server: "http://127.0.0.1:8790" })).toBe(false);
  expect(lanRoomReachable({ server: null })).toBe(false);
});
