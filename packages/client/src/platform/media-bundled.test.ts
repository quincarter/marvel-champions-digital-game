import { afterEach, describe, expect, it, vi } from "vitest";
import { anyMediaDownloadable, mediaBundled, partBundled } from "./media-bundled.js";

afterEach(() => vi.unstubAllGlobals());

describe("what the installer carries", () => {
  it("carries nothing where the define is absent or false", () => {
    expect(mediaBundled()).toBe(false);
    vi.stubGlobal("__MEDIA_BUNDLED__", false);
    expect(partBundled("music", "en")).toBe(false);
  });

  it("carries the music and its own languages' cards where the build bundles media", () => {
    vi.stubGlobal("__MEDIA_BUNDLED__", true);
    vi.stubGlobal("__CARD_LANGS__", "en");
    expect(mediaBundled()).toBe(true);
    expect(partBundled("cards", "en")).toBe(true);
    expect(partBundled("cards", "es")).toBe(false);
    expect(partBundled("music", "en")).toBe(false);
  });

  it("carries the art on its own flag", () => {
    expect(partBundled("art", "en")).toBe(false);
    vi.stubGlobal("__ART_BUNDLED__", true);
    expect(partBundled("art", "es")).toBe(true);
  });

  it("splits the cards from the music: each part is carried on its own", () => {
    vi.stubGlobal("__MUSIC_BUNDLED__", true);
    expect(partBundled("music", "en")).toBe(true);
    expect(partBundled("cards", "en")).toBe(false);
    expect(anyMediaDownloadable()).toBe(true);
    vi.stubGlobal("__MEDIA_BUNDLED__", true);
    vi.stubGlobal("__ART_BUNDLED__", true);
    vi.stubGlobal("__CARD_LANGS__", "en");
    expect(anyMediaDownloadable()).toBe(false);
    vi.stubGlobal("__MUSIC_BUNDLED__", false);
    expect(anyMediaDownloadable()).toBe(true);
  });
});
