import { describe, expect, it } from "vitest";
import { DOSSIER_SEEN_KEY, dossierSeen, rememberDossierSeen } from "./dossier-seen.js";

function memory(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

describe("dossierSeen", () => {
  it("keeps each run's tabs apart", () => {
    const storage = memory();
    rememberDossierSeen("run-a", "log", 3, storage);
    rememberDossierSeen("run-a", "overview", 2, storage);
    rememberDossierSeen("run-b", "log", 1, storage);
    expect(dossierSeen("run-a", "log", storage)).toBe(3);
    expect(dossierSeen("run-a", "overview", storage)).toBe(2);
    expect(dossierSeen("run-a", "heroes", storage)).toBe(0);
    expect(dossierSeen("run-b", "log", storage)).toBe(1);
  });

  it("drops the runs opened longest ago", () => {
    const storage = memory();
    for (let run = 0; run < 70; run++) rememberDossierSeen(`run-${run}`, "log", 1, storage);
    expect(Object.keys(JSON.parse(storage.getItem(DOSSIER_SEEN_KEY)!))).toHaveLength(60);
    expect(dossierSeen("run-0", "log", storage)).toBe(0);
    expect(dossierSeen("run-69", "log", storage)).toBe(1);
  });

  it("reads a broken or missing store as nothing seen", () => {
    for (const text of ["nonsense", "[]", "null", '{"run":null}', '{"run":{"log":"x"}}'])
      expect(dossierSeen("run", "log", memory({ [DOSSIER_SEEN_KEY]: text })), text).toBe(0);
    expect(dossierSeen("run", "log", null)).toBe(0);
  });
});
