import { describe, expect, it } from "vitest";
import type { RoomBrandingNow } from "../platform/room-branding.js";
import { brandingChoice } from "./room-branding.js";

const OFFICIAL = "https://official.example.com";
const OWN = "https://rooms.example.com";
const NOW: RoomBrandingNow = { server: OWN, name: "Own", logo: "blob:l", background: "blob:b" };

const choose = (patch: Partial<Parameters<typeof brandingChoice>[0]> = {}) =>
  brandingChoice({
    room: { role: "guest", server: OWN },
    official: OFFICIAL,
    chosen: OWN,
    on: true,
    current: NOW,
    ...patch,
  });

describe("brandingChoice", () => {
  it("shows what was read for a self-hosted server's room", () => {
    expect(choose()).toEqual({ kind: "shown", branding: NOW });
  });

  it("offers to bring it back when the player turned it off", () => {
    expect(choose({ on: false })).toEqual({ kind: "off" });
  });

  it("is nothing for the official server, a LAN game's server, no server, or no room", () => {
    expect(choose({ room: { role: "guest", server: `${OFFICIAL}/` } })).toEqual({ kind: "none" });
    expect(choose({ room: { role: "guest", server: "http://192.168.1.20:8787" }, on: false })).toEqual({
      kind: "none",
    });
    expect(choose({ room: { role: "guest", server: null }, on: false })).toEqual({ kind: "none" });
    expect(choose({ room: { role: "none", server: OWN }, on: false })).toEqual({ kind: "none" });
  });

  it("is nothing while nothing is read, or what was read is another server's", () => {
    expect(choose({ current: null })).toEqual({ kind: "none" });
    expect(choose({ current: { ...NOW, server: "https://other.example.com" } })).toEqual({ kind: "none" });
  });
});
