import { describe, expect, it } from "vitest";
import { abandonedRunFolders } from "./e2e-run-folders.js";

const HOUR = 60 * 60 * 1000;
const NOW = 1_000 * HOUR;

describe("abandonedRunFolders", () => {
  it("picks only a run folder more than a day old", () => {
    const entries = [
      { name: "mc-e2e-run-old", changedAt: NOW - 25 * HOUR },
      { name: "mc-e2e-run-live", changedAt: NOW - HOUR },
      { name: "mc-e2e-run-a-day", changedAt: NOW - 24 * HOUR },
    ];
    expect(abandonedRunFolders(entries, NOW)).toEqual(["mc-e2e-run-old"]);
  });

  it("leaves everything else in the shared temp folder alone, however old", () => {
    const names = ["mc-e2e.lock", "playwright_chromiumdev_profile-abc", "mc-e2e-packs-abc", "claude"];
    expect(
      abandonedRunFolders(
        names.map((name) => ({ name, changedAt: 0 })),
        NOW,
      ),
    ).toEqual([]);
  });
});
