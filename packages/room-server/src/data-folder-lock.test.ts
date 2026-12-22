import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { lockDataFolder } from "./data-folder-lock.js";

describe("the data folder's lock", () => {
  it("is one server's at a time, and free again once that one has stopped", () => {
    const dir = mkdtempSync(join(tmpdir(), "mc-lock-"));
    const file = join(dir, "running.lock");
    try {
      const first = lockDataFolder(file)!;
      expect(lockDataFolder(file)).toBeNull();
      first.release();
      const second = lockDataFolder(file);
      expect(second).not.toBeNull();
      second!.release();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("does not keep a server from starting where nothing can be locked", () => {
    expect(lockDataFolder(join(tmpdir(), "mc-no-such-folder", "running.lock"))).not.toBeNull();
  });
});
