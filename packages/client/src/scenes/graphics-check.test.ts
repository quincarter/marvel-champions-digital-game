import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ScreenHost } from "../services/screen-host.js";
import type { EndTurnConfirmData } from "./end-turn-confirm.js";

const shell = vi.hoisted(() => ({ linux: true, ask: true, said: [] as string[] }));
vi.mock("../platform/linux-desktop.js", () => ({ runningInLinuxDesktopApp: () => shell.linux }));
vi.mock("@tauri-apps/api/core", () => ({
  invoke: async (command: string, args?: { on: boolean }) => {
    if (command !== "graphics_mode") shell.said.push(args ? `${command} ${args.on}` : command);
    return { on: true, active: true, failed: false, fromEnv: false, ask: shell.ask };
  },
}));
const { maybeAskAboutPicture } = await import("./graphics-check.js");

function host(alive = true) {
  const launch = vi.fn();
  return { launch, screen: { alive: () => alive, launch } as unknown as ScreenHost };
}

describe("Title's question about the picture", () => {
  beforeEach(() => void Object.assign(shell, { linux: true, ask: true, said: [] }));

  it("keeps the new way only on a yes, and a no or backing out turns it off", async () => {
    const { launch, screen } = host();
    expect(await maybeAskAboutPicture(screen, "Title")).toBe(true);
    const data = launch.mock.calls[0]![1] as EndTurnConfirmData;
    expect(shell.said).toEqual([]);
    // Start, pressed at a window that shows nothing, is no yes.
    expect(data.startConfirms).toBe(false);
    data.onConfirm();
    await vi.waitFor(() => expect(shell.said).toEqual(["graphics_mode_looks_right"]));
    data.onCancel!();
    await vi.waitFor(() => expect(shell.said).toContain("set_graphics_mode false"));
  });

  it("asks nothing once answered, off Linux, or after Title has gone", async () => {
    const { launch, screen } = host();
    shell.ask = false;
    expect(await maybeAskAboutPicture(screen, "Title")).toBe(false);
    Object.assign(shell, { ask: true, linux: false });
    expect(await maybeAskAboutPicture(screen, "Title")).toBe(false);
    shell.linux = true;
    expect(await maybeAskAboutPicture({ ...host(false).screen, launch }, "Title")).toBe(false);
    expect(launch).not.toHaveBeenCalled();
  });
});
