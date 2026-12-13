import { describe, expect, it } from "vitest";
import { isLanRoom } from "./lan-room.js";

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
