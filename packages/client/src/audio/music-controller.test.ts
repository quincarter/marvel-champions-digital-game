import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Settings } from "../settings.js";

vi.mock("phaser", () => {
  class Scene {}
  return {
    default: { Scene, Scenes: { Events: { DESTROY: "destroy" } }, Sound: { Events: { COMPLETE: "complete" } } },
  };
});
const settings = { sound: true, reducedMotion: true, musicShuffle: false, effectsVolume: 100 };
vi.mock("../session.js", () => ({
  appSession: () => ({ settings }),
}));
vi.mock("../platform/app-volume.js", () => ({
  onMixerChange: () => () => {},
  startMixerWatch: vi.fn(),
  stopMixerWatch: vi.fn(),
}));
// The Linux app's shell, when a test plays through it.
let shell: { has: () => boolean; add: () => unknown } | null = null;
vi.mock("./native-audio.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./native-audio.js")>()),
  nativeAudio: () => shell,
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

const { ANIMATION_SOUNDS, animationSoundFiles } = await import("../view/animation-sounds.js");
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

describe("the music of a result", () => {
  it("goes on when the same result is shown again, and is picked anew after other music", () => {
    const { music, loads } = sceneWithoutAudio();
    music.playOutcome("rhino", "loss");
    expect(loads).toHaveBeenCalledTimes(1);
    const pick = vi.spyOn(Math, "random");
    music.playOutcome("rhino", "loss");
    expect(pick).not.toHaveBeenCalled();
    expect(loads).toHaveBeenCalledTimes(1);
    music.playBattle({ packCode: "core" });
    music.playOutcome("rhino", "loss");
    expect(pick).toHaveBeenCalled();
    pick.mockRestore();
  });
});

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

describe("the table animations' sounds (#659)", () => {
  /** A scene whose files are all loaded, or none, and the voices it plays. */
  function sceneWithAudio(loaded = true) {
    const { music, loads } = sceneWithoutAudio();
    const voices: { play: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn>; complete: () => void }[] = [];
    const add = vi.fn((_key: string, _config: { volume?: number }) => {
      let complete = (): void => {};
      const voice = {
        play: vi.fn(),
        destroy: vi.fn(),
        once: (_event: string, listener: () => void) => (complete = listener),
        complete: () => complete(),
      };
      voices.push(voice);
      return voice;
    });
    const fade = vi.fn((tween: { onComplete: () => void }) => tween.onComplete());
    Object.assign(music, {
      cache: { audio: { exists: () => loaded } },
      sound: { add },
      tweens: { add: fade, killTweensOf: vi.fn() },
    });
    return { music, loads, add, voices, fade };
  }

  beforeEach(() => Object.assign(settings, { sound: true, reducedMotion: false, effectsVolume: 100 }));

  it("plays at the Effects volume, and lets go of the sound when it ends", () => {
    settings.effectsVolume = 50;
    const { music, add, voices } = sceneWithAudio();

    const stop = music.playAnimationSound("event-strike");

    expect(add).toHaveBeenCalledWith("sfx:event-strike", { volume: 0.35 });
    expect(voices[0]?.play).toHaveBeenCalledOnce();
    voices[0]?.complete();
    expect(voices[0]?.destroy).toHaveBeenCalledOnce();
    // A skip that comes after the sound ended has nothing to stop.
    stop();
    expect(voices[0]?.destroy).toHaveBeenCalledOnce();
  });

  it("is cut short, with a fade, when its animation is skipped", () => {
    const { music, voices, fade } = sceneWithAudio();
    music.playAnimationSound("mat-roll")();
    // From the level it was given, never the sound's own reading, which can say full volume (#1018).
    expect(fade).toHaveBeenCalledWith(expect.objectContaining({ volume: { from: 0.7, to: 0 } }));
    expect(voices[0]?.destroy).toHaveBeenCalledOnce();
  });

  it("keeps a skipped sound on, silent, until the Linux app's shell has played the fade", () => {
    const { music } = sceneWithAudio();
    const voice = { play: vi.fn(), once: vi.fn(), destroy: vi.fn() };
    const later = vi.fn((_delay: number, _then: () => void) => {});
    Object.assign(music, { time: { delayedCall: later } });
    shell = { has: () => true, add: () => voice };
    try {
      music.playAnimationSound("mat-roll")();
    } finally {
      shell = null;
    }
    expect(voice.destroy).not.toHaveBeenCalled();

    // The shell plays 80 ms behind, and hears of a volume up to 40 ms late.
    const [delay, then] = later.mock.calls[0]!;
    expect(delay).toBeGreaterThan(120);
    then();
    expect(voice.destroy).toHaveBeenCalledOnce();
  });

  it.each([{ sound: false }, { reducedMotion: true }])("is silent with %o", (quiet) => {
    Object.assign(settings, quiet);
    const { music, add } = sceneWithAudio();
    music.playAnimationSound("lunge")();
    expect(add).not.toHaveBeenCalled();
  });

  it("never plays late: a file still loading is fetched, and that moment stays silent once it arrives", () => {
    const { music, add, loads } = sceneWithAudio(false);
    const arrived: (() => void)[] = [];
    Object.assign(music.load, { once: (_event: string, listener: () => void) => arrived.push(listener) });
    music.playAnimationSound("token-lands");
    expect(loads).toHaveBeenCalledWith("sfx:token-lands", expect.stringContaining("token-lands"));

    Object.assign(music.cache.audio, { exists: () => true });
    for (const listener of arrived) listener();
    expect(add).not.toHaveBeenCalled();
  });

  it("stays silent until the browser lets sound out, so nothing piles up for the first press", () => {
    const { music, add } = sceneWithAudio();
    const context = { state: "suspended" };
    Object.assign(music.sound, { context });
    music.playAnimationSound("threat-added");
    expect(add).not.toHaveBeenCalled();

    context.state = "running";
    music.playAnimationSound("token-lands");
    expect(add).toHaveBeenCalledOnce();
  });

  it("loads every take ahead of time, or as soon as Sound is turned on", () => {
    const { music, loads } = sceneWithAudio(false);
    const files = ANIMATION_SOUNDS.flatMap(animationSoundFiles).map((file) => `sfx:${file}`);
    settings.sound = false;
    music.prepareAnimationSounds();
    expect(loads).not.toHaveBeenCalled();

    // Pause hands over the new settings before the session has them.
    music.syncSettings({ ...settings, sound: true, musicVolume: 100 } as Settings);
    expect(loads.mock.calls.map(([key]) => key)).toEqual(files);
  });

  it("loads none of them for a table that never asked", () => {
    const { music, loads } = sceneWithAudio(false);
    music.syncSettings({ ...settings, sound: true, musicVolume: 100 } as Settings);
    expect(loads).not.toHaveBeenCalled();
  });
});
