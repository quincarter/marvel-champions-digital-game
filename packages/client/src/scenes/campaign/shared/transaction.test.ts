import { describe, expect, it, vi } from "vitest";
import { runTransaction } from "./transaction.js";

const steps = (over: Partial<Parameters<typeof runTransaction<string>>[0]> = {}) => ({
  apply: vi.fn(async () => "saved"),
  proceed: vi.fn(async () => true),
  rollback: vi.fn(),
  alive: () => true,
  ...over,
});

describe("runTransaction", () => {
  it("commits when the change is saved and the hand-over is accepted, with no rollback", async () => {
    const s = steps();
    expect(await runTransaction(s)).toEqual({ status: "committed", value: "saved" });
    expect(s.rollback).not.toHaveBeenCalled();
  });

  it("rolls back from what was saved when the hand-over is refused", async () => {
    const s = steps({ proceed: vi.fn(async () => false) });
    expect(await runTransaction(s)).toEqual({ status: "refused", value: "saved" });
    expect(s.rollback).toHaveBeenCalledWith("saved");
  });

  it("treats a hand-over that throws as refused, and reports a rollback that fails", async () => {
    const boom = new Error("rollback failed");
    const s = steps({
      proceed: vi.fn(async () => {
        throw new Error("chunk");
      }),
      rollback: vi.fn(async () => {
        throw boom;
      }),
    });
    expect(await runTransaction(s)).toEqual({ status: "refused", value: "saved", rollbackError: boom });
  });

  it("changes nothing when the save itself fails: no hand-over, no rollback", async () => {
    const error = new Error("disk full");
    const s = steps({ apply: vi.fn(async () => Promise.reject(error)) });
    expect(await runTransaction(s)).toEqual({ status: "failed", error });
    expect(s.proceed).not.toHaveBeenCalled();
    expect(s.rollback).not.toHaveBeenCalled();
  });

  it("does nothing more once the visit ended, before the hand-over and before a rollback", async () => {
    let alive = true;
    const first = steps({ alive: () => alive, apply: vi.fn(async () => ((alive = false), "saved")) });
    expect((await runTransaction(first)).status).toBe("cancelled");
    expect(first.proceed).not.toHaveBeenCalled();
    alive = true;
    const second = steps({
      alive: () => alive,
      proceed: vi.fn(async () => ((alive = false), false)),
    });
    expect((await runTransaction(second)).status).toBe("cancelled");
    expect(second.rollback).not.toHaveBeenCalled();
  });
});
