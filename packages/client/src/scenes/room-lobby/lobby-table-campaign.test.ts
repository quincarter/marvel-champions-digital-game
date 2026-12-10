import { describe, expect, it } from "vitest";
import { LobbyTable } from "./lobby-table.js";
import type { LobbyState } from "./lobby-state.js";

interface Over {
  readonly issue?: string;
  readonly finished?: true;
  readonly started?: boolean;
  readonly gameOver?: boolean;
}

const table = (over: Over = {}): LobbyTable =>
  new LobbyTable({
    room: {
      role: "host",
      connection: "connected",
      started: over.started ?? false,
      gameOver: over.gameOver ?? false,
      epic: null,
      competitive: null,
      participants: [],
      settings: {
        campaign: {
          runId: "r",
          campaignId: "c",
          name: "N",
          heroes: ["A"],
          ...(over.issue ? { issue: over.issue } : {}),
          ...(over.finished ? { finished: true } : {}),
        },
        mods: [],
      },
      seats: [{ id: "h1", holder: "p1", holderConnected: true, mismatch: false }],
    },
  } as unknown as LobbyState);

describe("a campaign room's Open the Briefing", () => {
  it("is open when every seat is held and an issue is composed", () => {
    expect(table({ issue: "Rise" }).startWords()).toBeNull();
  });

  it("is open for an active run with no composed issue yet (the Briefing composes it)", () => {
    expect(table().startWords()).toBeNull();
  });

  it("is off, saying the run is finished, when the run is finished", () => {
    expect(table({ finished: true }).startWords()?.key).toBe("room.campaign.finished");
  });

  it("is open after the last game is over, and off while a game is running", () => {
    expect(table({ started: true, gameOver: true }).startWords()).toBeNull();
    expect(table({ started: true, gameOver: false }).startWords()?.key).toBe("room.start.started");
  });
});
