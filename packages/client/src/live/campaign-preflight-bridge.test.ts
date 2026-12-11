import { describe, expect, it, vi } from "vitest";
import { CampaignPreflightBridge } from "./campaign-preflight-bridge.js";
import type { RoomState } from "./room-state.js";

const campaignState = { settings: { campaign: { runId: "run1" } } } as unknown as RoomState;
const plainState = { settings: {} } as unknown as RoomState;

function setup() {
  const posted: { id: number; state: RoomState }[] = [];
  const timers: { run: () => void; cleared: boolean }[] = [];
  const bridge = new CampaignPreflightBridge(
    (request) => posted.push(request),
    {
      setTimer: (run) => {
        const entry = { run, cleared: false };
        timers.push(entry);
        return entry;
      },
      clearTimer: (handle) => {
        (handle as { cleared: boolean }).cleared = true;
      },
    },
    5000,
  );
  return { bridge, posted, timers };
}

describe("the campaign preflight bridge", () => {
  it("answers null for a room that is not bound to a campaign run, without asking main", async () => {
    const { bridge, posted } = setup();
    await expect(bridge.request(plainState)).resolves.toBeNull();
    expect(posted).toEqual([]);
  });

  it("posts a request with an id and resolves with main's answer for that id", async () => {
    const { bridge, posted, timers } = setup();
    const first = bridge.request(campaignState);
    const second = bridge.request(campaignState);
    expect(posted.map((p) => p.id)).toEqual([1, 2]);
    bridge.answer(2, { ok: false, reason: "diverged" });
    bridge.answer(1, null);
    await expect(second).resolves.toEqual({ ok: false, reason: "diverged" });
    await expect(first).resolves.toBeNull();
    expect(timers.every((t) => t.cleared)).toBe(true);
  });

  it("rejects when no answer comes in time, and ignores a late one", async () => {
    const { bridge, timers } = setup();
    const pending = bridge.request(campaignState);
    const failed = vi.fn();
    pending.catch(failed);
    timers[0]!.run();
    await expect(pending).rejects.toThrow("timed out");
    expect(() => bridge.answer(1, null)).not.toThrow();
  });
});
