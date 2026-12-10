import { describe, expect, it } from "vitest";
import type { CampaignStamp } from "../../campaign/campaign-stamp.js";
import { hostStampOf, setHostStampReader } from "../../live/campaign-host-stamp.js";
import { resumeOfRoom } from "../../live/campaign-resume-room.js";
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

describe("a campaign room's Start gate and the resume status", () => {
  const stamp = (rev: number) => ({ branch: "run", rev, writeId: `w${rev}`, ancestry: [] });
  const gate = (role: "host" | "guest", haves: unknown[]) => {
    const room = {
      role,
      connection: "connected",
      started: false,
      gameOver: false,
      epic: null,
      competitive: null,
      participants: [
        { id: "p0", name: "Mara", role: "host" },
        { id: "p1", name: "Ava", role: "watcher" },
      ],
      settings: { campaign: { runId: "run", campaignId: "c", name: "N", heroes: ["A"] }, mods: [] },
      seats: [{ id: "h1", holder: "p1", holderConnected: true, mismatch: false }],
      campaignHaves: haves,
    };
    return { room, table: new LobbyTable({ room } as unknown as LobbyState) };
  };
  const blockedBy = (room: unknown, hostStamp?: CampaignStamp | null) =>
    resumeOfRoom(room as never, hostStamp)?.blocked;

  it("reads the host's own stamp for a host, and the room's echo for a guest", () => {
    const off = setHostStampReader(() => stamp(5));
    try {
      const haves = [
        { from: "p0", stamp: stamp(3) },
        { from: "p1", stamp: stamp(5) },
      ];
      const host = gate("host", haves);
      expect(host.table.startWords()).toBeNull();
      expect(blockedBy(host.room, hostStampOf("run"))).toBe(false);
      const guest = gate("guest", haves);
      expect(guest.table.startWords()?.key).toBe("room.start.resumeBlocked");
      expect(blockedBy(guest.room, undefined)).toBe(true);
    } finally {
      off();
    }
  });

  it("blocks while a seated holder has not announced its copy, and clears when it does", () => {
    const hostHave = { from: "p0", stamp: stamp(5) };
    const waiting = gate("host", [hostHave]);
    expect(waiting.table.startWords()?.key).toBe("room.start.resumeBlocked");
    const answered = gate("host", [hostHave, { from: "p1", stamp: null }]);
    expect(answered.table.startWords()).toBeNull();
  });
});
