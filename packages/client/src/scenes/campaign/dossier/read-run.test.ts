import { describe, expect, it, vi } from "vitest";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { readRun } from "./read-run.js";

const record = { id: "r", attempt: { nodeId: "n1" } } as unknown as CampaignRecord;

describe("readRun", () => {
  it("says a refused hand-over to Aftermath, never offers the record, and a retry re-asks the route", async () => {
    const route = vi.fn().mockResolvedValueOnce({ kind: "refused" }).mockResolvedValueOnce({ kind: "routed" });
    const deps = { load: async () => record, route };
    const first = await readRun(deps, "r", new AbortController().signal);
    expect(first.kind).toBe("refused");
    // Try again: a fresh request reads again and only re-asks the hand-over.
    const again = await readRun(deps, "r", new AbortController().signal);
    expect(again.kind).toBe("routed");
    expect(route).toHaveBeenCalledTimes(2);
  });

  it("reads the run and offers it to the unfolded-game route with the request's own signal", async () => {
    const route = vi.fn().mockResolvedValue({ kind: "none" });
    const control = new AbortController();
    const read = await readRun({ load: async () => record, route }, "r", control.signal);
    expect(read).toEqual({ kind: "record", record });
    expect(route).toHaveBeenCalledWith(record, control.signal);
  });

  it("does not offer the route (so no resume) once the request was superseded while the run was being read", async () => {
    const route = vi.fn().mockResolvedValue({ kind: "none" });
    const control = new AbortController();
    const read = await readRun(
      {
        load: async () => {
          control.abort();
          return record;
        },
        route,
      },
      "r",
      control.signal,
    );
    expect(read.kind).toBe("routed");
    expect(route).not.toHaveBeenCalled();
  });

  it("draws nothing for a request superseded while the route ran", async () => {
    const control = new AbortController();
    const read = await readRun(
      {
        load: async () => record,
        route: async () => {
          control.abort();
          return { kind: "none" } as const;
        },
      },
      "r",
      control.signal,
    );
    expect(read.kind).toBe("routed");
  });

  it("says a missing run is missing", async () => {
    const read = await readRun({ load: async () => null, route: vi.fn() }, "r", new AbortController().signal);
    expect(read.kind).toBe("notFound");
  });
});
