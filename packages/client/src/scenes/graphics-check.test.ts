import type Phaser from "phaser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EndTurnConfirmData } from "./end-turn-confirm.js";

const shell = vi.hoisted(() => ({ linux: true, ask: true, said: [] as string[] }));
vi.mock("../platform/linux-desktop.js", () => ({ runningInLinuxDesktopApp: () => shell.linux }));
vi.mock("@tauri-apps/api/core", () => ({
  invoke: async (command: string, args?: { on: boolean }) => {
    if (command !== "graphics_mode") shell.said.push(args ? `${command} ${args.on}` : command);
    return { on: true, active: true, failed: false, fromEnv: null, ask: shell.ask };
  },
}));
const { askAboutPictureOverTable } = await import("./graphics-check.js");

/** A game with these scenes running, lowest first. */
function gameWith(running: string[]) {
  const launch = vi.fn();
  const scene = {
    getScenes: () => running.map((key) => ({ sys: { settings: { key } } })),
    getScene: () => ({ scene: { launch } }),
  };
  return { running, launch, game: { scene } as unknown as Phaser.Game };
}

describe("the question about the picture", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.assign(shell, { linux: true, ask: true, said: [] });
  });
  afterEach(() => void vi.useRealTimers());

  it("waits for a table with nothing over it, and asks there once", async () => {
    const { running, launch, game } = gameWith(["Title"]);
    await askAboutPictureOverTable(game);
    await vi.advanceTimersByTimeAsync(20_000);
    running.splice(0, 1, "Board", "Choice");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(launch).not.toHaveBeenCalled();
    running.pop();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(launch).toHaveBeenCalledOnce();
  });

  it("keeps the new way only on a yes, and a no or backing out turns it off", async () => {
    const { launch, game } = gameWith(["Board"]);
    await askAboutPictureOverTable(game);
    await vi.advanceTimersByTimeAsync(5000);
    const data = launch.mock.calls[0]![1] as EndTurnConfirmData;
    expect(shell.said).toEqual([]);
    // Start, pressed at a window that shows nothing, is no yes.
    expect(data.startConfirms).toBe(false);
    data.onConfirm();
    await vi.waitFor(() => expect(shell.said).toEqual(["graphics_mode_looks_right"]));
    data.onCancel!();
    await vi.waitFor(() => expect(shell.said).toContain("set_graphics_mode false"));
  });

  it("asks nothing once answered, or off Linux", async () => {
    const { launch, game } = gameWith(["Board"]);
    shell.ask = false;
    await askAboutPictureOverTable(game);
    Object.assign(shell, { ask: true, linux: false });
    await askAboutPictureOverTable(game);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(launch).not.toHaveBeenCalled();
  });
});
