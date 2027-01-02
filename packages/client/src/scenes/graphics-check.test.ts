// @vitest-environment happy-dom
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
const router = vi.hoisted(() => ({ hear: (_change: unknown): void => {} }));
vi.mock("../router/app-router.js", () => ({
  appRouter: () => ({
    onChange: (hear: (change: unknown) => void) => {
      router.hear = hear;
      return () => void (router.hear = () => {});
    },
  }),
}));
const { holdAllInput } = await import("./overlay/silenced-input.js");
const { saveGraphicsMode } = await import("../platform/graphics-mode.js");
const { watchPicture } = await import("./graphics-check.js");

/** A game with these scenes running, lowest first. */
function gameWith(running: string[]) {
  const launch = vi.fn();
  const scene = {
    getScenes: () => running.map((key) => ({ sys: { settings: { key } } })),
    getScene: () => ({ scene: { launch } }),
  };
  const input = { activePointer: { isDown: false } };
  return { running, launch, input, game: { scene, input } as unknown as Phaser.Game };
}

describe("the question about the picture", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.assign(shell, { linux: true, ask: true, said: [] });
  });
  afterEach(async () => {
    // A table ends the watch, and its listener with it.
    router.hear({ route: { scene: "Board" } });
    await vi.advanceTimersByTimeAsync(100);
    vi.useRealTimers();
  });

  it("waits for a table with nothing over it, and asks there once", async () => {
    const { running, launch, game } = gameWith(["Title"]);
    await watchPicture(game);
    await vi.advanceTimersByTimeAsync(20_000);
    running.splice(0, 1, "Board", "Choice");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(launch).not.toHaveBeenCalled();
    running.pop();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(launch).toHaveBeenCalledOnce();
  });

  it("does not come up in the middle of a performance test", async () => {
    const { launch, game } = gameWith(["Board"]);
    const release = holdAllInput();
    await watchPicture(game);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(launch).not.toHaveBeenCalled();
    release();
    await vi.advanceTimersByTimeAsync(5000);
    expect(launch).toHaveBeenCalledOnce();
  });

  it("is dropped when the switch was turned off before the table came up", async () => {
    const { running, launch, game } = gameWith(["Title"]);
    await watchPicture(game);
    shell.ask = false;
    await saveGraphicsMode(false);
    running[0] = "Board";
    await vi.advanceTimersByTimeAsync(20_000);
    expect(launch).not.toHaveBeenCalled();
  });

  it("does not open over a card being dragged", async () => {
    const { launch, input, game } = gameWith(["Board"]);
    input.activePointer.isDown = true;
    await watchPicture(game);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(launch).not.toHaveBeenCalled();
  });

  it.each(["Title", "Online"])(
    "tells the shell once the player has gone on from %s, and not for opening there",
    async (first) => {
      await watchPicture(gameWith([]).game);
      router.hear({ route: { scene: first } });
      router.hear({ route: { scene: first } });
      expect(shell.said).toEqual([]);
      router.hear({ route: { scene: "Decks" } });
      await vi.waitFor(() => expect(shell.said).toEqual(["graphics_mode_seen"]));
    },
  );

  it("counts a table once, also as the screen the game opened with", async () => {
    await watchPicture(gameWith([]).game);
    router.hear({ route: { scene: "Board" } });
    router.hear({ route: { scene: "Title" } });
    router.hear({ route: { scene: "Board" } });
    await vi.waitFor(() => expect(shell.said).toEqual(["graphics_mode_table"]));
  });

  it("takes a press on the first launch's download page for going on, not its opening by itself", async () => {
    await watchPicture(gameWith([]).game);
    for (const scene of ["Title", "MediaSetup", "Title"]) router.hear({ route: { scene } });
    const page = document.createElement("mc-media-setup-route");
    const button = document.createElement("button");
    page.append(button);
    document.body.append(page);
    page.click();
    await vi.advanceTimersByTimeAsync(100);
    expect(shell.said).toEqual([]);
    button.click();
    button.click();
    await vi.waitFor(() => expect(shell.said).toEqual(["graphics_mode_seen"]));
    page.remove();
  });

  it("keeps the new way only on a yes, and a no turns it off", async () => {
    const { launch, game } = gameWith(["Board"]);
    await watchPicture(game);
    await vi.advanceTimersByTimeAsync(5000);
    const data = launch.mock.calls[0]![1] as EndTurnConfirmData;
    expect(shell.said).toEqual([]);
    expect(data.buttonsOnly).toBe(true);
    data.onConfirm();
    await vi.waitFor(() => expect(shell.said).toEqual(["graphics_mode_looks_right"]));
    data.onCancel!();
    await vi.waitFor(() => expect(shell.said).toContain("set_graphics_mode false"));
  });

  it("asks nothing once answered, or off Linux", async () => {
    const { launch, game } = gameWith(["Board"]);
    shell.ask = false;
    await watchPicture(game);
    Object.assign(shell, { ask: true, linux: false });
    await watchPicture(game);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(launch).not.toHaveBeenCalled();
  });
});
