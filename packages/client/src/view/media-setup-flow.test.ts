// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { setOlderDataAtBootForTests } from "../platform/older-data-at-boot.js";
import {
  catchUpPlan,
  defaultParts,
  MEDIA_SETUP_KEY,
  mediaSetupStillDue,
  offeredParts,
  openingLanguage,
  readMediaSetup,
} from "./media-setup-model.js";

const pack = (name: string, dir: string) => ({ name, dir, size: 10, url: "", sha256: "aa" });
const PACKS = [pack("card-art-core", "assets/card-art/bundles/cards"), pack("music-title", "music/title")];

afterEach(() => {
  vi.unstubAllGlobals();
  setOlderDataAtBootForTests(null);
  localStorage.clear();
});

describe("the first-launch flow's decisions", () => {
  it("does not count a launch's own forced settings write as an older install", () => {
    // The storage held nothing at boot; the Steam Deck launch then wrote its forced Fullscreen.
    setOlderDataAtBootForTests(false);
    localStorage.setItem("mc-settings", '{"displayMode":"fullscreen"}');
    expect(readMediaSetup().updating).toBe(false);
    localStorage.removeItem(MEDIA_SETUP_KEY);
    setOlderDataAtBootForTests(true);
    expect(readMediaSetup().updating).toBe(true);
  });

  it("opens on the language the player already chose, else the device's", () => {
    expect(openingLanguage("en", ["es-MX"], "en")).toBe("en");
    expect(openingLanguage("es", ["en-US"], "es")).toBe("es");
    expect(openingLanguage("en", ["es-MX"], undefined)).toBe("es");
  });

  it("leaves out the music where the build carries it, and the plan never fetches it", () => {
    vi.stubGlobal("__MUSIC_BUNDLED__", true);
    expect(offeredParts("en")).toEqual(["cards", "art"]);
    expect(offeredParts("es")).toEqual(["cards", "keepEnglish", "art"]);
    expect([...defaultParts("en")]).toEqual(["cards", "art"]);
    vi.stubGlobal("__ART_BUNDLED__", true);
    expect(offeredParts("en")).toEqual(["cards"]);
    const plan = catchUpPlan(PACKS, "en", new Set(), new Set(["music-title"]), ["music"]);
    expect(plan.packs.map((p) => p.name)).toEqual(["card-art-core"]);
  });

  it("is no longer due for a finished player, a Play now, or a build that carries its cards", () => {
    expect(mediaSetupStillDue({ finished: false, playNow: false })).toBe(true);
    expect(mediaSetupStillDue({ finished: true, playNow: false })).toBe(false);
    expect(mediaSetupStillDue({ finished: false, playNow: true })).toBe(false);
    vi.stubGlobal("__MEDIA_BUNDLED__", true);
    expect(mediaSetupStillDue({ finished: false, playNow: false })).toBe(false);
  });
});
