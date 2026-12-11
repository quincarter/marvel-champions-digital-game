import { describe, expect, it, vi } from "vitest";
import { answerCampaignPreflight, recordPreflight } from "./campaign-preflight-answer.js";
import type { CampaignHandover, HandoverCheck } from "./campaign-handover.js";
import type { RoomState } from "./room-state.js";

const state = {} as unknown as RoomState;
const OK = { ok: true, source: "room", stamp: {} } as unknown as HandoverCheck;
const idle: CampaignHandover = { status: "idle" };

describe("answering a campaign preflight request", () => {
  it("answers with the request's own id", async () => {
    const post = vi.fn();
    await answerCampaignPreflight({ id: 7, state }, async () => OK, post);
    expect(post).toHaveBeenCalledWith({ kind: "room-campaign-preflight-result", id: 7, check: OK });
    await answerCampaignPreflight({ id: 8, state }, async () => null, post);
    expect(post).toHaveBeenLastCalledWith({ kind: "room-campaign-preflight-result", id: 8, check: null });
  });

  it("sends no answer when the check throws", async () => {
    const post = vi.fn();
    await answerCampaignPreflight({ id: 1, state }, async () => Promise.reject(new Error("idb")), post);
    expect(post).not.toHaveBeenCalled();
  });
});

describe("recording a preflight as the hand-over status", () => {
  it("records a refusal only on ok:false", () => {
    const set = vi.fn();
    recordPreflight({ ok: false, reason: "diverged" }, "run1", idle, set);
    expect(set).toHaveBeenCalledWith({ status: "refused", runId: "run1", reason: "diverged" });
    set.mockClear();
    recordPreflight(OK, "run1", idle, set);
    recordPreflight(null, "run1", idle, set);
    recordPreflight({ ok: false, reason: "diverged" }, undefined, idle, set);
    expect(set).not.toHaveBeenCalled();
  });

  it("clears that run's refusal when a later preflight passes, and leaves other statuses alone", () => {
    const set = vi.fn();
    const refused: CampaignHandover = { status: "refused", runId: "run1", reason: "diverged" };
    recordPreflight(OK, "run1", refused, set);
    expect(set).toHaveBeenCalledWith({ status: "idle" });
    set.mockClear();
    recordPreflight(OK, "run2", refused, set);
    recordPreflight(OK, "run1", { status: "promoting", runId: "run1" }, set);
    expect(set).not.toHaveBeenCalled();
  });
});
