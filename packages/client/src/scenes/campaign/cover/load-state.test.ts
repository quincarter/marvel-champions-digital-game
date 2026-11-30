import { describe, expect, it } from "vitest";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { coverLoadStateOf } from "./load-state.js";

const record = { id: "run-1" } as unknown as CampaignRecord;

describe("coverLoadStateOf", () => {
  it("is the fresh-volume page only when no run was asked for", () => {
    expect(coverLoadStateOf(null, null, false)).toBe("ready");
  });

  it("is a missing save, never a fresh campaign, when a run was asked for and has no save", () => {
    expect(coverLoadStateOf("run-1", null, false)).toBe("missing");
  });

  it("is ready for a run that loaded, and an error for a read that threw", () => {
    expect(coverLoadStateOf("run-1", record, false)).toBe("ready");
    expect(coverLoadStateOf("run-1", null, true)).toBe("error");
    expect(coverLoadStateOf(null, null, true)).toBe("error");
  });

  it("is finished when the recovered game's results hand-over was refused, never ready (the mission it played is not offered), and ready again once a retry is accepted", () => {
    expect(coverLoadStateOf("run-1", record, false, true)).toBe("finished");
    // Try again re-runs the route: this time nothing is refused.
    expect(coverLoadStateOf("run-1", record, false, false)).toBe("ready");
  });

  it("still says a read that threw is an error, even with a refused hand-over", () => {
    expect(coverLoadStateOf("run-1", null, true, true)).toBe("error");
  });
});
