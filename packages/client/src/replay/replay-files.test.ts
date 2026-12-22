import { describe, expect, it, vi } from "vitest";

const deliverTextFile = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../save-data/file-transfer.js", () => ({ deliverTextFile, pickFile: vi.fn() }));
vi.mock("./replay-host.js", () => ({ ReplayHost: class {}, WorkerReplayBackend: class {} }));

const { deliverReplayFile, replayAccept } = await import("./replay-files.js");

const ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel 10; wv) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36";

describe("replay files on Android", () => {
  it("offers every file in Android's picker, which has no type for a replay and would gray it out", () => {
    expect(replayAccept("capacitor", ANDROID)).toBe("");
    expect(replayAccept("web", ANDROID)).toBe("");
  });

  it("names the replay's extension everywhere else", () => {
    expect(replayAccept("web", WINDOWS)).toContain(".mcreplay");
    expect(replayAccept("tauri", WINDOWS)).toContain(".mcreplay");
  });

  it("isn't handed out as text, which Android's Save dialog would name .mcreplay.txt", async () => {
    await deliverReplayFile(new TextEncoder().encode("MCREPLAY1\nabc\n"), "rhino.mcreplay");
    expect(deliverTextFile).toHaveBeenCalledWith(
      "rhino.mcreplay",
      "MCREPLAY1\nabc\n",
      "application/octet-stream",
      expect.objectContaining({ extension: "mcreplay" }),
    );
  });
});
