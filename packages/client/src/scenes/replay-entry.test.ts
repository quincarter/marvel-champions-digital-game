import { describe, expect, it, vi } from "vitest";
import type { ReplayHost } from "../replay/replay-host.js";
import type { ScreenHost } from "../services/screen-host.js";
import { introReplay } from "./replay-entry.js";

// The replay session, the transitions and the scene loader reach Phaser and the app session; nothing here uses them.
vi.mock("../replay/replay-mode.js", () => ({ activeReplay: vi.fn(), enterReplay: vi.fn(), leaveReplay: vi.fn() }));
vi.mock("../ui/transitions.js", () => ({ goToScreen: vi.fn() }));
vi.mock("./scene-loader.js", () => ({ sceneLoader: () => null }));

function setup(accepted: boolean) {
  const dispose = vi.fn();
  const leaveAccepted = vi.fn(() => accepted);
  const screen = { alive: () => true, leave: vi.fn(), leaveAccepted } as unknown as ScreenHost;
  return { replay: { dispose } as unknown as ReplayHost, screen, dispose, leaveAccepted };
}

describe("introReplay", () => {
  it("hands the replay to the versus screen and keeps it when the change is accepted", async () => {
    const s = setup(true);
    expect(await introReplay(s.screen, s.replay, "pastGames")).toBe(true);
    expect(s.leaveAccepted).toHaveBeenCalledTimes(1);
    expect(s.dispose).not.toHaveBeenCalled();
  });

  it("closes the replay and says so when a competing transition refuses the hand-over", async () => {
    const s = setup(false);
    expect(await introReplay(s.screen, s.replay, "pastGames")).toBe(false);
    expect(s.dispose).toHaveBeenCalledTimes(1);
  });
});
