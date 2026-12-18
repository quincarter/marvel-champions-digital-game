import { describe, expect, it } from "vitest";
import type { ModelCtx } from "./lobby-buttons.js";
import { setCampaignCopyTooLarge, setResultToRecord } from "../../campaign/room-binding.js";
import { betweenHoldersOf, campaignBannerModel, seatHoldingUp } from "./lobby-campaign-model.js";

const CAMPAIGN = { runId: "run-1", campaignId: "box", name: "Mutants", issue: "Rise", heroes: ["Storm", "Cyclops"] };

function ctx(over: { host: boolean; campaign?: typeof CAMPAIGN | null; copy?: boolean }): ModelCtx {
  const room = {
    role: over.host ? "host" : "guest",
    connection: "connected",
    settings: over.campaign === null ? {} : { campaign: over.campaign ?? CAMPAIGN },
    campaignCopy: over.copy ? { runId: "run-1", rev: 1, record: "{}" } : null,
    participants: [],
    seats: [],
    campaignHaves: [],
    mySeats: [],
    me: null,
  };
  return { st: { room, isHost: () => over.host, keep: null, notKept: null, bindFailed: null } } as unknown as ModelCtx;
}

describe("the campaign banner", () => {
  it("is absent in a room that plays no run", () => {
    expect(campaignBannerModel(ctx({ host: true, campaign: null }))).toBeNull();
  });

  it("names the run, its next issue and its heroes", () => {
    const banner = campaignBannerModel(ctx({ host: false }))!;
    expect(banner.name).toBe("Mutants");
    expect(banner.issue).toBe("Next: Rise");
    expect(banner.heroes).toBe("Heroes: Storm, Cyclops");
    expect(banner.heading).toBe("CAMPAIGN");
  });

  it("leaves the issue out while none is composed", () => {
    expect(
      campaignBannerModel(ctx({ host: false, campaign: { ...CAMPAIGN, issue: undefined as never } }))!.issue,
    ).toBeNull();
  });

  it("offers the log only while the room holds a copy of this run, and Stop only to the host", () => {
    const stops = (c: ModelCtx): string[] => campaignBannerModel(c)!.buttons.map((b) => b.stop);
    expect(stops(ctx({ host: false }))).toEqual([]);
    expect(stops(ctx({ host: false, copy: true }))).toEqual(["campaign-log"]);
    expect(stops(ctx({ host: true }))).toEqual(["campaign-stop"]);
    expect(stops(ctx({ host: true, copy: true }))).toEqual(["campaign-log", "campaign-stop"]);
  });

  it("tells the host, and only the host, while the log is too large to share", () => {
    setCampaignCopyTooLarge(true);
    try {
      expect(campaignBannerModel(ctx({ host: true }))!.note).toBe(
        "The campaign log is too large to share with the room.",
      );
      expect(campaignBannerModel(ctx({ host: false }))!.note).toBeNull();
    } finally {
      setCampaignCopyTooLarge(false);
    }
    expect(campaignBannerModel(ctx({ host: true }))!.note).toBeNull();
  });

  it("tells the host the played issue's result waits to be recorded, instead of naming it as next (issue #1568)", () => {
    setResultToRecord({ runId: "run-1", nodeId: "n1", result: "win" });
    try {
      expect(campaignBannerModel(ctx({ host: true }))!.issue).toBe("Won: Rise. Open the Briefing to record the win.");
      // A guest reads the room's summary, not the host's device: without the field, the room's line.
      expect(campaignBannerModel(ctx({ host: false }))!.issue).toBe("Next: Rise");
      setResultToRecord({ runId: "run-1", nodeId: "n1", result: "loss" });
      expect(campaignBannerModel(ctx({ host: true }))!.issue).toBe(
        "Lost: Rise. Open the Briefing to record the result.",
      );
      // Another run's result says nothing about this one.
      setResultToRecord({ runId: "other", nodeId: "n1", result: "win" });
      expect(campaignBannerModel(ctx({ host: true }))!.issue).toBe("Next: Rise");
    } finally {
      setResultToRecord(null);
    }
    expect(campaignBannerModel(ctx({ host: true }))!.issue).toBe("Next: Rise");
  });

  it("tells a guest from the room's summary that the played issue's result waits to be recorded (issue #1568)", () => {
    const won = ctx({ host: false, campaign: { ...CAMPAIGN, toRecord: "win" } as never });
    expect(campaignBannerModel(won)!.issue).toBe("Won: Rise. The host records the win when they open the Briefing.");
    const lost = ctx({ host: false, campaign: { ...CAMPAIGN, toRecord: "loss" } as never });
    expect(campaignBannerModel(lost)!.issue).toBe(
      "Lost: Rise. The host records the result when they open the Briefing.",
    );
    // The host goes by its own device, which a fold clears before the room's summary catches up.
    expect(campaignBannerModel(ctx({ host: true, campaign: { ...CAMPAIGN, toRecord: "win" } as never }))!.issue).toBe(
      "Next: Rise",
    );
  });

  it("shows the finished line instead of the next issue for a finished run", () => {
    const finished = ctx({ host: false, campaign: { ...CAMPAIGN, finished: true } as never });
    expect(campaignBannerModel(finished)!.issue).toBe("This run has no issue left to open.");
  });

  it("ignores a copy of another run", () => {
    const c = ctx({ host: false, copy: true });
    (c.st.room as { campaignCopy: { runId: string } }).campaignCopy.runId = "other";
    expect(campaignBannerModel(c)!.buttons).toEqual([]);
  });
});

describe("who is holding the between-scenarios step up", () => {
  const between = (step: string, away: number[], runId = "run-1") => ({
    runId,
    step,
    seats: [1, 2, 3].map((n) => ({ seatNumber: n, status: away.includes(n) ? "away" : "deciding" })),
  });
  const withBetween = (value: unknown): ModelCtx => {
    const c = ctx({ host: false });
    (c.st.room as { campaignBetween?: unknown }).campaignBetween = value;
    return c;
  };

  it("names the seats whose holder is away, on the seat rows and the banner", () => {
    const c = withBetween(between("aftermath", [2, 3]));
    expect(betweenHoldersOf(c)).toEqual([2, 3]);
    expect(seatHoldingUp(c, "h1")).toBeNull();
    expect(seatHoldingUp(c, "h2")).toBe("Holding up the between-scenarios step");
    expect(campaignBannerModel(c)!.holdingUp).toBe("Waiting on Cyclops, Seat 3 between scenarios.");
  });

  it("says nothing before the host publishes, once the steps are done, or for another run", () => {
    for (const value of [undefined, null, between("done", [2]), between("aftermath", [2], "other")]) {
      const c = withBetween(value);
      expect(betweenHoldersOf(c)).toEqual([]);
      expect(seatHoldingUp(c, "h2")).toBeNull();
      expect(campaignBannerModel(c)!.holdingUp).toBeNull();
    }
  });

  it("ignores a seat id that is not a campaign seat", () => {
    expect(seatHoldingUp(withBetween(between("aftermath", [1])), "s1")).toBeNull();
  });
});
