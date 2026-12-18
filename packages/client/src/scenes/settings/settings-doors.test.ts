import { beforeEach, describe, expect, it, vi } from "vitest";

const go = vi.hoisted(() => ({ goToScreen: vi.fn(), current: { scene: "Title" } }));
vi.mock("phaser", () => ({ default: { Scenes: { Events: { SHUTDOWN: "shutdown" } } } }));
vi.mock("../../ui/transitions.js", () => ({ goToScreen: go.goToScreen }));
vi.mock("../../router/app-router.js", () => ({ appRouter: () => ({ current: go.current }) }));

import { SCENES } from "../keys.js";
import { SettingsDoors } from "./settings-doors.js";

function doorsOver(active: readonly string[]) {
  const title = { key: SCENES.title };
  const stop = vi.fn();
  const scene = { scene: { isActive: (key: string) => active.includes(key), get: () => title, stop } };
  const doors = new SettingsDoors(scene as never, { redraw: vi.fn(), refreshSearch: vi.fn(), exit: vi.fn() });
  return { doors, title, stop };
}

describe("the first-launch door out of Settings", () => {
  beforeEach(() => {
    go.goToScreen.mockClear();
    go.current = { scene: SCENES.title };
  });

  it("closes Settings and hands Title over to the media-setup screen", () => {
    const { doors, title, stop } = doorsOver([SCENES.title, SCENES.settings]);
    expect(doors.canOpenMediaSetup()).toBe(true);
    doors.openMediaSetup();
    expect(stop).toHaveBeenCalledWith(SCENES.settings);
    expect(go.goToScreen).toHaveBeenCalledWith(title, SCENES.mediaSetup, {});
  });

  it("is not offered over the table or any other screen", () => {
    go.current = { scene: SCENES.board };
    const { doors } = doorsOver([SCENES.board, SCENES.settings]);
    expect(doors.canOpenMediaSetup()).toBe(false);
    doors.openMediaSetup();
    expect(go.goToScreen).not.toHaveBeenCalled();
  });
});
