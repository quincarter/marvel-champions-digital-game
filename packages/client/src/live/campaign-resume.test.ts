import { describe, expect, test } from "vitest";
import { lineStamp, type CampaignStamp } from "../campaign/campaign-stamp.js";
import { resumeStatus, seatHintOf, seatToRequest, type CampaignHave } from "./campaign-resume.js";

const stamp = (
  rev: number,
  branch = "r",
  writeId = `w${rev}`,
  ancestry: CampaignStamp["ancestry"] = [],
): CampaignStamp => lineStamp(branch, rev, { writeId, ancestry });
const have = (from: string, s: CampaignStamp | null, seatHint?: string): CampaignHave => ({
  from,
  stamp: s,
  ...(seatHint ? { seatHint } : {}),
});
const seats = [
  { id: "h1", holder: "host" },
  { id: "h2", holder: "g1" },
  { id: "h3", holder: null },
];

describe("resumeStatus", () => {
  test("everyone on the table's copy: up to date, nothing blocks", () => {
    const s = resumeStatus({ hostId: "host", haves: [have("host", stamp(5)), have("g1", stamp(5))], seats });
    expect(s.seats.map((x) => x.standing)).toEqual(["current", "current", null]);
    expect(s.blocked).toBe(false);
    expect(s.handTo).toEqual([]);
    expect(s.hostBehind).toBe(false);
  });

  test("a guest behind is catching up and does not block", () => {
    const s = resumeStatus({ hostId: "host", haves: [have("host", stamp(5)), have("g1", stamp(3))], seats });
    expect(s.standingOf("g1")).toBe("catching-up");
    expect(s.blocked).toBe(false);
  });

  test("a guest ahead of the host blocks Start and is who to hand the table to", () => {
    const s = resumeStatus({ hostId: "host", haves: [have("host", stamp(3)), have("g1", stamp(5))], seats });
    expect(s.standingOf("g1")).toBe("newer");
    expect(s.blocks).toEqual([{ holder: "g1", reason: "newer", seats: ["h2"] }]);
    expect(s.blocked).toBe(true);
    expect(s.hostBehind).toBe(true);
    expect(s.handTo).toEqual(["g1"]);
  });

  test("a descendant line on another branch counts as newer", () => {
    const resumed = stamp(6, "b2", "x", [{ branch: "r", atRev: 5, id: "w5" }]);
    const s = resumeStatus({ hostId: "host", haves: [have("host", stamp(5)), have("g1", resumed)], seats });
    expect(s.standingOf("g1")).toBe("newer");
    expect(s.newest.newestIds).toEqual(["g1"]);
  });

  test("the same revision with other content is diverged and blocks", () => {
    const s = resumeStatus({
      hostId: "host",
      haves: [have("host", stamp(5, "r", "a")), have("g1", stamp(5, "r", "b"))],
      seats,
    });
    expect(s.standingOf("g1")).toBe("diverged");
    expect(s.blocks[0]).toMatchObject({ holder: "g1", reason: "diverged" });
    expect(s.hostBehind).toBe(false);
    expect(s.handTo).toEqual([]);
  });

  test("no copy (a null have) does not block; a holder not heard from yet does, as waiting", () => {
    const s = resumeStatus({ hostId: "host", haves: [have("host", stamp(5)), have("g1", null)], seats });
    expect(s.standingOf("g1")).toBe("none");
    expect(s.standingOf("nobody")).toBe("unknown");
    expect(s.blocked).toBe(false);
    const waiting = resumeStatus({ hostId: "host", haves: [have("host", stamp(5))], seats });
    expect(waiting.standingOf("g1")).toBe("unknown");
    expect(waiting.blocked).toBe(true);
    expect(waiting.blocks).toEqual([{ holder: "g1", reason: "waiting", seats: ["h2"] }]);
  });

  test("a seat that changes hands waits for its new holder's have, and a watcher never waits", () => {
    const haves = [have("host", stamp(5)), have("g1", stamp(5))];
    expect(resumeStatus({ hostId: "host", haves, seats }).blocked).toBe(false);
    const moved = [
      { id: "h1", holder: "host" },
      { id: "h2", holder: "g2" },
    ];
    expect(resumeStatus({ hostId: "host", haves, seats: moved }).blocks).toEqual([
      { holder: "g2", reason: "waiting", seats: ["h2"] },
    ]);
    expect(resumeStatus({ hostId: "host", haves: [...haves, have("g2", null)], seats: moved }).blocked).toBe(false);
  });

  test("a watcher with a newer copy but no seat does not block", () => {
    const s = resumeStatus({
      hostId: "host",
      haves: [have("host", stamp(3)), have("g1", stamp(3)), have("w", stamp(9))],
      seats,
    });
    expect(s.blocked).toBe(false);
    expect(s.handTo).toEqual(["w"]);
  });

  test("the last have per participant wins", () => {
    const s = resumeStatus({
      hostId: "host",
      haves: [have("host", stamp(5)), have("g1", stamp(9)), have("g1", stamp(5))],
      seats,
    });
    expect(s.standingOf("g1")).toBe("current");
  });

  test("the host holding no copy: a guest's is the newer one", () => {
    const s = resumeStatus({ hostId: "host", haves: [have("host", null), have("g1", stamp(2))], seats });
    expect(s.standingOf("g1")).toBe("newer");
    expect(s.handTo).toEqual(["g1"]);
  });

  test("a seat hint shows only when it differs from the seat held", () => {
    const s = resumeStatus({
      hostId: "host",
      haves: [have("host", stamp(5), "h1"), have("g1", stamp(5), "h3")],
      seats,
    });
    expect(s.seats[0]!.seatHint).toBeUndefined();
    expect(s.seats[1]!.seatHint).toBe("h3");
  });
});

describe("seat hints", () => {
  const id = (n: number): string => `h${n}`;
  const copy = { role: "copy", stamp: stamp(1), runId: "r", receivedAt: 0, seatNumber: 3 } as const;

  test("seatHintOf names the remembered seat", () => {
    expect(seatHintOf(copy, id)).toBe("h3");
    expect(seatHintOf(undefined, id)).toBeUndefined();
  });

  test("seatToRequest asks only for a free remembered seat", () => {
    expect(seatToRequest(copy, seats, id)).toBe("h3");
    expect(seatToRequest(copy, [{ id: "h3", holder: "x" }], id)).toBeNull();
    expect(seatToRequest(copy, [{ id: "h1", holder: null }], id)).toBeNull();
    expect(seatToRequest(undefined, seats, id)).toBeNull();
  });
});
