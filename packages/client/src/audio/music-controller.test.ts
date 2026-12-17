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

// The shuffle's pool: the earned songs, as the catalog has them now. A test swaps it for the catalog after a download.
let earned: { key: string; url: string }[] = [];
vi.mock("../view/music-player.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../view/music-player.js")>()),
  earnedSongsOf: () => earned.map((track) => ({ id: track.key, title: track.key, where: "", track })),
}));

const { MusicScene } = await import("./music-controller.js");

/** A scene with Phaser's loader and sound manager stood in for: a requested song loads and never finishes loading. */
function sceneWithoutAudio() {
  const music = new MusicScene();
  const loads = vi.fn();
  const adds = vi.fn();
  Object.assign(music, {
    cache: { audio: { exists: () => false } },
    load: { audio: loads, once: vi.fn(), isLoading: () => true, start: vi.fn() },
    sound: { add: adds },
  });
  return { music, loads, adds };
}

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

  it("draws the shuffle's round still to come again from the new catalog", () => {
    const keys = ["music/a.mp3", "music/b.mp3", "music/c.mp3", "music/d.mp3"];
    // Bundled, then downloaded: the same songs at the media folder's URLs.
    earned = keys.map((key) => ({ key, url: `/${key}` }));
    const { music, loads, adds } = sceneWithoutAudio();
    music.next();
    const first = music.nowPlaying();
    expect(first?.url.startsWith("/music/")).toBe(true);

    earned = keys.map((key) => ({ key, url: `http://mcmedia.localhost/${key}` }));
    const loadsBefore = loads.mock.calls.length;
    music.catalogChanged();
    // Nothing starts or loads on its own.
    expect(music.nowPlaying()).toBe(first);
    expect(loads.mock.calls.length).toBe(loadsBefore);
    expect(adds).not.toHaveBeenCalled();

    // The next song comes from the new catalog, not from the round drawn before the download.
    music.next();
    const second = music.nowPlaying();
    expect(second?.key).not.toBe(first?.key);
    expect(second?.url.startsWith("http://mcmedia.localhost/music/")).toBe(true);
    expect(loads).toHaveBeenLastCalledWith(second?.key, second?.url);
  });
});
