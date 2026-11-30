import { describe, expect, it, vi } from "vitest";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { readRun } from "./read-run.js";

const record = { id: "r", attempt: { nodeId: "n1" } } as unknown as CampaignRecord;

describe("readRun", () => {
  it("reads the run and offers it to the unfolded-game route with the request's own signal", async () => {
    const route = vi.fn().mockResolvedValue(false);
    const control = new AbortController();
    const read = await readRun({ load: async () => record, route }, "r", control.signal);
    expect(read).toEqual({ kind: "record", record });
    expect(route).toHaveBeenCalledWith(record, control.signal);
  });

  it("does not offer the route (so no resume) once the request was superseded while the run was being read", async () => {
    const route = vi.fn().mockResolvedValue(false);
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
          return false;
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
