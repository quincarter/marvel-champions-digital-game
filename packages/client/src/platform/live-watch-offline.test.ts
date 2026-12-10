import { describe, expect, it, vi } from "vitest";

/**
 * Single player stays offline-first (issue #880): visiting the Title or leaving a room that was never joined spawns no
 * room worker and posts nothing.
 */
describe("watchGameNotAdmitted", () => {
  it("counts only a signal after the snapshot, and only for the matching gid", async () => {
    const { noteGameNotAdmitted, watchGameNotAdmitted } = await import("./live-watch.js");
    noteGameNotAdmitted("g-before");
    const watch = watchGameNotAdmitted();
    expect(watch("g-before")).toBe(false);
    expect(watch("g-after")).toBe(false);
    noteGameNotAdmitted("g-after");
    expect(watch("g-after")).toBe(true);
    expect(watch("g-before")).toBe(false);
    expect(watch("g-other")).toBe(false);
    // A later snapshot no longer sees the earlier signal.
    expect(watchGameNotAdmitted()("g-after")).toBe(false);
  });
});

describe("room worker is lazy", () => {
  it("leaving at the Title with no room joined starts no worker", async () => {
    const workers: unknown[] = [];
    vi.stubGlobal(
      "Worker",
      class {
        constructor() {
          workers.push(this);
        }
        postMessage(): void {}
        addEventListener(): void {}
      },
    );
    const { leaveRoomAtTitle } = await import("./live-watch.js");
    leaveRoomAtTitle();
    expect(workers).toHaveLength(0);
    vi.unstubAllGlobals();
  });
});

describe("startRefusalVerdict", () => {
  const open = { gameId: "save-1", liveGid: "g-open" };
  it("retires the open save only when the refusal names its liveGid", async () => {
    const { startRefusalVerdict } = await import("./live-watch.js");
    expect(startRefusalVerdict("g-open", open)).toEqual({ retire: "save-1", navigate: true });
  });
  it("retires nothing on another gid, a missing gid (older worker) or an open game with no liveGid", async () => {
    const { startRefusalVerdict } = await import("./live-watch.js");
    expect(startRefusalVerdict("g-other", open)).toEqual({ retire: null, navigate: false });
    expect(startRefusalVerdict(undefined, open)).toEqual({ retire: null, navigate: true });
    expect(startRefusalVerdict("g-open", { gameId: "save-1", liveGid: null })).toEqual({
      retire: null,
      navigate: true,
    });
    expect(startRefusalVerdict("g-open", { gameId: null, liveGid: "g-open" })).toEqual({
      retire: null,
      navigate: true,
    });
  });
});
