import { describe, expect, it, vi } from "vitest";

vi.mock("../../platform/campaign-room.js", () => ({ clearCampaignRun: () => undefined }));

describe("loadCampaignBinding", () => {
  it("loads the campaign room module once, with no picker involved", async () => {
    const { loadCampaignBinding } = await import("./lobby-campaign-binding.js");
    const first = loadCampaignBinding();
    expect(loadCampaignBinding()).toBe(first);
    expect(typeof (await first).clearCampaignRun).toBe("function");
  });
});
