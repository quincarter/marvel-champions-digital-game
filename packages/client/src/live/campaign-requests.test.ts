import { describe, expect, it } from "vitest";
import { CAMPAIGN_REQUEST_TIMEOUT_MS, CampaignRequestTracker } from "./campaign-requests.js";

function setup(firstRef: (() => number) | null = () => 1) {
  const timers: { ms: number; run: () => void; live: boolean }[] = [];
  const tracker = new CampaignRequestTracker({
    ...(firstRef ? { firstRef } : {}),
    after: (ms, run) => {
      const timer = { ms, run, live: true };
      timers.push(timer);
      return () => {
        timer.live = false;
      };
    },
  });
  return { tracker, timers };
}

describe("CampaignRequestTracker", () => {
  it("starts each tracker at its own ref, so two guests' refs do not overlap by default", () => {
    const first = (tracker: CampaignRequestTracker) => {
      let got = 0;
      void tracker.start("run", (ref) => ((got = ref), true));
      return got;
    };
    const starts = new Set(Array.from({ length: 8 }, () => first(setup(null).tracker)));
    expect(starts.size).toBeGreaterThan(1);
    for (const ref of starts) {
      expect(Number.isInteger(ref)).toBe(true);
      expect(ref).toBeGreaterThan(0);
    }
  });

  it("hands out fresh integer refs and settles the one the result names", async () => {
    const { tracker } = setup();
    const refs: number[] = [];
    const a = tracker.start("run", (ref) => {
      refs.push(ref);
      return true;
    });
    const b = tracker.start("run", (ref) => {
      refs.push(ref);
      return true;
    });
    expect(refs).toEqual([1, 2]);
    expect(tracker.size).toBe(2);
    expect(tracker.result({ runId: "run", ref: 2, refused: "stale", reason: "moved on" })).toBe(true);
    await expect(b).resolves.toEqual({ ok: false, refused: "stale", reason: "moved on" });
    expect(tracker.result({ runId: "run", ref: 1 })).toBe(true);
    await expect(a).resolves.toEqual({ ok: true });
    expect(tracker.size).toBe(0);
  });

  it("ignores a result for another run, an unknown ref or a repeat", () => {
    const { tracker } = setup();
    void tracker.start("run", () => true);
    expect(tracker.result({ runId: "other", ref: 1 })).toBe(false);
    expect(tracker.result({ runId: "run", ref: 9 })).toBe(false);
    expect(tracker.result({ runId: "run", ref: 1 })).toBe(true);
    expect(tracker.result({ runId: "run", ref: 1 })).toBe(false);
  });

  it("times out an unanswered request and ignores its late result", async () => {
    const { tracker, timers } = setup();
    const outcome = tracker.start("run", () => true);
    expect(timers[0]!.ms).toBe(CAMPAIGN_REQUEST_TIMEOUT_MS);
    timers[0]!.run();
    await expect(outcome).resolves.toEqual({ ok: false, refused: "timeout" });
    expect(tracker.result({ runId: "run", ref: 1 })).toBe(false);
  });

  it("settles unsent when the send fails, and cancels the timer when a result arrives", async () => {
    const { tracker, timers } = setup();
    await expect(tracker.start("run", () => false)).resolves.toEqual({ ok: false, refused: "unsent" });
    expect(timers[0]!.live).toBe(false);
    const answered = tracker.start("run", () => true);
    tracker.result({ runId: "run", ref: 2 });
    await answered;
    expect(timers[1]!.live).toBe(false);
  });

  it("a refusal by the room settles only the request whose ref it echoes", async () => {
    const { tracker, timers } = setup();
    expect(tracker.refuse(1, "campaign")).toBe(false);
    const a = tracker.start("run", () => true);
    const b = tracker.start("run", () => true);
    expect(tracker.refuse(9, "rate-limited")).toBe(false);
    expect(tracker.refuse(2, "rate-limited")).toBe(true);
    await expect(b).resolves.toEqual({ ok: false, refused: "rate-limited" });
    expect(timers[1]!.live).toBe(false);
    expect(tracker.size).toBe(1);
    tracker.result({ runId: "run", ref: 1 });
    await expect(a).resolves.toEqual({ ok: true });
  });

  it("settleAll ends every wait with the refusal at once, without waiting out the timeout", async () => {
    const { tracker, timers } = setup();
    const a = tracker.start("run", () => true);
    const b = tracker.start("run", () => true);
    tracker.settleAll("stale");
    await expect(a).resolves.toEqual({ ok: false, refused: "stale" });
    await expect(b).resolves.toEqual({ ok: false, refused: "stale" });
    expect(tracker.size).toBe(0);
    expect(timers.every((timer) => !timer.live)).toBe(true);
  });

  it("clear ends every wait as dropped", async () => {
    const { tracker } = setup();
    const a = tracker.start("run", () => true);
    tracker.clear();
    await expect(a).resolves.toEqual({ ok: false, refused: "dropped" });
    expect(tracker.size).toBe(0);
  });
});
