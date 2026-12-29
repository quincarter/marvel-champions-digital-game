/**
 * Background music playback and transition management.
 *
 * Runs as a persistent, non-rendering Phaser Scene (`MusicScene`, registered with
 * `SCENES.music`) so its loader, tweens, and sound instances are never destroyed
 * by scene transitions (`Title` → `ScenarioSelect` → `Board` → `GameOver`).
 *
 * Responsibilities:
 *  - Lazy-loading audio tracks on demand into `game.cache.audio`.
 *  - Looping playback with smooth cross-fades between tracks.
 *  - Browser autoplay policy handling (Phaser WebAudioSoundManager queues sound until unlocked).
 *  - Syncing mute state with `settings.sound`.
 *  - Shuffling the songs earned in Extras (#191, `settings.musicShuffle` or the music player's Shuffle), one after
 *    another, in place of each screen's own music; and telling the music button when a song starts.
 */

import Phaser from "phaser";
import type { Settings } from "../settings.js";
import { appSession } from "../session.js";
import { SCENES } from "../scenes/keys.js";
import {
  MUSIC_CATALOG,
  battleTrackFor,
  outcomeTrackFor,
  titleTrackFor,
  type Track,
  finaleTrackFor,
  interludeToStart,
  pickTrack,
  villainTracksFor,
} from "./music-catalog.js";
import { extras } from "../progression/progression.js";
import { earnedSongsOf, musicGainOf, nextShuffled } from "../view/music-player.js";
import {
  ANIMATION_SOUNDS,
  ANIMATION_SOUND_VOLUME,
  AnimationSoundTakes,
  animationSoundFiles,
  type AnimationSound,
} from "../view/animation-sounds.js";
import { SOUND_EFFECT_VOLUME, type SoundEffect } from "../view/sound-effects.js";
import { onMixerChange, startMixerWatch, stopMixerWatch } from "../platform/app-volume.js";
import { VoiceLevels, fadeOf } from "./voice-level.js";
import { onAppBackgroundChange } from "../platform/app-background.js";
import { NativeSound, nativeAudio, nativeAudioPending, setNativeMuted } from "./native-audio.js";
import { applyAudioSession, musicAudible } from "../platform/ios-audio-session.js";
import extrasUnlockedUrl from "./sfx/extras-unlocked.mp3?url";
import achievementUnlockedUrl from "./sfx/achievement-unlocked.mp3?url";
import handRefillUrl from "./sfx/hand-refill.mp3?url";
import basicAttackUrl from "./sfx/basic-attack.mp3?url";
import basicThwartUrl from "./sfx/basic-thwart.mp3?url";
import cardPlayedUrl from "./sfx/card-played.mp3?url";
import spellCastUrl from "./sfx/spell-cast.mp3?url";
import cloakOfLevitationUrl from "./sfx/cloak-of-levitation.mp3?url";
import shieldTossUrl from "./sfx/shield-toss.mp3?url";
import versusWhooshUrl from "./sfx/versus-whoosh.mp3?url";
import roomEnterUrl from "./sfx/room-enter.mp3?url";
import chatMessageUrl from "./sfx/chat-message.mp3?url";

/** A sound that is playing: Phaser's Web Audio one, or the Linux app's native one (`native-audio.ts`). */
type Voice = Phaser.Sound.BaseSound | NativeSound;

/** The longest one sound effect holds the next back. */
const EFFECT_GAP_MAX_MS = 600;

const SOUND_EFFECT_URLS: Readonly<Record<SoundEffect, string>> = {
  "extras-unlocked": extrasUnlockedUrl,
  "achievement-unlocked": achievementUnlockedUrl,
  "hand-refill": handRefillUrl,
  "basic-attack": basicAttackUrl,
  "basic-thwart": basicThwartUrl,
  "card-played": cardPlayedUrl,
  "spell-cast": spellCastUrl,
  "cloak-of-levitation": cloakOfLevitationUrl,
  "shield-toss": shieldTossUrl,
  "versus-whoosh": versusWhooshUrl,
  "room-enter": roomEnterUrl,
  "chat-message": chatMessageUrl,
};

/**
 * The table animations' sounds, by file name (`view/animation-sounds.ts`). Never inlined, as Vite does with the
 * smallest: the loaders want a file.
 */
const ANIMATION_SOUND_URLS = new Map(
  Object.entries(
    import.meta.glob<string>("./sfx/animations/*.mp3", { eager: true, query: "?url&no-inline", import: "default" }),
  ).map(([path, url]) => [path.replace(/^.*\/(.+)\.mp3$/, "$1"), url]),
);

/** How long a stopped animation sound takes to fade, so a skipped animation goes quiet without a click. */
const ANIMATION_SOUND_FADE_MS = 60;
/**
 * How long the Linux app then keeps it on, silent. Its shell plays an effect 80 ms behind and hears of a new volume at
 * most every 40 ms, and stopping drops what is still to play: stopped with the fade, it would end partway down.
 */
const NATIVE_ANIMATION_SOUND_TAIL_MS = 150;

/** Default BGM volume when unmuted (0.0 to 1.0). Sits cleanly under UI sound. */
export const DEFAULT_MUSIC_VOLUME = 0.45;

/** Crossfade duration in milliseconds (skipped if reduced motion is on). */
const CROSSFADE_DURATION_MS = 800;

function animationSoundUrl(file: string): string {
  const url = ANIMATION_SOUND_URLS.get(file);
  if (!url) throw new Error(`No animation sound file ${file}.mp3`);
  return url;
}

export interface MusicController {
  playTitle(): void;
  /**
   * The catalog changed (downloaded music landed, #1486): what plays next comes from the new one. It never starts music
   * that was not playing: a screen that stopped the music (a result with no song of its own) stays quiet.
   */
  catalogChanged?(): void;
  playBattle(context: {
    readonly scenarioId?: string | undefined;
    readonly campaignId?: string | undefined;
    readonly packCode?: string | undefined;
  }): void;
  playOutcome(scenarioId: string, result: "win" | "loss" | "conceded", packCode?: string): void;
  /**
   * A campaign issue's opener: the theme of the villain about to be fought (`villainTracksFor`), carried on through
   * Setup into the game. Leaves whatever is playing alone when that villain has no battle music yet.
   */
  playVillainTheme(scenarioId: string): void;
  /** Setup: title music, unless `scenarioId`'s own theme is already up (an issue opener started it) — then that. */
  playSetup(scenarioId: string | undefined): void;
  /** The Finale screen: the campaign's `finale` track; keeps the current track when the campaign has none. */
  playFinale(campaignId: string): void;
  /**
   * The between-scenario campaign screens (Briefing, Rewind, Run, Dossier): the campaign's `interlude` track, started
   * once and carried across those screens. Leaves what is playing alone when the campaign has none.
   */
  playInterlude(campaignId: string): void;
  /**
   * Extras' jukebox and the music player: one chosen track, looped until another screen asks for its own music. With
   * shuffle on, the shuffle goes on from it instead.
   */
  playTrack(track: Track): void;
  /** The track the jukebox or the music player was last asked for, while it is still the one playing; else null. */
  jukeboxKey(): string | null;
  /** The music player's Next: the next earned song, shuffled. */
  next(): void;
  /** The song playing now (or loading to play next), or null in silence. */
  nowPlaying(): Track | null;
  /** Whether the player paused the music (#243): it stays paused, across songs and screens, until resumed. */
  paused(): boolean;
  /** Pauses the music where it is; a song that starts while paused waits, paused, at its start. */
  pause(): void;
  /** Picks the music up where it was paused. */
  resume(): void;
  /** Calls `listener` when the music pauses or resumes on its own (the master volume muted or unmuted). */
  onPauseChange(listener: () => void): () => void;
  /** How far into the playing song, in seconds, for the expanded player's progress bar; null in silence. */
  progress(): { readonly seek: number; readonly duration: number } | null;
  /** Calls `listener` each time a song starts; returns the way to stop. */
  onTrackStart(listener: (track: Track) => void): () => void;
  /** A sound effect over the music (`view/sound-effects.ts`), loaded on first use; muted with the music. */
  playEffect(effect: SoundEffect): void;
  /** Several, one after another: each starts as the one before it ends (or `EFFECT_GAP_MAX_MS` in, for a long one). */
  playEffects(effects: readonly SoundEffect[]): void;
  /** Loads the table animations' sounds (`view/animation-sounds.ts`). A table that animates calls it as it opens. */
  prepareAnimationSounds(): void;
  /**
   * One of the table animations' sounds, right now. Returns the way to cut it short, for an animation that is skipped.
   * Silent with Sound off, under reduced motion (the movement it belongs to does not play), and while its file is
   * still loading or the browser still waits for a first press, since a late one would land on the wrong moment.
   */
  playAnimationSound(sound: AnimationSound): () => void;
  syncSettings(settings: Settings): void;
  stop(fadeDurationMs?: number): void;
}

export class MusicScene extends Phaser.Scene implements MusicController {
  #currentSound: Voice | null = null;
  #currentKey: string | null = null;
  #targetKey: string | null = null;
  #lastTitleKey: string | null = null;
  #targetTrack: Track | null = null;
  #mode: "title" | "battle" | "outcome" | "interlude" | "finale" | "jukebox" | "shuffle" | "stopped" = "stopped";
  #targetVolume = DEFAULT_MUSIC_VOLUME;
  #shuffleOn = false;
  #paused = false;
  /** Paused because the computer's master volume was muted, so unmuting picks the music up again (#243). */
  #pausedForMute = false;
  /** Paused because the Android app went to the background; it plays again when the app comes back. */
  #pausedForBackground = false;
  /** The shuffle's songs still to come this round. */
  #queue: Track[] = [];
  /** The current screen's own music request, made again when shuffle is turned off. */
  #ambient: (() => void) | null = null;
  readonly #listeners = new Set<(track: Track) => void>();
  readonly #pauseListeners = new Set<() => void>();
  /** A table that animates has opened: its sounds load, now or when Sound is turned on. */
  #animationSoundsWanted = false;
  readonly #animationTakes = new AnimationSoundTakes();
  /** The level last set on each song, so a fade never reads a fresh sound's own volume (#1018, `voice-level.ts`). */
  readonly #levels = new VoiceLevels<Voice>();

  constructor() {
    super(SCENES.music);
  }

  create(): void {
    // Nothing here is drawn, and saying so matters: `McTextInput` hides its DOM field under any *visible* scene
    // running above its own, and this one runs above every screen for the whole session (`ui/widgets.ts`).
    this.sys.setVisible(false);
    // Phaser pauses every sound while the page is out of focus; the music keeps playing behind another window, as a
    // game's does, and the music player's Pause is the way to stop it (#243).
    this.sound.pauseOnBlur = false;
    // In the Windows app, muting the computer's master volume pauses the music, and unmuting resumes it unless the
    // player paused it themselves in the meantime. The shell tells the page when it changes; nothing here polls.
    const stopFollowing = onMixerChange(({ muted }) => this.#followMasterMute(muted));
    this.events.once(Phaser.Scenes.Events.DESTROY, stopFollowing);
    // On Android the music pauses while the app is in the background and plays again when it comes back.
    const stopBackground = onAppBackgroundChange((background) => this.#followBackground(background));
    this.events.once(Phaser.Scenes.Events.DESTROY, stopBackground);
    appSession().music = this;
    this.#shuffleOn = appSession().settings.musicShuffle;
    this.syncSettings(appSession().settings);
    // The sound effects are small (a few hundred KB in all): load them now, so the first punch or deal of a session is
    // not late while its file loads and decodes (the owner, 2026-10-17: "a bit delayed").
    for (const effect of Object.keys(SOUND_EFFECT_URLS) as SoundEffect[])
      this.#fetch(`sfx:${effect}`, SOUND_EFFECT_URLS[effect]);
  }

  catalogChanged(): void {
    // Every request reads `MUSIC_CATALOG` as it is then, so the next song is already the new catalog's. The shuffle's
    // round still to come was drawn from the old one: draw it again, with any song the download added.
    this.#queue = [];
  }

  playTitle(): void {
    this.#ambient = () => this.playTitle();
    if (this.#shuffleAmbient()) return;
    this.#title();
  }

  #title(): void {
    if (this.#mode === "title" && (this.#currentSound?.isPlaying || this.#targetKey !== null)) {
      return;
    }
    this.#mode = "title";
    const track = titleTrackFor(MUSIC_CATALOG, this.#lastTitleKey);
    if (track) {
      this.#lastTitleKey = track.key;
      this.#requestTrack(track);
    } else {
      this.stop();
    }
  }

  playBattle(context: {
    readonly scenarioId?: string | undefined;
    readonly campaignId?: string | undefined;
    readonly packCode?: string | undefined;
  }): void {
    this.#ambient = () => this.playBattle(context);
    if (this.#shuffleAmbient()) return;
    // An issue opener already started this villain's theme: keep it rather than cutting to another pick.
    if (context.scenarioId && this.#isPlayingOneOf(villainTracksFor(MUSIC_CATALOG, context.scenarioId))) {
      this.#mode = "battle";
      return;
    }
    this.#mode = "battle";
    const track = battleTrackFor(MUSIC_CATALOG, context);
    if (track) {
      this.#requestTrack(track);
    } else {
      this.stop();
    }
  }

  /** The result `playOutcome` last played for. */
  #outcomeHeard = "";

  playOutcome(scenarioId: string, result: "win" | "loss" | "conceded", packCode?: string): void {
    // A lost campaign issue shows its result on the table, then again on Game over: the song goes on.
    const heard = `${scenarioId} ${result}`;
    if (this.#mode === "outcome" && this.#outcomeHeard === heard && this.#targetKey !== null) return;
    this.#outcomeHeard = heard;
    this.#mode = "outcome";
    const track = outcomeTrackFor(MUSIC_CATALOG, scenarioId, result, Math.random, packCode);
    if (track) {
      this.#requestTrack(track);
    } else {
      this.stop();
    }
  }

  playVillainTheme(scenarioId: string): void {
    const tracks = villainTracksFor(MUSIC_CATALOG, scenarioId);
    if (tracks.length === 0) return;
    this.#mode = "battle";
    if (this.#isPlayingOneOf(tracks)) return;
    const track = pickTrack(tracks, null);
    if (track) this.#requestTrack(track);
  }

  playSetup(scenarioId: string | undefined): void {
    this.#ambient = () => this.playSetup(scenarioId);
    if (scenarioId && this.#isPlayingOneOf(villainTracksFor(MUSIC_CATALOG, scenarioId))) return;
    if (this.#shuffleAmbient()) return;
    this.#title();
  }

  /** Whether one of `tracks` is playing now, or is the one being loaded to play next. */
  #isPlayingOneOf(tracks: readonly Track[]): boolean {
    return this.#targetKey !== null && tracks.some((track) => track.key === this.#targetKey);
  }

  playFinale(campaignId: string): void {
    const track = finaleTrackFor(MUSIC_CATALOG, campaignId);
    if (!track) return;
    this.#mode = "finale";
    this.#requestTrack(track);
  }

  playInterlude(campaignId: string): void {
    this.#ambient = () => this.playInterlude(campaignId);
    if (this.#shuffleAmbient()) return;
    const track = interludeToStart(MUSIC_CATALOG, campaignId, this.#targetKey);
    if (!track) {
      // Already up (or the box has none): only take the mode over when it is already the interlude playing.
      if (this.#targetKey !== null && this.#mode !== "interlude") {
        const own = MUSIC_CATALOG.campaigns.get(campaignId)?.interlude ?? [];
        if (own.some((t) => t.key === this.#targetKey)) this.#mode = "interlude";
      }
      return;
    }
    this.#mode = "interlude";
    this.#requestTrack(track);
  }

  /**
   * Milliseconds until the shuffled song that is playing ends, or null. Phaser notices a finished sound in its own
   * update, so a sleeping loop (`router/loop-sleep.ts`) wakes by then and the next song starts with no gap.
   */
  msUntilTrackEnd(): number | null {
    const sound = this.#currentSound as { isPlaying?: boolean; duration?: number; seek?: number } | null;
    if (!sound || this.#paused || this.#mode !== "shuffle") return null;
    if (!sound.isPlaying || typeof sound.duration !== "number" || typeof sound.seek !== "number") return null;
    return Math.max(0, (sound.duration - sound.seek) * 1000);
  }

  playTrack(track: Track): void {
    this.#mode = this.#shuffleOn ? "shuffle" : "jukebox";
    this.#queue = this.#queue.filter((queued) => queued.key !== track.key);
    this.#requestTrack(track);
  }

  jukeboxKey(): string | null {
    return this.#mode === "jukebox" || this.#mode === "shuffle" ? this.#targetKey : null;
  }

  next(): void {
    this.#mode = this.#shuffleOn ? "shuffle" : "jukebox";
    this.#advance();
  }

  nowPlaying(): Track | null {
    return this.#targetTrack;
  }

  paused(): boolean {
    return this.#paused;
  }

  #followMasterMute(muted: boolean | null): void {
    if (muted === null) return;
    if (muted && !this.#paused) {
      // Set first: a pause for the mute keeps the watcher, which is how the unmute is heard.
      this.#pausedForMute = true;
      this.pause();
      for (const listener of this.#pauseListeners) listener();
    } else if (!muted && this.#pausedForMute) {
      this.#pausedForMute = false;
      if (this.#paused) {
        this.resume();
        for (const listener of this.#pauseListeners) listener();
      }
    }
  }

  #followBackground(background: boolean): void {
    if (background && !this.#paused) {
      this.#pausedForBackground = true;
      this.pause();
      for (const listener of this.#pauseListeners) listener();
    } else if (!background && this.#pausedForBackground) {
      this.#pausedForBackground = false;
      // Unless something else paused it meanwhile (the player cannot, from the background).
      if (this.#paused && !this.#pausedForMute) {
        this.resume();
        for (const listener of this.#pauseListeners) listener();
      }
    }
  }

  onPauseChange(listener: () => void): () => void {
    this.#pauseListeners.add(listener);
    return () => this.#pauseListeners.delete(listener);
  }

  pause(): void {
    this.#paused = true;
    if (this.#currentSound?.isPlaying) this.#currentSound.pause();
    // The player paused it: nothing to watch until it plays again.
    if (!this.#pausedForMute) stopMixerWatch();
    this.#syncAudioSession();
  }

  resume(): void {
    this.#paused = false;
    // The player chose to play while muted: unmuting later has nothing to resume.
    this.#pausedForMute = false;
    this.#syncAudioSession();
    if (this.#currentSound?.isPaused) this.#currentSound.resume();
    startMixerWatch();
  }

  /**
   * WebKit's audio session follows the music (#1085, `platform/ios-audio-session.ts`): `"playback"`, heard over an
   * iPhone's silent switch and pausing another app's audio (the owner, 2026-11-30), only while a song is meant to be
   * heard (sound on, not paused or stopped); `"ambient"` otherwise, so a paused, stopped or muted game holds nothing
   * back from other apps. In the background the iOS app plays nothing at all: it has no background audio mode
   * (`ios/App/App/Info.plist`), so iOS suspends its web view.
   */
  #syncAudioSession(soundOn: boolean = appSession().settings.sound): void {
    applyAudioSession(musicAudible({ soundOn, paused: this.#paused, stopped: this.#mode === "stopped" }));
  }

  progress(): { readonly seek: number; readonly duration: number } | null {
    // `seek` is on both of Phaser's real sound classes (Web Audio and HTML5), not on `BaseSound`.
    const sound = this.#currentSound as (Voice & { readonly seek?: number }) | null;
    if (!sound?.isPlaying && !sound?.isPaused) return null;
    return { seek: sound.seek ?? 0, duration: sound.duration };
  }

  playEffect(effect: SoundEffect): void {
    this.playEffects([effect]);
  }

  playEffects(effects: readonly SoundEffect[]): void {
    const [effect, ...rest] = effects;
    if (!effect || !appSession().settings.sound) return;
    const key = `sfx:${effect}`;
    const play = (): void => {
      const level = musicGainOf(appSession().settings.effectsVolume, SOUND_EFFECT_VOLUME[effect]);
      const sound = this.#add(key, { volume: level });
      sound.once(Phaser.Sound.Events.COMPLETE, () => sound.destroy());
      sound.play();
      // The next one comes in as this one ends, or sooner for a long one: the card, then its attack.
      if (rest.length > 0) {
        const gap = sound.duration > 0 ? Math.min(EFFECT_GAP_MAX_MS, sound.duration * 1000) : EFFECT_GAP_MAX_MS;
        this.time.delayedCall(gap, () => this.playEffects(rest));
      }
    };
    if (this.#loaded(key)) {
      play();
      return;
    }
    // Still loading from `create`'s preload: play it the moment it arrives.
    this.#fetch(key, SOUND_EFFECT_URLS[effect], play);
  }

  prepareAnimationSounds(): void {
    this.#animationSoundsWanted = true;
    if (appSession().settings.sound) this.#loadAnimationSounds();
  }

  #loadAnimationSounds(): void {
    for (const file of ANIMATION_SOUNDS.flatMap(animationSoundFiles)) {
      const key = `sfx:${file}`;
      if (!this.#loaded(key)) this.#fetch(key, animationSoundUrl(file));
    }
  }

  playAnimationSound(sound: AnimationSound): () => void {
    const { sound: soundOn, reducedMotion, effectsVolume } = appSession().settings;
    if (!soundOn || reducedMotion) return () => {};
    const file = this.#animationTakes.next(sound, performance.now());
    if (!file) return () => {};
    const key = `sfx:${file}`;
    if (!this.#loaded(key)) {
      this.#fetch(key, animationSoundUrl(file));
      return () => {};
    }
    if (!this.#audible(key)) return () => {};
    const level = musicGainOf(effectsVolume, ANIMATION_SOUND_VOLUME);
    const voice = this.#add(key, { volume: level });
    this.#levels.set(voice, level);
    const native = nativeAudio()?.has(key) ?? false;
    let done = false;
    const finish = (): void => {
      done = true;
      this.tweens.killTweensOf(voice);
      voice.destroy();
    };
    voice.once(Phaser.Sound.Events.COMPLETE, finish);
    voice.play();
    return () => {
      if (done) return;
      done = true;
      this.#fade(voice, 0, ANIMATION_SOUND_FADE_MS, () => {
        if (native) this.time.delayedCall(NATIVE_ANIMATION_SOUND_TAIL_MS, finish);
        else finish();
      });
    };
  }

  /** Whether `key`'s audio is loaded, in the shell (the Linux app) or in Phaser's cache. */
  #loaded(key: string): boolean {
    return (nativeAudio()?.has(key) ?? false) || this.cache.audio.exists(key);
  }

  /**
   * Whether `key` would be heard now. Until the first press, browsers hold Web Audio still, and everything started
   * meanwhile would come out at once at that press.
   */
  #audible(key: string): boolean {
    if (nativeAudio()?.has(key)) return true;
    const { context } = this.sound as { readonly context?: AudioContext };
    return !context || context.state === "running";
  }

  /** A sound for `key`: the native one when the shell holds the file, else Phaser's. */
  #add(key: string, config: { loop?: boolean; volume?: number }): Voice {
    const native = nativeAudio();
    if (native?.has(key)) return native.add(key, { ...config, music: !key.startsWith("sfx:") });
    return this.sound.add(key, config);
  }

  /**
   * Loads `key`'s file and calls `done` once it can play. In the Linux app it goes to the shell's native audio
   * (`native-audio.ts`); anywhere else, or if the shell refuses it, Phaser loads it for Web Audio.
   */
  #fetch(key: string, url: string, done?: () => void): void {
    const wait = nativeAudioPending();
    if (wait) {
      void wait.then(() => this.#fetchNow(key, url, done));
      return;
    }
    this.#fetchNow(key, url, done);
  }

  #fetchNow(key: string, url: string, done?: () => void): void {
    const native = nativeAudio();
    if (native) {
      native.load(key, url).then(
        () => done?.(),
        (error: unknown) => {
          console.warn("native audio load failed, using Web Audio:", error);
          this.#phaserFetch(key, url, done);
        },
      );
      return;
    }
    this.#phaserFetch(key, url, done);
  }

  #phaserFetch(key: string, url: string, done?: () => void): void {
    if (this.cache.audio.exists(key)) {
      done?.();
      return;
    }
    this.load.audio(key, url);
    if (done) this.load.once(`filecomplete-audio-${key}`, done);
    if (!this.load.isLoading()) this.load.start();
  }

  onTrackStart(listener: (track: Track) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  syncSettings(settings: Settings): void {
    this.sound.mute = !settings.sound;
    setNativeMuted(!settings.sound);
    this.#syncAudioSession(settings.sound);
    if (settings.sound && this.#animationSoundsWanted) this.#loadAnimationSounds();
    const volume = musicGainOf(settings.musicVolume, DEFAULT_MUSIC_VOLUME);
    if (volume !== this.#targetVolume) {
      this.#targetVolume = volume;
      // The slider is heard as it moves: a fade still running into the old level gives way to the new one.
      const sound = this.#currentSound as (Voice & { volume?: number }) | null;
      if (sound && "volume" in sound) {
        this.tweens.killTweensOf(sound);
        this.#setLevel(sound, volume);
      }
    }
    const was = this.#shuffleOn;
    this.#shuffleOn = settings.musicShuffle;
    if (was === this.#shuffleOn) return;
    if (this.#shuffleOn) {
      // A story moment keeps its song; anything else gives way to the shuffle now.
      if (this.#mode !== "outcome" && this.#mode !== "finale") this.#startShuffle();
    } else if (this.#mode === "shuffle") {
      // Back to the screen's own music. A screen with none to give (a campaign with no interlude) keeps the song, looping.
      this.#ambient?.();
      if (this.#mode === "shuffle") this.#mode = "jukebox";
    }
  }

  /** The earned songs: the shuffle's pool. */
  #pool(): Track[] {
    return earnedSongsOf(extras()).map((song) => song.track);
  }

  /** With shuffle on, a screen's own music request keeps the shuffle going, or starts it. False: play as asked. */
  #shuffleAmbient(): boolean {
    if (!this.#shuffleOn) return false;
    if (this.#mode === "shuffle" && this.#targetKey !== null) return true;
    return this.#startShuffle();
  }

  /** Starts the shuffle on its next song; false when nothing is earned to shuffle. */
  #startShuffle(): boolean {
    const next = nextShuffled(this.#queue, this.#pool(), this.#targetKey);
    if (!next.track) return false;
    this.#mode = "shuffle";
    this.#queue = next.queue;
    this.#requestTrack(next.track);
    return true;
  }

  /** The next shuffled song, in whichever of the player's modes is on. */
  #advance(): void {
    const next = nextShuffled(this.#queue, this.#pool(), this.#targetKey);
    if (!next.track) return;
    this.#queue = next.queue;
    this.#requestTrack(next.track);
  }

  stop(fadeDurationMs = CROSSFADE_DURATION_MS): void {
    this.#mode = "stopped";
    stopMixerWatch();
    this.#syncAudioSession();
    this.#targetKey = null;
    this.#targetTrack = null;
    if (!this.#currentSound) return;

    const sound = this.#currentSound;
    this.#currentSound = null;
    this.#currentKey = null;

    const reduced = appSession().settings.reducedMotion;
    const duration = reduced ? 0 : fadeDurationMs;

    if (duration <= 0) {
      sound.stop();
      sound.destroy();
    } else {
      this.#fade(sound, 0, duration, () => {
        sound.stop();
        sound.destroy();
      });
    }
  }

  /** Sets a song's volume and remembers it as the level its next fade starts from. */
  #setLevel(sound: Voice, level: number): void {
    (sound as Voice & { volume: number }).volume = level;
    this.#levels.set(sound, level);
  }

  /**
   * Fades a song to `to` from the level the game last set on it, never from the sound's own reading: a fresh Web Audio
   * sound reads as full volume until the browser renders it, and a fade from there started songs loud (#1018).
   */
  #fade(sound: Voice, to: number, duration: number, onComplete?: () => void): void {
    const { from, to: level } = fadeOf(this.#levels, sound, to);
    this.#setLevel(sound, from);
    this.tweens.add({
      targets: sound,
      volume: { from, to: level },
      duration,
      onUpdate: (_tween: unknown, _target: unknown, _key: unknown, current: number) => this.#levels.set(sound, current),
      onComplete: () => {
        this.#levels.set(sound, level);
        onComplete?.();
      },
    });
  }

  #requestTrack(track: Track): void {
    if (this.#currentKey === track.key && this.#currentSound?.isPlaying) {
      return;
    }

    this.#targetKey = track.key;
    this.#targetTrack = track;

    if (this.#loaded(track.key)) {
      this.#startTrack(track);
      return;
    }

    // Audio needs loading.
    this.#fetch(track.key, track.url, () => {
      if (this.#targetKey === track.key) {
        this.#startTrack(track);
      }
    });
  }

  #startTrack(track: Track): void {
    if (this.#targetKey !== track.key) return;

    const oldSound = this.#currentSound;
    this.#currentSound = null;
    this.#currentKey = track.key;

    const reduced = appSession().settings.reducedMotion;
    const duration = reduced ? 0 : CROSSFADE_DURATION_MS;

    // Fade out previous track.
    if (oldSound) {
      if (duration <= 0) {
        oldSound.stop();
        oldSound.destroy();
      } else {
        this.#fade(oldSound, 0, duration, () => {
          oldSound.stop();
          oldSound.destroy();
        });
      }
    }

    // Start new track. A shuffled song plays once and hands on to the next; any other loops.
    const shuffling = this.#mode === "shuffle";
    const newSound = this.#add(track.key, { loop: !shuffling, volume: duration > 0 ? 0 : this.#targetVolume });
    this.#levels.set(newSound, duration > 0 ? 0 : this.#targetVolume);
    newSound.once(Phaser.Sound.Events.COMPLETE, () => {
      if (this.#currentSound !== newSound) return;
      // Shuffle was turned off while the song played: it loops on as the jukebox's.
      if (this.#mode === "shuffle") this.#advance();
      else newSound.play();
    });
    // Before it plays, so a song that is heard starts in the session that lets it be.
    this.#syncAudioSession();
    newSound.play();
    if (this.#paused) newSound.pause();
    this.#currentSound = newSound;
    // Playing: the shell watches the game's mixer volume and the master mute (and names the game in the mixer).
    if (!this.#paused) startMixerWatch();
    for (const listener of this.#listeners) listener(track);

    if (duration > 0) this.#fade(newSound, this.#targetVolume, duration);
  }
}
