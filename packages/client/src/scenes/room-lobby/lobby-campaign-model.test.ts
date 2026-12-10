import { describe, expect, it } from "vitest";
import type { ModelCtx } from "./lobby-buttons.js";
import { setCampaignCopyTooLarge } from "../../campaign/room-binding.js";
import { campaignBannerModel } from "./lobby-campaign-model.js";

const CAMPAIGN = { runId: "run-1", campaignId: "box", name: "Mutants", issue: "Rise", heroes: ["Storm", "Cyclops"] };

function ctx(over: { host: boolean; campaign?: typeof CAMPAIGN | null; copy?: boolean }): ModelCtx {
  const room = {
    role: over.host ? "host" : "guest",
    connection: "connected",
    settings: over.campaign === null ? {} : { campaign: over.campaign ?? CAMPAIGN },
    campaignCopy: over.copy ? { runId: "run-1", rev: 1, record: "{}" } : null,
  };
  return { st: { room, isHost: () => over.host } } as unknown as ModelCtx;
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
