import { afterEach, describe, expect, it, vi } from "vitest";
import { mediaBundled, partBundled } from "./media-bundled.js";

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
    expect(partBundled("music", "en")).toBe(true);
    expect(partBundled("cards", "en")).toBe(true);
    expect(partBundled("cards", "es")).toBe(false);
  });
});
