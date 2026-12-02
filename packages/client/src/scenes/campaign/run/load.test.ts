import { describe, expect, test } from "vitest";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import type { LoadOutcome } from "../shared/campaign-screen-host.js";
import type { UnfoldedRouteGuard } from "../unfolded-game-route.js";
import { loadRun, type RunLoadDeps } from "./load.js";

/** The host's visit-scope contract, in miniature: latest request of a key wins, and a replaced visit loads nothing and navigates nowhere. */
function host() {
  let visit = { open: true };
  const requests = new Map<string, AbortController>();
  const scope = () => {
    const mine = visit;
    return {
      signal: new AbortController().signal,
      load: async <T>(key: string, run: (signal: AbortSignal) => Promise<T>): Promise<LoadOutcome<T>> => {
        if (!mine.open) return { status: "stale" };
        requests.get(key)?.abort();
        const control = new AbortController();
        requests.set(key, control);
        try {
          const value = await run(control.signal);
          return mine.open && !control.signal.aborted ? { status: "ok", value } : { status: "stale" };
        } catch (error) {
          return mine.open && !control.signal.aborted ? { status: "error", error } : { status: "stale" };
        }
      },
      navigate: async (go: () => boolean | void | Promise<boolean | void>) => {
        if (!mine.open) return false;
        return (await go()) !== false;
      },
    };
  };
  return {
    scope,
    reopen: () => {
      visit.open = false;
      for (const control of requests.values()) control.abort();
      visit = { open: true };
    },
  };
}

const record = (id: string): CampaignRecord => ({ id, campaignId: "trors" }) as unknown as CampaignRecord;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe("the Run load", () => {
  test("two overlapping loads: the older one is stale, never resumes a game and never navigates", async () => {
    const h = host();
    const scope = h.scope();
    const resumed: string[] = [];
    const navigated: string[] = [];
    const gates = [deferred<void>(), deferred<void>()];
    let call = 0;
    const deps = (runId: string): RunLoadDeps<string> => ({
      runId,
      load: async (id) => record(id),
      resume: async (rec, guard: UnfoldedRouteGuard) => {
        const mine = call++;
        await gates[mine]!.promise; // listSaves / resume are still pending
        if (guard.signal?.aborted || !guard.alive()) return { kind: "routed" } as const; // a superseded request's queued resume does nothing (as SessionStore.resume does)
        resumed.push(rec.id);
        await guard.navigate(() => {
          navigated.push(rec.id);
        });
        return { kind: "routed" } as const;
      },
      build: () => "model",
      open: () => true,
    });
    const older = loadRun(scope, deps("old"));
    await Promise.resolve();
    const newer = loadRun(scope, deps("new"));
    gates[0]!.resolve();
    gates[1]!.resolve();
    expect((await older).status).toBe("stale");
    expect((await newer).status).toBe("ok");
    expect(resumed, "only the latest request resumes").toEqual(["new"]);
    expect(navigated).toEqual(["new"]);
  });

  test("Back and a reopened visit while the resume is pending: the old read resumes nothing and navigates the new visit nowhere", async () => {
    const h = host();
    const scope = h.scope();
    const gate = deferred<void>();
    const resumed: string[] = [];
    const navigated: string[] = [];
    const running = loadRun(scope, {
      runId: "r",
      load: async (id) => record(id),
      resume: async (rec, guard) => {
        await gate.promise;
        if (!guard.alive()) return { kind: "routed" } as const;
        resumed.push(rec.id);
        await guard.navigate(() => {
          navigated.push(rec.id);
        });
        return { kind: "routed" } as const;
      },
      build: () => "model",
      open: () => true,
    });
    await Promise.resolve();
    h.reopen();
    gate.resolve();
    expect((await running).status).toBe("stale");
    expect(resumed).toEqual([]);
    expect(navigated).toEqual([]);
  });

  test("a run that is gone reads as null, and one with nothing to resume builds its model", async () => {
    const scope = host().scope();
    const base = {
      runId: "r",
      resume: async () => ({ kind: "none" }) as const,
      build: () => "model",
      open: () => true,
    };
    expect(await loadRun(scope, { ...base, load: async () => null })).toEqual({ status: "ok", value: null });
    const built = await loadRun(scope, { ...base, load: async (id) => record(id) });
    expect(
      built.status === "ok" &&
        built.value !== null &&
        built.value !== "routed" &&
        built.value !== "refused" &&
        built.value.model,
    ).toBe("model");
  });

  test("two overlapping loads in the SAME visit: the first resume is queued and then superseded, and its request signal is aborted so it never resumes", async () => {
    const scope = host().scope();
    const seen: { id: string; aborted: () => boolean }[] = [];
    const gate = deferred<void>();
    const deps = (runId: string): RunLoadDeps<string> => ({
      runId,
      load: async (id) => record(id),
      resume: async (rec, guard) => {
        seen.push({ id: rec.id, aborted: () => guard.signal?.aborted === true });
        await gate.promise;
        return { kind: "none" } as const;
      },
      build: () => "model",
      open: () => true,
    });
    const first = loadRun(scope, deps("first"));
    await Promise.resolve();
    await Promise.resolve();
    const second = loadRun(scope, deps("second"));
    await Promise.resolve();
    await Promise.resolve();
    const [a, b] = seen;
    expect(a?.id).toBe("first");
    expect(a?.aborted(), "the superseded request's own signal is aborted (the visit's is not)").toBe(true);
    expect(b?.aborted()).toBe(false);
    gate.resolve();
    expect((await first).status).toBe("stale");
    expect((await second).status).toBe("ok");
  });

  test("a refused Aftermath hand-over reads as refused (never the mission), and a retry asks the hand-over again for the same game", async () => {
    const scope = host().scope();
    let asks = 0;
    const deps: RunLoadDeps<string> = {
      runId: "r",
      load: async (id) => record(id),
      resume: async () =>
        ++asks === 1 ? ({ kind: "refused", gameId: "g", error: "no" } as const) : ({ kind: "routed" } as const),
      build: () => "model",
      open: () => true,
    };
    const first = await loadRun(scope, deps);
    expect(
      first.status === "ok" && first.value,
      "refused: no model is built, so the finished mission is not offered",
    ).toBe("refused");
    const retry = await loadRun(scope, deps);
    expect(retry.status === "ok" && retry.value, "the retry re-asks the hand-over and is routed").toBe("routed");
    expect(asks).toBe(2);
  });
});
