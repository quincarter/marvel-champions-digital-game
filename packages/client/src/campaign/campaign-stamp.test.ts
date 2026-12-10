import { describe, expect, it } from "vitest";
import {
  MAX_STAMP_ANCESTRY,
  legacyLineSeed,
  type CampaignStamp,
  type OnlineMark,
  type StampSource,
  compareStamps,
  newestHolder,
  promotionOf,
  stampOf,
} from "./campaign-stamp";

const st = (branch: string, rev: number, writeId = `${branch}-${rev}`, ancestry: CampaignStamp["ancestry"] = []) => ({
  branch,
  rev,
  writeId,
  ancestry,
});
const rec = (revision: number, online?: OnlineMark, id = "run"): StampSource => ({
  id,
  revision,
  writeId: `w${revision}`,
  ...(online ? { online } : {}),
});
/** A promoted run on `branch` after `writes` writes (the promotion write sets `line` to the parent's, each write advances it). */
const ran = (parent: CampaignStamp, branch: string, writes: number, local = 50): StampSource => ({
  ...rec(local, promotionOf(rec(3, copyOf(parent)), branch)),
  line:
    writes === 0 ? { rev: parent.rev, writeId: parent.writeId } : { rev: parent.rev + writes, writeId: `lw${writes}` },
});
const copyOf = (stamp: CampaignStamp, seatNumber?: number): OnlineMark => ({
  role: "copy",
  stamp,
  runId: "run",
  receivedAt: 1,
  ...(seatNumber === undefined ? {} : { seatNumber }),
});

describe("stampOf", () => {
  it("derives a run with no line yet from its own token, with a fixed write id when it never had one", () => {
    expect(stampOf(rec(7))).toEqual({ branch: "run", rev: 7, writeId: "w7", ancestry: [] });
    expect(stampOf({ id: "run", revision: 0, writeId: "" })).toEqual({
      branch: "run",
      rev: 0,
      writeId: "legacy",
      ancestry: [],
    });
  });

  it("reads a run's stamp from its portable line, not from the local token", () => {
    const line = { rev: 9, writeId: "lw" };
    expect(stampOf({ ...rec(2), line })).toEqual({ branch: "run", rev: 9, writeId: "lw", ancestry: [] });
    expect(stampOf({ ...rec(500), line })).toEqual(stampOf({ ...rec(3), line }));
  });

  it("reads a mark from before the portable line by counting local writes", () => {
    const parent = st("run", 4, "x");
    const old: StampSource = rec(13, { ...promotionOf(rec(3, copyOf(parent)), "b1"), startLocal: 10 });
    expect(stampOf(old)).toEqual({ branch: "b1", rev: 7, writeId: "w13", ancestry: [{ branch: "run", atRev: 4 }] });
  });

  it("returns a copy's stored stamp, not the local token", () => {
    const s = st("run", 4, "x");
    expect(stampOf(rec(99, copyOf(s)))).toEqual(s);
  });

  it("keeps the parent's stamp after a promotion with no writes", () => {
    const parent = st("run", 4, "x");
    expect(stampOf(ran(parent, "b1", 0))).toEqual(parent);
    expect(stampOf(ran(parent, "b1", 0, 7))).toEqual(parent);
  });

  it("continues the counter after writes and records the parent line", () => {
    const parent = st("run", 4, "x");
    const stamp = stampOf(ran(parent, "b1", 3));
    expect(stamp).toEqual({ branch: "b1", rev: 7, writeId: "lw3", ancestry: [{ branch: "run", atRev: 4 }] });
    // Whatever the device's local revision is.
    expect(stampOf(ran(parent, "b1", 3, 999))).toEqual(stamp);
  });

  it("chains several resumes newest first", () => {
    const first = stampOf(ran(st("run", 4), "b1", 2));
    const second = stampOf(ran(first, "b2", 5));
    expect(second.branch).toBe("b2");
    expect(second.rev).toBe(first.rev + 5);
    expect(second.ancestry).toEqual([
      { branch: "b1", atRev: first.rev },
      { branch: "run", atRev: 4 },
    ]);
  });

  it("caps the ancestry at 32 entries, dropping the oldest", () => {
    const ancestry = Array.from({ length: MAX_STAMP_ANCESTRY }, (_, i) => ({ branch: `a${i}`, atRev: i }));
    const stamp = stampOf(ran(st("p", 9, "x", ancestry), "b", 1));
    expect(stamp.ancestry).toHaveLength(MAX_STAMP_ANCESTRY);
    expect(stamp.ancestry[0]).toEqual({ branch: "p", atRev: 9 });
    expect(stamp.ancestry.at(-1)).toEqual({ branch: "a30", atRev: 30 });
  });
});

describe("compareStamps", () => {
  const root = st("run", 5);
  const child = st("b1", 8, "c8", [{ branch: "run", atRev: 5 }]);
  const grandchild = st("b2", 10, "g10", [
    { branch: "b1", atRev: 8 },
    { branch: "run", atRev: 5 },
  ]);
  const cases: [string, CampaignStamp, CampaignStamp, string][] = [
    ["equal", root, st("run", 5), "equal"],
    ["same branch ahead", st("run", 6), root, "ahead"],
    ["same branch behind", st("run", 4), root, "behind"],
    ["same rev, other write", st("run", 5, "other"), root, "diverged"],
    ["descendant is ahead", child, root, "ahead"],
    ["ancestor is behind", root, child, "behind"],
    ["two resumes deep", grandchild, root, "ahead"],
    ["two resumes deep, reverse", root, grandchild, "behind"],
    ["sibling lines", child, st("b3", 8, "d8", [{ branch: "run", atRev: 5 }]), "diverged"],
    ["grew from before the ancestor's rev", st("b1", 8, "c8", [{ branch: "run", atRev: 3 }]), root, "diverged"],
    ["unrelated runs", st("x", 1), st("y", 1), "diverged"],
  ];
  it.each(cases)("%s", (_name, a, b, want) => {
    expect(compareStamps(a, b)).toBe(want);
  });

  it("treats a cut ancestry as diverged against a line it cannot see", () => {
    const ancestry = Array.from({ length: MAX_STAMP_ANCESTRY }, (_, i) => ({ branch: `a${i}`, atRev: 1 }));
    const long = stampOf(ran(st("p", 9, "x", ancestry), "b", 1));
    expect(compareStamps(long, st("a31", 1))).toBe("diverged");
    expect(compareStamps(long, st("a30", 1))).toBe("ahead");
  });
});

describe("newestHolder", () => {
  const root = st("run", 5);
  const child = st("b1", 8, "c8", [{ branch: "run", atRev: 5 }]);
  const sibling = st("b3", 6, "d6", [{ branch: "run", atRev: 5 }]);

  it("reports nothing when nobody holds a copy", () => {
    expect(newestHolder([{ id: "a", stamp: null }])).toEqual({
      newest: null,
      newestIds: [],
      behind: [],
      diverged: [],
      none: ["a"],
    });
  });

  it("splits holders into newest, behind and none", () => {
    const r = newestHolder([
      { id: "a", stamp: root },
      { id: "b", stamp: child },
      { id: "c", stamp: null },
      { id: "d", stamp: child },
    ]);
    expect(r).toEqual({ newest: child, newestIds: ["b", "d"], behind: ["a"], diverged: [], none: ["c"] });
  });

  it("reports a fork: the higher rev is newest, the other line diverged", () => {
    const r = newestHolder([
      { id: "a", stamp: sibling },
      { id: "b", stamp: child },
      { id: "c", stamp: root },
    ]);
    expect(r.newest).toEqual(child);
    expect(r.newestIds).toEqual(["b"]);
    expect(r.diverged).toEqual(["a"]);
    expect(r.behind).toEqual(["c"]);
  });

  it("treats legacy runs as holders on their own branch", () => {
    const r = newestHolder([
      { id: "a", stamp: stampOf(rec(3)) },
      { id: "b", stamp: stampOf(rec(5)) },
    ]);
    expect(r.newestIds).toEqual(["b"]);
    expect(r.behind).toEqual(["a"]);
  });
});

describe("promotionOf", () => {
  it("builds a run mark from the copy's stamp and keeps its seat", () => {
    const s = st("run", 4);
    expect(promotionOf(rec(2, copyOf(s, 2)), "nb")).toEqual({
      role: "run",
      branch: "nb",
      parent: s,
      seatNumber: 2,
    });
  });

  it("generates a fresh branch id when none is given", () => {
    const a = promotionOf(rec(2, copyOf(st("run", 4))));
    const b = promotionOf(rec(2, copyOf(st("run", 4))));
    expect(a.branch).not.toBe(b.branch);
    expect(a.branch).not.toBe("run");
  });

  it("promotes a legacy run's own stamp", () => {
    expect(promotionOf(rec(6), "nb").parent).toEqual({ branch: "run", rev: 6, writeId: "w6", ancestry: [] });
  });
});

describe("legacyLineSeed", () => {
  const legacy = { id: "r", revision: 3, writeId: "wb3" };
  const held = (rev: number, writeId = `w${rev}`, branch = "r"): CampaignStamp => ({
    branch,
    rev,
    writeId,
    ancestry: [],
  });

  it("seeds from the highest same-branch stamp that is ahead of the run's local revision", () => {
    expect(legacyLineSeed(legacy, [held(50), held(4)])).toBe(50);
    expect(legacyLineSeed(legacy, [held(2)])).toBeNull();
  });

  it("a stamp at the same revision with another write id seeds; the same write id does not", () => {
    expect(legacyLineSeed(legacy, [held(3, "other")])).toBe(3);
    expect(legacyLineSeed(legacy, [held(3, "wb3")])).toBeNull();
  });

  it("another branch is ignored, the room's kept copy counts only when ahead, a run with a line or mark never seeds", () => {
    expect(legacyLineSeed(legacy, [held(50, "w", "elsewhere")])).toBeNull();
    expect(legacyLineSeed(legacy, [], 50)).toBe(50);
    expect(legacyLineSeed(legacy, [], 3)).toBeNull();
    expect(legacyLineSeed({ ...legacy, line: { rev: 1, writeId: "x" } }, [held(50)])).toBeNull();
  });

  it("a line that is only a seed seeds again upward, never down or sideways", () => {
    const seeded = { ...legacy, line: { rev: 51, writeId: "wb3", seeded: true as const } };
    expect(legacyLineSeed(seeded, [held(80)])).toBe(80);
    expect(legacyLineSeed(seeded, [held(50)])).toBeNull();
    expect(legacyLineSeed({ ...seeded, online: { role: "copy" } as never }, [held(80)])).toBeNull();
  });
});
