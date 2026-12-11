import { describe, expect, it } from "vitest";
import {
  MAX_ANCESTOR_RECENT,
  MAX_STAMP_ANCESTRY,
  MAX_STAMP_RECENT,
  type CampaignStamp,
  type OnlineMark,
  type StampSource,
  compareStamps,
  newestHolder,
  nextRecent,
  promotionOf,
  shortWriteId,
  stampOf,
} from "./campaign-stamp";
import { MAX_CAMPAIGN_ANCESTRY, MAX_CAMPAIGN_RECENT } from "@mc/sync-worker/room-protocol";

/** The write named `${branch}${rev}${tag}` (a tag marks a fork's own writes). */
const wid = (branch: string, rev: number, tag = ""): string => `${branch}${rev}${tag}`;
/** A stamp on `branch` at `rev` whose recent list is every write down to `from` (shared ones untagged, the fork's own tagged). */
const st = (
  branch: string,
  rev: number,
  over: { ancestry?: CampaignStamp["ancestry"]; tag?: string; forkAfter?: number; legacy?: true; recent?: number } = {},
): CampaignStamp => {
  const forkAfter = over.forkAfter ?? 0;
  const tag = over.tag ?? "";
  const count = over.recent ?? MAX_STAMP_RECENT;
  const recent = [];
  for (let r = rev; r >= 1 && recent.length < count; r--) {
    recent.push({ rev: r, id: shortWriteId(wid(branch, r, r > forkAfter ? tag : "")) });
  }
  return {
    branch,
    rev,
    writeId: wid(branch, rev, rev > forkAfter ? tag : ""),
    recent,
    ancestry: over.ancestry ?? [],
    ...(over.legacy ? { legacy: true as const } : {}),
  };
};
const anc = (branch: string, atRev: number, tag = ""): CampaignStamp["ancestry"][number] => ({
  branch,
  atRev,
  id: shortWriteId(wid(branch, atRev, tag)),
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
    writes === 0
      ? { rev: parent.rev, writeId: parent.writeId, recent: [] }
      : {
          rev: parent.rev + writes,
          writeId: `lw${writes}`,
          recent: Array.from({ length: writes }, (_, i) => ({ rev: parent.rev + writes - i, id: `lw${writes - i}` })),
        },
});
const copyOf = (stamp: CampaignStamp, seatNumber?: number): OnlineMark => ({
  role: "copy",
  stamp,
  runId: "run",
  receivedAt: 1,
  ...(seatNumber === undefined ? {} : { seatNumber }),
});

describe("stampOf", () => {
  it("derives a run with no line from its own token and marks it legacy, with a fixed write id when it never had one", () => {
    expect(stampOf(rec(7))).toEqual({ branch: "run", rev: 7, writeId: "w7", recent: [], ancestry: [], legacy: true });
    expect(stampOf({ id: "run", revision: 0, writeId: "" })).toEqual({
      branch: "run",
      rev: 0,
      writeId: "legacy",
      recent: [],
      ancestry: [],
      legacy: true,
    });
  });

  it("reads a run's stamp from its portable line, not from the local token", () => {
    const line = { rev: 9, writeId: "lw", recent: [{ rev: 9, id: "lw" }] };
    const want = { branch: "run", rev: 9, writeId: "lw", recent: [{ rev: 9, id: "lw" }], ancestry: [] };
    expect(stampOf({ ...rec(2), line })).toEqual(want);
    expect(stampOf({ ...rec(500), line })).toEqual(stampOf({ ...rec(3), line }));
  });

  it("reads a mark from before the portable line by counting local writes, as a legacy stamp", () => {
    const parent = st("run", 4, { tag: "x" });
    const old: StampSource = rec(13, { ...promotionOf(rec(3, copyOf(parent)), "b1"), startLocal: 10 });
    expect(stampOf(old)).toEqual({
      branch: "b1",
      rev: 7,
      writeId: "w13",
      recent: [],
      ancestry: [{ ...anc("run", 4, "x"), recent: parent.recent }],
      legacy: true,
    });
  });

  it("returns a copy's stored stamp, not the local token", () => {
    const s = st("run", 4, { tag: "x" });
    expect(stampOf(rec(99, copyOf(s)))).toEqual(s);
    expect(stampOf(rec(99, copyOf({ ...s, legacy: true })))).toMatchObject({ legacy: true });
  });

  it("keeps the parent's stamp after a promotion with no writes", () => {
    const parent = st("run", 4, { tag: "x" });
    expect(stampOf(ran(parent, "b1", 0))).toEqual(parent);
    expect(stampOf(ran(parent, "b1", 0, 7))).toEqual(parent);
  });

  it("continues the counter after writes and names the parent's write in the ancestry", () => {
    const parent = st("run", 4, { tag: "x" });
    const stamp = stampOf(ran(parent, "b1", 3));
    expect(stamp).toMatchObject({ branch: "b1", rev: 7, writeId: "lw3", ancestry: [anc("run", 4, "x")] });
    // The new line's recent list holds only its own writes, newest first.
    expect(stamp.recent).toEqual([
      { rev: 7, id: "lw3" },
      { rev: 6, id: "lw2" },
      { rev: 5, id: "lw1" },
    ]);
    // Whatever the device's local revision is.
    expect(stampOf(ran(parent, "b1", 3, 999))).toEqual(stamp);
  });

  it("chains several resumes newest first", () => {
    const first = stampOf(ran(st("run", 4), "b1", 2));
    const second = stampOf(ran(first, "b2", 5));
    expect(second.branch).toBe("b2");
    expect(second.rev).toBe(first.rev + 5);
    expect(second.ancestry).toEqual([
      { branch: "b1", atRev: first.rev, id: shortWriteId(first.writeId), recent: first.recent },
      // Only the newest hop carries recent writes.
      anc("run", 4),
    ]);
  });

  it("caps the ancestry at 32 entries, dropping the oldest", () => {
    const ancestry = Array.from({ length: MAX_STAMP_ANCESTRY }, (_, i) => anc(`a${i}`, i));
    const stamp = stampOf(ran(st("p", 9, { ancestry }), "b", 1));
    expect(stamp.ancestry).toHaveLength(MAX_STAMP_ANCESTRY);
    expect(stamp.ancestry[0]).toEqual({ ...anc("p", 9), recent: st("p", 9).recent!.slice(0, MAX_ANCESTOR_RECENT) });
    expect(stamp.ancestry.at(-1)).toEqual(anc("a30", 30));
  });

  it("keeps the worker's caps in step", () => {
    expect(MAX_STAMP_ANCESTRY).toBe(MAX_CAMPAIGN_ANCESTRY);
    expect(MAX_STAMP_RECENT).toBe(MAX_CAMPAIGN_RECENT);
  });
});

describe("nextRecent", () => {
  it("puts the new write first, bounded, oldest dropped", () => {
    expect(nextRecent(2, "abcdefghij", [{ rev: 1, id: "one" }])).toEqual([
      { rev: 2, id: "abcdefgh" },
      { rev: 1, id: "one" },
    ]);
    const full = nextRecent(99, "w", st("run", 98).recent);
    expect(full).toHaveLength(MAX_STAMP_RECENT);
    expect(full[0]).toEqual({ rev: 99, id: "w" });
    expect(full.at(-1)).toEqual({
      rev: 99 - MAX_STAMP_RECENT + 1,
      id: shortWriteId(wid("run", 99 - MAX_STAMP_RECENT + 1)),
    });
    expect(nextRecent(1, "w", undefined)).toEqual([{ rev: 1, id: "w" }]);
  });
});

describe("compareStamps", () => {
  const root = st("run", 5);
  const child = st("b1", 8, { ancestry: [anc("run", 5)] });
  const grandchild = st("b2", 10, { ancestry: [anc("b1", 8), anc("run", 5)] });
  const cases: [string, CampaignStamp, CampaignStamp, string][] = [
    ["equal", root, st("run", 5), "equal"],
    ["same branch ahead", st("run", 6), root, "ahead"],
    ["same branch behind", st("run", 4), root, "behind"],
    ["same rev, other write", st("run", 5, { tag: "other" }), root, "diverged"],
    ["descendant is ahead", child, root, "ahead"],
    ["ancestor is behind", root, child, "behind"],
    ["two resumes deep", grandchild, root, "ahead"],
    ["two resumes deep, reverse", root, grandchild, "behind"],
    ["sibling lines", child, st("b3", 8, { ancestry: [anc("run", 5)] }), "diverged"],
    ["grew from before the ancestor's rev", st("b1", 8, { ancestry: [anc("run", 3)] }), root, "diverged"],
    [
      "grew from the ancestor's rev but another write",
      st("b1", 8, { ancestry: [anc("run", 5, "z")] }),
      root,
      "diverged",
    ],
    [
      "an ancestry entry without a write id proves nothing",
      st("b1", 8, { ancestry: [{ branch: "run", atRev: 5 }] }),
      root,
      "diverged",
    ],
    ["unrelated runs", st("x", 1), st("y", 1), "diverged"],
  ];
  it.each(cases)("%s", (_name, a, b, want) => {
    expect(compareStamps(a, b)).toBe(want);
  });

  it("treats a cut ancestry as diverged against a line it cannot see", () => {
    const ancestry = Array.from({ length: MAX_STAMP_ANCESTRY }, (_, i) => anc(`a${i}`, 1));
    const long = stampOf(ran(st("p", 9, { ancestry }), "b", 1));
    expect(compareStamps(long, st("a31", 1))).toBe("diverged");
    expect(compareStamps(long, st("a30", 1))).toBe("ahead");
  });

  it("a stamp with no recent list proves nothing past its own write", () => {
    const { recent: _recent, ...bare } = st("run", 9);
    expect(compareStamps(bare, st("run", 8))).toBe("diverged");
    expect(compareStamps(bare, { ...bare })).toBe("equal");
  });
});

describe("forks of one synced run", () => {
  // Two devices hold the same synced run at rev 5, then each edits on its own.
  const shared = st("run", 5);
  const aTwo = st("run", 7, { tag: "A", forkAfter: 5 });
  const bOne = st("run", 6, { tag: "B", forkAfter: 5 });

  it("unequal-length forks are diverged both ways, never ahead or behind", () => {
    expect(aTwo.rev).toBeGreaterThan(bOne.rev);
    expect(compareStamps(aTwo, bOne)).toBe("diverged");
    expect(compareStamps(bOne, aTwo)).toBe("diverged");
  });

  it("each fork is still ahead of the write they shared, and the newest holder reports the other as diverged", () => {
    expect(compareStamps(aTwo, shared)).toBe("ahead");
    expect(compareStamps(shared, bOne)).toBe("behind");
    const r = newestHolder([
      { id: "a", stamp: aTwo },
      { id: "b", stamp: bOne },
      { id: "c", stamp: shared },
    ]);
    expect(r.newestIds).toEqual(["a"]);
    expect(r.diverged).toEqual(["b"]);
    expect(r.behind).toEqual(["c"]);
  });

  it("a promotion from one fork is ahead of that fork only", () => {
    const fromB = stampOf(ran(bOne, "y", 2));
    expect(compareStamps(fromB, bOne)).toBe("ahead");
    expect(compareStamps(bOne, fromB)).toBe("behind");
    expect(compareStamps(fromB, aTwo)).toBe("diverged");
    expect(compareStamps(aTwo, fromB)).toBe("diverged");
    // The first hop carries the fork's recent writes, which hold the shared write at rev 5: proven, not guessed.
    expect(compareStamps(fromB, shared)).toBe("ahead");
    expect(compareStamps(shared, fromB)).toBe("behind");
  });
});

describe("the recent window", () => {
  const tip = st("run", 40);

  it("normal catch-up inside the window reads as behind or ahead", () => {
    const near = st("run", 40 - (MAX_STAMP_RECENT - 1));
    expect(compareStamps(tip, near)).toBe("ahead");
    expect(compareStamps(near, tip)).toBe("behind");
    expect(compareStamps(tip, st("run", 39))).toBe("ahead");
  });

  it("behind beyond the window reads as diverged, both ways", () => {
    const far = st("run", 40 - MAX_STAMP_RECENT);
    expect(compareStamps(tip, far)).toBe("diverged");
    expect(compareStamps(far, tip)).toBe("diverged");
  });

  it("a write's first recent list holds that write only", () => {
    const first = stampOf({ ...rec(9), line: { rev: 10, writeId: "nw", recent: nextRecent(10, "nw", undefined) } });
    expect(first.recent).toEqual([{ rev: 10, id: "nw" }]);
  });
});

describe("a catch-up across a promotion", () => {
  const parent = st("run", 10);
  const promoted = stampOf(ran(parent, "b1", 2));

  it("a copy that is an earlier write of the parent line is behind the promoted line", () => {
    const early = st("run", 8);
    expect(compareStamps(promoted, early)).toBe("ahead");
    expect(compareStamps(early, promoted)).toBe("behind");
    expect(compareStamps(promoted, parent)).toBe("ahead");
  });

  it("a write of the parent's line past the carried window, or another write at that rev, is diverged", () => {
    const far = stampOf(ran(st("run", 30), "b2", 1));
    expect(compareStamps(far, st("run", 10))).toBe("diverged");
    expect(compareStamps(promoted, st("run", 8, { tag: "z" }))).toBe("diverged");
    // Past the parent's own tip is not below the promotion.
    expect(compareStamps(promoted, st("run", 11))).toBe("diverged");
  });

  it("carries at most ${MAX_ANCESTOR_RECENT} writes, and only on the first hop", () => {
    expect(promoted.ancestry[0]?.recent).toHaveLength(MAX_ANCESTOR_RECENT);
    const again = stampOf(ran(promoted, "b2", 1));
    expect(again.ancestry[0]?.recent).toBeDefined();
    expect(again.ancestry[1]?.recent).toBeUndefined();
    // A 4 KB have budget holds with the longest ids: 32 ancestry entries, 24 recent writes, 8 more on the first hop.
    const long = (n: number) => "x".repeat(36) + n;
    const worst = {
      ...st("b".repeat(36), 9999),
      ancestry: Array.from({ length: MAX_STAMP_ANCESTRY }, (_, i) => ({
        branch: long(i),
        atRev: 9999,
        id: "y".repeat(8),
        ...(i === 0 ? { recent: st("p", 9999).recent!.slice(0, MAX_ANCESTOR_RECENT) } : {}),
      })),
    };
    expect(JSON.stringify(worst).length).toBeLessThan(4 * 1024);
  });
});

describe("a legacy line's first write", () => {
  it("is ahead of the legacy stamp the host published, and behind nothing it did not write", () => {
    const published = stampOf(rec(3));
    const next: CampaignStamp = {
      branch: "run",
      rev: 4,
      writeId: "n4",
      recent: [
        { rev: 4, id: "n4" },
        { rev: 3, id: shortWriteId("w3") },
      ],
      ancestry: [],
    };
    expect(compareStamps(next, published)).toBe("ahead");
    expect(compareStamps(published, next)).toBe("behind");
    expect(compareStamps(next, { ...published, writeId: "elsewhere" })).toBe("diverged");
    // Two legacy stamps are never ordered.
    expect(compareStamps(published, stampOf(rec(4)))).toBe("diverged");
  });
});

describe("legacy stamps", () => {
  const legacy = stampOf(rec(3));

  it("compare equal only to the same branch, rev and write, and diverged to anything else", () => {
    expect(compareStamps(legacy, stampOf(rec(3)))).toBe("equal");
    expect(compareStamps(legacy, stampOf(rec(4)))).toBe("diverged");
    expect(compareStamps(stampOf(rec(4)), legacy)).toBe("diverged");
    expect(compareStamps(legacy, { ...legacy, writeId: "other" })).toBe("diverged");
    expect(compareStamps(legacy, st("run", 2))).toBe("diverged");
    expect(compareStamps(st("run", 9), legacy)).toBe("diverged");
    expect(compareStamps(st("other", 9, { ancestry: [anc("run", 3, "")] }), legacy)).toBe("diverged");
  });

  it("a stale legacy host against a guest with a later issue is diverged, not newer", () => {
    const guest = st("run", 7);
    expect(compareStamps(legacy, guest)).toBe("diverged");
    expect(compareStamps(guest, legacy)).toBe("diverged");
    const r = newestHolder([
      { id: "host", stamp: legacy },
      { id: "guest", stamp: guest },
    ]);
    expect(r.diverged).toContain("host");
    expect(r.newestIds).not.toEqual(["host"]);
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
    expect(promotionOf(rec(6), "nb").parent).toEqual({
      branch: "run",
      rev: 6,
      writeId: "w6",
      recent: [],
      ancestry: [],
      legacy: true,
    });
  });
});
