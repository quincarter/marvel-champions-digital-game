import { describe, expect, test, vi } from "vitest";
import type { CampaignStamp } from "../campaign/campaign-stamp.js";
import type { CampaignRecord, PutOutcome } from "../engine/campaign-storage.js";
import { createLegacySeeder, type LegacySeedInput } from "./campaign-legacy-seed.js";

const stamp = (rev: number, writeId = "w"): CampaignStamp => ({ branch: "run-1", rev, writeId, ancestry: [] });
const legacy = (extra: Record<string, unknown> = {}): CampaignRecord =>
  ({ id: "run-1", revision: 3, writeId: "mine", ...extra }) as unknown as CampaignRecord;

const input = (over: Partial<LegacySeedInput> = {}): LegacySeedInput => ({
  host: true,
  runId: "run-1",
  known: [stamp(50)],
  copyRev: undefined,
  ...over,
});

function setup(record: CampaignRecord | null = legacy(), outcome: PutOutcome = { status: "ok", record: legacy() }) {
  const load = vi.fn(async () => record);
  const putIfUnchanged = vi.fn(async (_base: CampaignRecord, _next: CampaignRecord) => outcome);
  const seeder = createLegacySeeder({ load, putIfUnchanged });
  return { seeder, load, putIfUnchanged };
}

describe("createLegacySeeder", () => {
  test("only the host seeds, and only a bound run with something known", async () => {
    const { seeder, load } = setup();
    expect(await seeder.observe(input({ host: false }))).toBe("skipped");
    expect(await seeder.observe(input({ runId: null }))).toBe("skipped");
    expect(await seeder.observe(input({ known: [], copyRev: undefined }))).toBe("skipped");
    expect(load).not.toHaveBeenCalled();
  });

  test("writes the line seeded from the highest known stamp, marked seeded, against the record it read", async () => {
    const record = legacy();
    const { seeder, putIfUnchanged } = setup(record);
    expect(await seeder.observe(input({ known: [stamp(50), stamp(70)], copyRev: 60 }))).toBe("seeded");
    expect(putIfUnchanged).toHaveBeenCalledWith(record, {
      ...record,
      line: { rev: 70, writeId: "mine", seeded: true },
    });
  });

  test("the room's kept copy alone can seed, and a run with no write id gets the legacy one", async () => {
    const { seeder, putIfUnchanged } = setup(legacy({ writeId: undefined }));
    expect(await seeder.observe(input({ known: [], copyRev: 9 }))).toBe("seeded");
    expect(putIfUnchanged.mock.calls[0]![1].line).toEqual({ rev: 9, writeId: "legacy", seeded: true });
  });

  test.each([
    ["a real line", { line: { rev: 4, writeId: "x" } }],
    ["an online mark", { online: { role: "run" } }],
  ])("a run with %s is never written, and never read again", async (_name, extra) => {
    const { seeder, load, putIfUnchanged } = setup(legacy(extra));
    expect(await seeder.observe(input())).toBe("settled");
    expect(await seeder.observe(input({ known: [stamp(90)] }))).toBe("skipped");
    expect(load).toHaveBeenCalledTimes(1);
    expect(putIfUnchanged).not.toHaveBeenCalled();
  });

  test("a line the host already published says it is real without a storage read", async () => {
    const load = vi.fn(async () => legacy());
    const seeder = createLegacySeeder({
      load,
      putIfUnchanged: vi.fn(),
      peek: () => legacy({ line: { rev: 8, writeId: "x" } }),
    });
    expect(await seeder.observe(input())).toBe("skipped");
    expect(load).not.toHaveBeenCalled();
  });

  test("one write at a time per run: a second look while the first loads does nothing", async () => {
    let release: (record: CampaignRecord) => void = () => undefined;
    const load = vi.fn(() => new Promise<CampaignRecord | null>((resolve) => (release = resolve)));
    const seeder = createLegacySeeder({
      load,
      putIfUnchanged: async (): Promise<PutOutcome> => ({ status: "ok", record: legacy() }),
    });
    const first = seeder.observe(input());
    expect(await seeder.observe(input({ known: [stamp(60)] }))).toBe("skipped");
    release(legacy());
    expect(await first).toBe("seeded");
    expect(load).toHaveBeenCalledTimes(1);
  });

  test("a conflict writes nothing and the same inputs look again", async () => {
    const { seeder, load, putIfUnchanged } = setup(legacy(), { status: "conflict", current: legacy() });
    expect(await seeder.observe(input())).toBe("conflict");
    expect(await seeder.observe(input())).toBe("conflict");
    expect(load).toHaveBeenCalledTimes(2);
    expect(putIfUnchanged).toHaveBeenCalledTimes(2);
  });

  test("a gone or unreadable run is looked at again on the next change", async () => {
    const gone = setup(null);
    expect(await gone.seeder.observe(input())).toBe("failed");
    const throws = createLegacySeeder({
      load: async () => legacy(),
      putIfUnchanged: async () => {
        throw new Error("read-only");
      },
    });
    expect(await throws.observe(input())).toBe("failed");
  });

  test("once settled the same inputs do not read again, changed inputs do", async () => {
    const { seeder, load, putIfUnchanged } = setup(legacy());
    expect(await seeder.observe(input())).toBe("seeded");
    for (let i = 0; i < 5; i++) expect(await seeder.observe(input())).toBe("skipped");
    expect(load).toHaveBeenCalledTimes(1);
    expect(putIfUnchanged).toHaveBeenCalledTimes(1);
    // A guest joins with a copy of the room's that is no newer than the seed: one read, nothing written.
    const seeded = legacy({ line: { rev: 51, writeId: "mine", seeded: true } });
    const next = setup(seeded);
    expect(await next.seeder.observe(input({ known: [stamp(50)] }))).toBe("settled");
    expect(await next.seeder.observe(input({ known: [stamp(50)] }))).toBe("skipped");
    expect(next.putIfUnchanged).not.toHaveBeenCalled();
  });

  test("a line that is still only a seed is seeded again upward by a later guest, a real write ends it", async () => {
    const seeded = legacy({ line: { rev: 51, writeId: "mine", seeded: true } });
    const { seeder, putIfUnchanged } = setup(seeded);
    expect(await seeder.observe(input({ known: [stamp(50)] }))).toBe("settled");
    expect(await seeder.observe(input({ known: [stamp(50), stamp(80)] }))).toBe("seeded");
    expect(putIfUnchanged.mock.calls[0]![1].line).toEqual({ rev: 80, writeId: "mine", seeded: true });

    const written = setup(legacy({ line: { rev: 52, writeId: "later" } }));
    expect(await written.seeder.observe(input({ known: [stamp(80)] }))).toBe("settled");
    expect(written.putIfUnchanged).not.toHaveBeenCalled();
  });
});
