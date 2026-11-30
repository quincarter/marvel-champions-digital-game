import { describe, expect, it, vi } from "vitest";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { archiveRunOf, type ArchivingService } from "./archive-run.js";

const record = { id: "run-1", status: "abandoned" } as unknown as CampaignRecord;

function service(overrides: Partial<ArchivingService> = {}): ArchivingService & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    abandon: async (id) => {
      calls.push(`abandon ${id}`);
      return { gamesRetired: true };
    },
    load: async (id) => {
      calls.push(`load ${id}`);
      return record;
    },
    retireAbandonedGames: async () => {
      calls.push("retire");
      return true;
    },
    ...overrides,
  };
}

describe("archiveRunOf", () => {
  it("is just the abandon when every game was retired", async () => {
    const s = service();
    await archiveRunOf(s, "run-1");
    expect(s.calls).toEqual(["abandon run-1"]);
  });

  it("retries the idempotent retire once when some game was not retired", async () => {
    const s = service({
      abandon: async () => ({ gamesRetired: false }),
    });
    await archiveRunOf(s, "run-1");
    expect(s.calls).toEqual(["load run-1", "retire"]);
  });

  it("does not fail the archive when the retry still fails: the run is abandoned, a stray game is never an active run", async () => {
    const s = service({
      abandon: async () => ({ gamesRetired: false }),
      retireAbandonedGames: async () => {
        throw new Error("storage");
      },
    });
    await expect(archiveRunOf(s, "run-1")).resolves.toBeUndefined();
  });

  it("fails only when the status write itself fails, and then retires nothing", async () => {
    const retire = vi.fn();
    const s = service({
      abandon: async () => {
        throw new Error("storage");
      },
      retireAbandonedGames: retire,
    });
    await expect(archiveRunOf(s, "run-1")).rejects.toThrow("storage");
    expect(retire).not.toHaveBeenCalled();
  });
});
