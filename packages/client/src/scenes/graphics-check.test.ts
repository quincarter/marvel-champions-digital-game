// @vitest-environment happy-dom
import type Phaser from "phaser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import { activateStop } from "../dom/element-stops.js";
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
    router.hear({ route: { scene: "Board", kind: "table" } });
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
    router.hear({ route: { scene: "Board", kind: "table" } });
    router.hear({ route: { scene: "Title" } });
    router.hear({ route: { scene: "Board", kind: "table" } });
    await vi.waitFor(() => expect(shell.said).toEqual(["graphics_mode_table"]));
  });

  it("counts a table from the deal on, which draws the first cards", async () => {
    await watchPicture(gameWith([]).game);
    router.hear({ route: { scene: "Title", kind: "panel" } });
    router.hear({ route: { scene: "SetupDeal", kind: "table" } });
    await vi.waitFor(() => expect(shell.said).toEqual(["graphics_mode_table"]));
  });

  it("does not hold a replay opened from a file against it", async () => {
    await watchPicture(gameWith([]).game);
    router.hear({ route: { scene: "ReplayVersus", kind: "panel" } });
    await vi.waitFor(() => expect(shell.said).toEqual(["graphics_mode_seen"]));
  });

  it.each(["mc-button", "mc-icon-button"])("takes a controller's press on Title's %s for going on", async (tag) => {
    await watchPicture(gameWith([]).game);
    const title = document.createElement("mc-title-route");
    const control = document.createElement(tag) as HTMLElement & { stop?: string };
    // As Title marks each: an attribute on the one, a property the other writes out itself.
    if (tag === "mc-button") control.dataset.stop = "settings";
    else control.stop = "music";
    title.append(control);
    document.body.append(title);
    await vi.advanceTimersByTimeAsync(0);
    title.click();
    await vi.advanceTimersByTimeAsync(100);
    expect(shell.said).toEqual([]);
    activateStop(control);
    activateStop(control);
    await vi.waitFor(() => expect(shell.said).toEqual(["graphics_mode_seen"]));
    title.remove();
  });

  it("takes Enter on a control of Title that answers the key itself", async () => {
    await watchPicture(gameWith([]).game);
    const title = document.createElement("mc-title-route");
    const control = document.createElement("mc-icon-button");
    control.action = "music";
    title.append(control);
    document.body.append(title);
    await vi.advanceTimersByTimeAsync(0);
    control.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
    control.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true, composed: true }));
    await vi.waitFor(() => expect(shell.said).toEqual(["graphics_mode_seen"]));
    title.remove();
  });

  it.each(["mc-media-setup-route", "mc-table-choice"])(
    "takes only a click on %s, which opens by itself, not a key pressed unseen",
    async (tag) => {
      await watchPicture(gameWith([]).game);
      for (const scene of ["Title", "MediaSetup", "Title"]) router.hear({ route: { scene } });
      const page = document.createElement(tag);
      const button = document.createElement("button");
      page.append(button);
      document.body.append(page);
      button.click();
      await vi.advanceTimersByTimeAsync(100);
      expect(shell.said).toEqual([]);
      button.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail: 1 }));
      await vi.waitFor(() => expect(shell.said).toEqual(["graphics_mode_seen"]));
      page.remove();
    },
  );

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
