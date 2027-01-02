import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  bundlesWithoutChecksum,
  checkMediaChecksums,
  isInstallerBuild,
  musicFolderHasTracks,
  powerSheetProblems,
  strictMediaChecksums,
} from "./media-build-checks.js";

describe("musicFolderHasTracks", () => {
  it("is false with no music folder or only a README, true with a track", () => {
    const root = mkdtempSync(join(tmpdir(), "mc-music-"));
    try {
      expect(musicFolderHasTracks(root)).toBe(false);
      mkdirSync(join(root, "music"));
      writeFileSync(join(root, "music", "README.md"), "x");
      expect(musicFolderHasTracks(root)).toBe(false);
      mkdirSync(join(root, "music", "scenarios", "rhino"), { recursive: true });
      writeFileSync(join(root, "music", "scenarios", "rhino", "a.mp3"), "x");
      expect(musicFolderHasTracks(root)).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("checkMediaChecksums", () => {
  const bundles = [
    { name: "card-art-core", group: "card-art", dir: "assets/card-art/bundles/cards", sha256: "a" },
    { name: "card-art-es-fill", group: "card-art-es", dir: "assets/card-art-locales/es/bundles", sha256: undefined },
    { name: "card-art-v2", group: "card-art-v2", dir: "assets/card-art/bundles/cards-v2", sha256: undefined },
    { name: "soundtrack", group: "music", dir: "music/soundtrack" },
    { name: "art-title", group: "art", dir: "art/title" },
    { name: "art-powers", group: "art", dir: "art/powers" },
    { name: "archive", group: "archive", dir: "assets/archive" },
  ];

  it("names the bundles without a checksum, ignoring what comes with the app and groups it does not download", () => {
    expect(bundlesWithoutChecksum(bundles)).toEqual(["card-art-es-fill", "card-art-v2", "art-powers"]);
  });

  it("throws on a strict (unbundled) build and only warns otherwise", () => {
    expect(() => checkMediaChecksums(bundles, true)).toThrow(/card-art-es-fill/);
    const warn = vi.fn();
    checkMediaChecksums(bundles, false, warn);
    expect(warn).toHaveBeenCalledOnce();
    expect(() => checkMediaChecksums([bundles[0]!], true)).not.toThrow();
  });
});

describe("isInstallerBuild", () => {
  it("is true for a Tauri build or an explicit MC_INSTALLER=1", () => {
    expect(isInstallerBuild({ TAURI_ENV_PLATFORM: "windows" })).toBe(true);
    expect(isInstallerBuild({ MC_INSTALLER: "1" })).toBe(true);
  });

  it("is false for a plain build, even without card art", () => {
    expect(isInstallerBuild({ MC_CARD_ART: "none" })).toBe(false);
    expect(isInstallerBuild({ TAURI_ENV_PLATFORM: "" })).toBe(false);
  });
});

describe("strictMediaChecksums", () => {
  it("fails only an installer shipped without its cards, and never a media test preview", () => {
    expect(strictMediaChecksums(true, { TAURI_ENV_PLATFORM: "linux" })).toBe(true);
    expect(strictMediaChecksums(false, { TAURI_ENV_PLATFORM: "linux" })).toBe(false);
    expect(strictMediaChecksums(true, {})).toBe(false);
    expect(strictMediaChecksums(true, { MC_INSTALLER: "1", MC_MEDIA_PREVIEW: "1" })).toBe(false);
  });
});

describe("powerSheetProblems", () => {
  it("finds none in the art of this checkout, where it has been fetched", () => {
    expect(powerSheetProblems(fileURLToPath(new URL("../../../", import.meta.url)))).toEqual([]);
  });

  it("names a sheet that is missing, one cut short, and one of another size", () => {
    const root = mkdtempSync(join(tmpdir(), "mc-powers-"));
    try {
      expect(powerSheetProblems(root)).toEqual([]);
      mkdirSync(join(root, "art", "powers"), { recursive: true });
      writeFileSync(join(root, "art", "powers", "SOURCE.md"), "x");
      expect(powerSheetProblems(root)).toEqual([]);
      writeFileSync(join(root, "art", "powers", "thor.webp"), Buffer.alloc(30));
      writeFileSync(join(root, "art", "powers", "venom.webp"), Buffer.alloc(3));
      const problems = powerSheetProblems(root);
      expect(problems).toContain("thor.webp is 1x1, not 3960x3942");
      expect(problems).toContain("storm-sky.webp is missing");
      expect(problems).toContain("venom.webp is cut short");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
