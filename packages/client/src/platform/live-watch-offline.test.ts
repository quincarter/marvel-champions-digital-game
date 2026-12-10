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
