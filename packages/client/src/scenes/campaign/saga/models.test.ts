import { describe, expect, it, vi } from "vitest";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import type { SagaVolumeRow } from "../../../view/campaign-saga-model.js";
vi.mock("../../unlock-confirm.js", () => ({ unlockCostOf: () => 0 }));
vi.mock("../../../ui/campaign-chrome.js", () => ({ campaignCoverPicture: () => null, villainPicture: () => null }));

import { featuredModelOf } from "./models.js";

const leases = { image: () => ({ src: null }) } as unknown as PictureLeases;

const live = {
  volume: { number: 1, campaignId: "trors", name: "The Rise of Red Skull", boxCode: "MC10" },
  status: "live",
  hasDefinition: true,
  unlocked: true,
  runId: "run-1",
  canResume: true,
  issueNumber: 3,
  totalIssues: 5,
  pips: ["done", "done", "current", "empty", "empty"],
  rosterNames: ["Hawkeye"],
  wonStandard: false,
  wonExpert: false,
  wonAdjustedOnly: false,
  adjustedWinKeepsNextSealed: false,
  previousWonAdjustedOnly: false,
  lost: null,
  packNote: null,
  lockReason: null,
  incompatibleReason: null,
} as unknown as SagaVolumeRow;

describe("featuredModelOf", () => {
  it("has the run's buttons on for a live run", () => {
    const model = featuredModelOf(live, false, null, leases);
    expect(model.cta.enabled).toBe(true);
    expect(model.alts.length).toBeGreaterThan(0);
    expect(model.alts.every((alt) => alt.enabled)).toBe(true);
  });

  it("turns every control of the run off while the shelf is being reconciled after an archive (a stale active run is not actionable)", () => {
    const model = featuredModelOf(live, false, null, leases, true);
    expect(model.cta.enabled).toBe(false);
    expect(model.alts.length).toBeGreaterThan(0);
    expect(model.alts.every((alt) => !alt.enabled)).toBe(true);
  });
});
