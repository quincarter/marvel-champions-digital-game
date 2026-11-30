import { describe, expect, it, vi } from "vitest";
import { runTransaction, step, type TransactionPlan } from "./transaction.js";

const make = (name: string, log: string[], over: { apply?: () => Promise<string>; compensate?: () => void } = {}) =>
  step<string>({
    name,
    apply: over.apply ?? (async () => (log.push(`apply ${name}`), name)),
    compensate: over.compensate ?? ((applied) => void log.push(`undo ${name} (${applied})`)),
  });

const plan = (log: string[], over: Partial<TransactionPlan> = {}): TransactionPlan => ({
  steps: [make("a", log), make("b", log)],
  proceed: async () => true,
  ...over,
});

describe("runTransaction", () => {
  it("commits when every step is applied and the hand-over is accepted, with no compensation", async () => {
    const log: string[] = [];
    expect(await runTransaction(plan(log))).toEqual({ status: "committed" });
    expect(log).toEqual(["apply a", "apply b"]);
  });

  it("writes nothing when the preflight says no (a stale record, a second press, an already-dead caller)", async () => {
    const log: string[] = [];
    const proceed = vi.fn(async () => true);
    expect(await runTransaction(plan(log, { preflight: () => false, proceed }))).toEqual({ status: "skipped" });
    expect(log).toEqual([]);
    expect(proceed).not.toHaveBeenCalled();
  });

  it("compensates every applied step in reverse when the hand-over is refused", async () => {
    const log: string[] = [];
    expect(await runTransaction(plan(log, { proceed: async () => false }))).toEqual({
      status: "refused",
      compensationErrors: [],
    });
    expect(log).toEqual(["apply a", "apply b", "undo b (b)", "undo a (a)"]);
  });

  it("a hand-over that throws is a refusal", async () => {
    const log: string[] = [];
    const result = await runTransaction(
      plan(log, {
        proceed: async () => {
          throw new Error("chunk");
        },
      }),
    );
    expect(result.status).toBe("refused");
    expect(log).toContain("undo a (a)");
  });

  it("a partial write failure: the step that threw is not compensated, the earlier ones are, in reverse", async () => {
    const log: string[] = [];
    const error = new Error("disk full");
    const result = await runTransaction(
      plan(log, {
        steps: [make("a", log), make("b", log), make("c", log, { apply: () => Promise.reject(error) })],
      }),
    );
    expect(result).toEqual({ status: "failed", error, failedStep: "c", compensationErrors: [] });
    expect(log).toEqual(["apply a", "apply b", "undo b (b)", "undo a (a)"]);
  });

  it("a compensation that fails is reported and the rest still run", async () => {
    const log: string[] = [];
    const boom = new Error("cannot undo");
    const result = await runTransaction(
      plan(log, {
        steps: [
          make("a", log),
          make("b", log, {
            compensate: () => {
              throw boom;
            },
          }),
        ],
        proceed: async () => false,
      }),
    );
    expect(result).toEqual({ status: "refused", compensationErrors: [{ step: "b", error: boom }] });
    expect(log).toContain("undo a (a)");
  });

  it("the writes run to the end whatever the visit does; a visit that ended after them keeps them by default", async () => {
    const log: string[] = [];
    let open = true;
    const proceed = vi.fn(async () => true);
    const result = await runTransaction(
      plan(log, {
        visit: () => open,
        steps: [make("a", log, { apply: async () => ((open = false), "a") }), make("b", log)],
        proceed,
      }),
    );
    expect(result).toEqual({ status: "cancelled", compensated: false, compensationErrors: [] });
    expect(log).toEqual(["apply b"]);
    expect(proceed).not.toHaveBeenCalled();
  });

  it("a visit that ended can ask for the writes to be compensated", async () => {
    const log: string[] = [];
    const result = await runTransaction(plan(log, { visit: () => false, whenLeft: "compensate" }));
    expect(result).toEqual({ status: "cancelled", compensated: true, compensationErrors: [] });
    expect(log).toEqual(["apply a", "apply b", "undo b (b)", "undo a (a)"]);
  });

  it("a hand-over refused after the visit ended still compensates the writes", async () => {
    const log: string[] = [];
    let open = true;
    const result = await runTransaction(
      plan(log, {
        visit: () => open,
        proceed: async () => ((open = false), false),
      }),
    );
    expect(result.status).toBe("refused");
    expect(log).toContain("undo a (a)");
  });

  it("a preflight that rejects is a failed outcome (step preflight) with nothing applied and no unhandled rejection", async () => {
    const log: string[] = [];
    const error = new Error("storage unavailable");
    const proceed = vi.fn(async () => true);
    const result = await runTransaction(plan(log, { preflight: () => Promise.reject(error), proceed }));
    expect(result).toEqual({ status: "failed", error, failedStep: "preflight", compensationErrors: [] });
    expect(log).toEqual([]);
    expect(proceed).not.toHaveBeenCalled();
  });

  it("a preflight that throws synchronously is the same failed outcome", async () => {
    const log: string[] = [];
    const result = await runTransaction(
      plan(log, {
        preflight: () => {
          throw new Error("boom");
        },
      }),
    );
    expect(result).toMatchObject({ status: "failed", failedStep: "preflight" });
  });

  it("a preflight that went stale before the first write is caught by the step's own check at the storage boundary", async () => {
    const log: string[] = [];
    const stale = new Error("record changed since the preflight");
    const result = await runTransaction(
      plan(log, {
        preflight: () => true,
        steps: [make("a", log, { apply: () => Promise.reject(stale) })],
      }),
    );
    expect(result).toEqual({ status: "failed", error: stale, failedStep: "a", compensationErrors: [] });
    expect(log).toEqual([]);
  });
});
