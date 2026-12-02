import { describe, expect, it, vi } from "vitest";
import { SCENES } from "./keys.js";
import { replayLessonFrom } from "./round-debrief-replay.js";

describe("the round debrief's Replay a lesson", () => {
  it("closes the debrief and launches the hub over the game, which it leaves up", () => {
    const plugin = { stop: vi.fn(), launch: vi.fn(), start: vi.fn() };
    replayLessonFrom({ scene: plugin } as never);
    expect(plugin.stop).toHaveBeenCalledWith();
    expect(plugin.launch).toHaveBeenCalledWith(SCENES.howToPlay, { overlay: true });
    // Never a screen change: the Board under it is not left.
    expect(plugin.start).not.toHaveBeenCalled();
  });
});
