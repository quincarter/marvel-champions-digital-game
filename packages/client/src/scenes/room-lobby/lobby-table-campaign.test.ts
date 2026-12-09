import { describe, expect, it } from "vitest";
import { LobbyTable } from "./lobby-table.js";
import type { LobbyState } from "./lobby-state.js";

const table = (issue: string | undefined): LobbyTable =>
  new LobbyTable({
    room: {
      role: "host",
      connection: "connected",
      started: false,
      epic: null,
      competitive: null,
      participants: [],
      settings: {
        campaign: { runId: "r", campaignId: "c", name: "N", ...(issue ? { issue } : {}), heroes: ["A"] },
        mods: [],
      },
      seats: [{ id: "h1", holder: "p1", holderConnected: true, mismatch: false }],
    },
  } as unknown as LobbyState);

describe("a campaign room's Open the Briefing", () => {
  it("is open when every seat is held and an issue is composed", () => {
    expect(table("Rise").startWords()).toBeNull();
  });

  it("is off, saying the run is finished, when no issue is named", () => {
    expect(table(undefined).startWords()?.key).toBe("room.campaign.finished");
  });
});
