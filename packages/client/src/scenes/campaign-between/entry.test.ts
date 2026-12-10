import { afterEach, describe, expect, it } from "vitest";
import { campaignBetweenFixture } from "../../view/campaign-between-fixture.js";
import { NO_ROOM, type RoomState } from "../../live/room-state.js";
import { dismissBetween, lobbyOpensBetween, resetBetweenEntry } from "./entry.js";

afterEach(resetBetweenEntry);

const stepOf = (room: RoomState, step: "aftermath" | "edit" | "briefing" | "done"): RoomState => ({
  ...room,
  campaignBetween: { ...room.campaignBetween!, step },
});

describe("lobbyOpensBetween", () => {
  it("opens the page for a guest with a seat while the host is in the aftermath or edit step", () => {
    const room = campaignBetweenFixture();
    expect(lobbyOpensBetween(room)).toBe(true);
    expect(lobbyOpensBetween(stepOf(room, "edit"))).toBe(true);
  });

  it("does not open it for the briefing, a finished phase, a host, a watcher with no seat or a dropped socket", () => {
    const room = campaignBetweenFixture();
    expect(lobbyOpensBetween(stepOf(room, "briefing"))).toBe(false);
    expect(lobbyOpensBetween(stepOf(room, "done"))).toBe(false);
    expect(lobbyOpensBetween({ ...room, role: "host" })).toBe(false);
    expect(lobbyOpensBetween({ ...room, seats: room.seats.map((seat) => ({ ...seat, mine: false })) })).toBe(false);
    expect(lobbyOpensBetween({ ...room, connection: "reconnecting" as never })).toBe(false);
    expect(lobbyOpensBetween(NO_ROOM)).toBe(false);
  });

  it("stays in the lobby after Back until the phase has ended, then opens for the next one", () => {
    const room = campaignBetweenFixture();
    dismissBetween(room);
    expect(lobbyOpensBetween(room)).toBe(false);
    expect(lobbyOpensBetween(stepOf(room, "done"))).toBe(false);
    expect(lobbyOpensBetween(room)).toBe(true);
  });
});
