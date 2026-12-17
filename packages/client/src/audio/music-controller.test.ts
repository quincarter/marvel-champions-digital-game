import { describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => {
  class Scene {}
  return {
    default: { Scene, Scenes: { Events: { DESTROY: "destroy" } }, Sound: { Events: { COMPLETE: "complete" } } },
  };
});
vi.mock("../session.js", () => ({
  appSession: () => ({ settings: { sound: true, reducedMotion: true, musicShuffle: false } }),
}));
vi.mock("../platform/app-volume.js", () => ({
  onMixerChange: () => () => {},
  startMixerWatch: vi.fn(),
  stopMixerWatch: vi.fn(),
}));
vi.mock("../platform/ios-audio-session.js", () => ({ applyAudioSession: vi.fn(), musicAudible: () => false }));
// No battle song to give, music folder or not: the request ends in silence without touching any audio.
vi.mock("./music-catalog.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./music-catalog.js")>()),
  battleTrackFor: () => null,
}));

const { MusicScene } = await import("./music-controller.js");

describe("downloaded music landing (#1486)", () => {
  it("never starts music that was not playing", () => {
    const music = new MusicScene();
    // A game asked for battle music, then its results screen stopped the music.
    music.playBattle({ packCode: "core" });
    music.stop(0);
    const battle = vi.spyOn(music, "playBattle");
    const title = vi.spyOn(music, "playTitle");

    music.catalogChanged();

    expect(battle).not.toHaveBeenCalled();
    expect(title).not.toHaveBeenCalled();
    expect(music.nowPlaying()).toBeNull();
  });
});
