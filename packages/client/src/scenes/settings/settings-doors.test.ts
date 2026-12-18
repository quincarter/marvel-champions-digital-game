import { beforeEach, describe, expect, it, vi } from "vitest";

const go = vi.hoisted(() => ({ requestScreenAsync: vi.fn(async () => true), current: { scene: "Title" } }));
vi.mock("phaser", () => ({ default: { Scenes: { Events: { SHUTDOWN: "shutdown" } } } }));
vi.mock("../../ui/transitions.js", () => ({ requestScreenAsync: go.requestScreenAsync }));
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
    go.requestScreenAsync.mockReset();
    go.requestScreenAsync.mockResolvedValue(true);
    go.current = { scene: SCENES.title };
  });

  it("prepares, hands Title over to the media-setup screen, then closes Settings", async () => {
    const { doors, title, stop } = doorsOver([SCENES.title, SCENES.settings]);
    const order: string[] = [];
    go.requestScreenAsync.mockImplementation(() => (order.push("request"), Promise.resolve(true)));
    stop.mockImplementation(() => void order.push("stop"));
    expect(doors.canOpenMediaSetup()).toBe(true);
    expect(
      await doors.openMediaSetup(
        () => order.push("prepare"),
        () => order.push("undo"),
      ),
    ).toBe(true);
    expect(order).toEqual(["prepare", "request", "stop"]);
    expect(go.requestScreenAsync).toHaveBeenCalledWith(title, SCENES.mediaSetup, {});
    expect(stop).toHaveBeenCalledWith(SCENES.settings);
  });

  it("undoes the preparation and keeps Settings up when the hand-over is refused", async () => {
    go.requestScreenAsync.mockResolvedValue(false);
    const { doors, stop } = doorsOver([SCENES.title, SCENES.settings]);
    const undo = vi.fn();
    expect(await doors.openMediaSetup(vi.fn(), undo)).toBe(false);
    expect(undo).toHaveBeenCalledTimes(1);
    expect(stop).not.toHaveBeenCalled();
  });

  it("is not offered over the table or any other screen", async () => {
    go.current = { scene: SCENES.board };
    const { doors } = doorsOver([SCENES.title, SCENES.board, SCENES.settings]);
    const prepare = vi.fn();
    expect(doors.canOpenMediaSetup()).toBe(false);
    expect(await doors.openMediaSetup(prepare, vi.fn())).toBe(false);
    expect(prepare).not.toHaveBeenCalled();
    expect(go.requestScreenAsync).not.toHaveBeenCalled();
  });

  it("needs the Title scene itself up, not only the route", async () => {
    expect(doorsOver([SCENES.settings]).doors.canOpenMediaSetup()).toBe(false);
  });

  it("ignores a second press while the first hand-over is still arriving", async () => {
    let release: (ok: boolean) => void = () => {};
    go.requestScreenAsync.mockReturnValue(new Promise<boolean>((resolve) => (release = resolve)));
    const { doors } = doorsOver([SCENES.title, SCENES.settings]);
    const prepare = vi.fn();
    const first = doors.openMediaSetup(prepare, vi.fn());
    expect(await doors.openMediaSetup(prepare, vi.fn())).toBe(false);
    release(true);
    expect(await first).toBe(true);
    expect(prepare).toHaveBeenCalledTimes(1);
  });
});
