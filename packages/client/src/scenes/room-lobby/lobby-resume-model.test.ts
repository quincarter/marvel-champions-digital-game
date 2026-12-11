import { afterEach, describe, expect, it } from "vitest";
import { lineStamp, type CampaignStamp } from "../../campaign/campaign-stamp.js";
import type { KeepReport } from "../../live/campaign-copy-keeper.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { bindFailedNote } from "./lobby-campaign-model.js";
import { resumeModel } from "./lobby-resume-model.js";

const stamp = (rev: number, writeId = `w${rev}`): CampaignStamp => lineStamp("run", rev, { writeId });
const CAMPAIGN = { runId: "run", campaignId: "box", name: "Mutants", issue: "Rise", heroes: ["Storm", "Cyclops"] };
const seat = (id: string, label: string, holder: string | null) => ({ id, label, holder });

function ctx(over: {
  host: boolean;
  haves: { from: string; stamp: CampaignStamp | null; seatHint?: string }[];
  mySeats?: string[];
  keep?: Partial<KeepReport> | null;
  notKept?: Partial<KeepReport> | null;
  bindFailed?: string | null;
  campaign?: boolean;
}): ModelCtx {
  const room = {
    role: over.host ? "host" : "guest",
    me: { id: over.host ? "p0" : "p1", name: "Me" },
    settings: over.campaign === false ? {} : { campaign: CAMPAIGN },
    participants: [
      { id: "p0", name: "Mara", role: "host" },
      { id: "p1", name: "Ava", role: "watcher" },
      { id: "p2", name: "Ben", role: "watcher" },
    ],
    seats: [seat("h1", "Storm", "p1"), seat("h2", "Cyclops", "p2")],
    campaignHaves: over.haves,
    mySeats: over.mySeats ?? (over.host ? [] : ["h1"]),
  };
  const st = {
    room,
    isHost: () => over.host,
    keep: over.keep ?? null,
    notKept: over.notKept ?? null,
    bindFailed: over.bindFailed ?? null,
  };
  return { st } as unknown as ModelCtx;
}

const HOST_HAVE = { from: "p0", stamp: stamp(5) };
afterEach(() => undefined);

describe("the host's Resume panel", () => {
  it("lists each seat's holder and how their copy stands, and blocks Start on a newer one", () => {
    const m = resumeModel(
      ctx({
        host: true,
        haves: [HOST_HAVE, { from: "p1", stamp: stamp(4) }, { from: "p2", stamp: stamp(7), seatHint: "h1" }],
      }),
    )!;
    expect(m.rows.map((r) => [r.hero, r.holder, r.standing, r.tone])).toEqual([
      ["Storm", "Ava", "Catching up", "wait"],
      ["Cyclops", "Ben", "Newer than yours", "warn"],
    ]);
    expect(m.rows[1]!.hint).toBe("Last played Storm");
    expect(m.blocked?.reasons).toEqual(["Ben's copy is newer than yours."]);
    expect(m.hostBehind).toBe("Your copy is older than Ben's.");
    expect(m.handTo).toContain("Hand the table to Ben");
  });

  it("names a diverged holder and how to clear it, without a hand-over line", () => {
    const m = resumeModel(
      ctx({
        host: true,
        haves: [HOST_HAVE, { from: "p1", stamp: stamp(5) }, { from: "p2", stamp: stamp(5, "other") }],
      }),
    )!;
    expect(m.blocked?.reasons).toEqual(["Ben's copy is a different line from yours."]);
    expect(m.blocked?.how[0]).toContain("replace their copy with yours");
    expect(m.hostBehind).toBeNull();
    expect(m.handTo).toBeNull();
  });

  it("is not blocked when every holder is current or catching up", () => {
    const m = resumeModel(
      ctx({ host: true, haves: [HOST_HAVE, { from: "p1", stamp: stamp(5) }, { from: "p2", stamp: stamp(3) }] }),
    )!;
    expect(m.blocked).toBeNull();
    expect(m.rows.map((r) => r.standing)).toEqual(["Up to date", "Catching up"]);
  });

  it("says a holder with no copy and one not heard from, and waits for the one not heard from", () => {
    const m = resumeModel(ctx({ host: true, haves: [HOST_HAVE, { from: "p1", stamp: null }] }))!;
    expect(m.rows.map((r) => r.standing)).toEqual(["No copy", "Not heard from yet"]);
    expect(m.blocked?.reasons).toEqual(["Waiting for Ben's copy."]);
  });

  it("draws nothing in a room with no run, or the host alone with no holders", () => {
    expect(resumeModel(ctx({ host: true, haves: [], campaign: false }))).toBeNull();
    const alone = ctx({ host: true, haves: [] });
    (alone.st.room as unknown as { seats: unknown[] }).seats = [seat("h1", "Storm", null)];
    expect(resumeModel(alone)).toBeNull();
  });
});

describe("the guest's status line", () => {
  const guest = (mine: CampaignStamp | null, extra: Partial<Parameters<typeof ctx>[0]> = {}) =>
    resumeModel(ctx({ host: false, haves: [HOST_HAVE, { from: "p1", stamp: mine }], ...extra }));

  it("says the copy is kept and up to date once the keeper stored it", () => {
    expect(guest(stamp(5))!.own?.text).toBe("Your copy is up to date.");
    expect(guest(stamp(5), { keep: { outcome: "stored" } })!.own?.text).toBe("Your copy is kept and up to date.");
  });

  it("says it is catching up, or newer than the table's", () => {
    expect(guest(stamp(4))!.own).toMatchObject({ text: "Your copy is catching up to the table's.", tone: "wait" });
    expect(guest(stamp(7))!.own?.text).toContain("newer than the table's");
  });

  it("offers the conflict prompt only for a diverged copy", () => {
    const m = guest(stamp(5, "other"))!;
    expect(m.own?.text).toBe("Your copy differs from the table's.");
    // Replace carries this device's own announced stamp: the copy the player agrees to discard.
    expect(m.prompt?.replace.command).toEqual({ type: "campaign", what: "replace", stamp: stamp(5, "other") });
    expect(m.prompt?.keep.command).toEqual({ type: "campaign", what: "keep" });
    expect(guest(stamp(5))!.prompt).toBeNull();
  });

  it.each([
    ["cap", "Online copies on the Saga shelf"],
    ["diverged", "different line"],
    ["newer", "already newer"],
    ["own-run", "holds the run as its own"],
    ["too-big", "too large"],
    ["failed", "could not save"],
  ] as const)("adds the no-copy-kept line for %s", (outcome, words) => {
    const m = guest(stamp(5), { notKept: { outcome } })!;
    expect(m.own?.notKept).toContain("No copy is kept");
    expect(m.own?.notKept).toContain(words);
  });

  it("does not offer Replace when this device's row is its own run, and says so instead", () => {
    const m = guest(stamp(5, "other"), { notKept: { outcome: "own-run" } })!;
    expect(m.prompt).toBeNull();
    expect(m.own?.notKept).toContain("holds the run as its own");
  });

  it("offers no Replace when this device announced no copy", () => {
    expect(guest(null)!.prompt).toBeNull();
  });

  it("says nothing for a watcher, or before the host's copy is heard", () => {
    expect(guest(stamp(5), { mySeats: [] })).toBeNull();
    expect(resumeModel(ctx({ host: false, haves: [] }))).toBeNull();
  });
});

describe("a failed Continue online bind", () => {
  it("says why while no run is bound, and never once one is", () => {
    const failed = ctx({ host: true, haves: [], campaign: false, bindFailed: "mods" });
    expect(bindFailedNote(failed)).toBe(
      "The run was not opened in this room. This campaign needs a pack that is not installed on this device.",
    );
    expect(bindFailedNote(ctx({ host: true, haves: [], bindFailed: "mods" }))).toBeNull();
    expect(bindFailedNote(ctx({ host: true, haves: [], campaign: false }))).toBeNull();
  });

  it("reads an exception as the room not taking the run", () => {
    expect(bindFailedNote(ctx({ host: true, haves: [], campaign: false, bindFailed: "error" }))).toContain(
      "The room did not take the campaign",
    );
  });
});
