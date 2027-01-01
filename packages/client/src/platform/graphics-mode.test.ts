import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GraphicsMode } from "./graphics-mode.js";

const shell = vi.hoisted(() => ({ answer: null as object | null, writable: true }));
vi.mock("./linux-desktop.js", () => ({ runningInLinuxDesktopApp: () => true }));
vi.mock("@tauri-apps/api/core", () => ({
  invoke: async (command: string) => {
    if (command === "set_graphics_mode" && !shell.writable) throw new Error("read-only");
    return shell.answer;
  },
}));
const { knownGraphicsMode, readGraphicsMode, saveGraphicsMode } = await import("./graphics-mode.js");

const MODE: GraphicsMode = { on: false, active: false, failed: false, fromEnv: false, ask: false };

describe("the Linux app's graphics choice", () => {
  beforeEach(() => void Object.assign(shell, { answer: MODE, writable: true }));

  it("stays fixed, before and after a press, when the shell has nowhere to keep it", async () => {
    shell.answer = null;
    await readGraphicsMode();
    expect(knownGraphicsMode()?.fixed).toBe(true);
    await saveGraphicsMode(true);
    expect(knownGraphicsMode()?.fixed).toBe(true);
  });

  it("keeps the switch where it was when a press can't be saved, until it is read again", async () => {
    await readGraphicsMode();
    shell.writable = false;
    await saveGraphicsMode(true);
    expect(knownGraphicsMode()).toEqual({ ...MODE, unsaved: true });
    await readGraphicsMode();
    expect(knownGraphicsMode()).toEqual(MODE);
  });
});
