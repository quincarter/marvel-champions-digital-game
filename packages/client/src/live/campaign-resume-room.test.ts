import { describe, expect, test } from "vitest";
import type { CampaignStamp } from "../campaign/campaign-stamp.js";
import { divergedHoldersOf, hostIdOf, resumeOfRoom } from "./campaign-resume-room.js";
import type { RoomState } from "./room-state.js";

const stamp = (rev: number, branch = "run"): CampaignStamp => ({ branch, rev, writeId: `w${rev}`, ancestry: [] });

const room = (
  haves: RoomState["campaignHaves"],
  bound = true,
): Pick<RoomState, "participants" | "seats" | "campaignHaves" | "settings"> =>
  ({
    participants: [
      { id: "host", name: "Hosty", role: "host" },
      { id: "g1", name: "Gee", role: "watcher" },
    ],
    seats: [
      { id: "h1", holder: "host" },
      { id: "h2", holder: "g1" },
    ],
    campaignHaves: haves,
    settings: bound ? { campaign: { runId: "run" } } : null,
  }) as unknown as ReturnType<typeof room>;

describe("resumeOfRoom", () => {
  test("is null without a bound run or a host", () => {
    expect(resumeOfRoom(room([], false))).toBeNull();
    expect(hostIdOf({ participants: [] })).toBeNull();
  });

  test("a guest with a newer copy blocks Start", () => {
    const status = resumeOfRoom(
      room([
        { from: "host", stamp: stamp(3) },
        { from: "g1", stamp: stamp(5) },
      ]),
    );
    expect(status?.blocked).toBe(true);
    expect(status?.handTo).toEqual(["g1"]);
  });

  test("Start waits for a seated guest's have, and clears once it arrives", () => {
    const hostOnly = [{ from: "host", stamp: stamp(3) }];
    const waiting = resumeOfRoom(room(hostOnly));
    expect(waiting?.blocked).toBe(true);
    expect(waiting?.blocks[0]).toMatchObject({ holder: "g1", reason: "waiting" });
    // A null stamp is an answer: no copy.
    expect(resumeOfRoom(room([...hostOnly, { from: "g1", stamp: null }]))?.blocked).toBe(false);
  });

  test("the host's own newest stamp beats the room's echo of an older one", () => {
    const haves = [
      { from: "host", stamp: stamp(3) },
      { from: "g1", stamp: stamp(5) },
    ];
    expect(resumeOfRoom(room(haves), stamp(5))?.blocked).toBe(false);
    expect(resumeOfRoom(room(haves))?.blocked).toBe(true);
  });

  test("a catching-up guest does not block", () => {
    const status = resumeOfRoom(
      room([
        { from: "host", stamp: stamp(5) },
        { from: "g1", stamp: stamp(3) },
      ]),
    );
    expect(status?.blocked).toBe(false);
    expect(status?.standingOf("g1")).toBe("catching-up");
  });
});

describe("divergedHoldersOf", () => {
  test("lists the diverged holders with their names and seats", () => {
    const r = room([
      { from: "host", stamp: stamp(3) },
      { from: "g1", stamp: { branch: "other", rev: 3, writeId: "x", ancestry: [] } },
    ]);
    expect(divergedHoldersOf(resumeOfRoom(r), r)).toEqual([{ holder: "g1", name: "Gee", seats: ["h2"] }]);
    expect(divergedHoldersOf(null, r)).toEqual([]);
  });
});
