import { describe, expect, it, vi } from "vitest";
import { SCENES } from "./keys.js";
import { replayLessonFrom } from "./round-debrief-replay.js";

function debriefOver(board: { active: boolean; paused: boolean } | null) {
  const boardScene = board ? { sys: { isActive: () => board.active, isPaused: () => board.paused } } : null;
  const plugin = { get: vi.fn(() => boardScene), stop: vi.fn(), start: vi.fn() };
  const deps = { endGuidedRun: vi.fn(), leave: vi.fn() };
  return { debrief: { scene: plugin } as never, plugin, deps, boardScene };
}

describe("the round debrief's Replay a lesson", () => {
  it("ends the guided run, closes the debrief and leaves the Board for the hub as a screen", () => {
    for (const state of [
      { active: true, paused: false },
      { active: false, paused: true },
    ]) {
      const s = debriefOver(state);
      replayLessonFrom(s.debrief, s.deps);
      expect(s.deps.endGuidedRun).toHaveBeenCalledTimes(1);
      expect(s.plugin.stop).toHaveBeenCalledWith();
      expect(s.deps.leave).toHaveBeenCalledWith(s.boardScene, SCENES.howToPlay, {});
      // Never launched over the Board: a launch is an overlay to the router, and the hub's page would never draw.
      expect(s.plugin.start).not.toHaveBeenCalled();
    }
  });

  it("with no game under it, still opens the hub as a screen", () => {
    const s = debriefOver(null);
    replayLessonFrom(s.debrief, s.deps);
    expect(s.deps.leave).not.toHaveBeenCalled();
    expect(s.plugin.start).toHaveBeenCalledWith(SCENES.howToPlay, {});
  });
});
